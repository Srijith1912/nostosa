import { useEffect, useState } from "react";
import { Plus, Undo2 } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Select } from "../ui";
import CostDialog from "./CostDialog";
import { listCosts, listCurrencies, markPaid, setTripCurrency, undoPaid } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { fromMinor, money } from "../../utils/money";

// The group's Costs tab (the "Group costs" mockup): pick All trips or one
// trip; what you owe or are owed; who pays whom to settle up (Mark paid);
// spending by trip; every cost (tap yours to change it); payments (Undo).
// Balances are kept per currency: trips counted in different money show one
// summary each, never mixed.

let currencyList = null; // the ECB list, asked for once per visit
const currencies = () => (currencyList ||= listCurrencies().catch((err) => {
  currencyList = null;
  throw err;
}));

const sameId = (a, b) => String(a) === String(b);
const dayText = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export default function CostsPanel({ group, me, tripId, onPickTrip }) {
  const key = `${group.id}|${tripId || "all"}`;
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [reload, setReload] = useState(0);
  const [currencyNames, setCurrencyNames] = useState(null); // { EUR: "Euro", … }
  const [editing, setEditing] = useState(null); // { cost } or { cost: null } to add
  const [paying, setPaying] = useState(null); // { from, to, amount, currency }
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listCosts(group.id, tripId)
      .then((data) => live && setState({ key, data, error: "" }))
      .catch((err) => live && setState({ key, data: null, error: errorText(err, "Couldn't load the costs.") }));
    return () => {
      live = false;
    };
  }, [group.id, tripId, key, reload]);

  useEffect(() => {
    currencies().then(setCurrencyNames).catch(() => setCurrencyNames({}));
  }, []);

  const data = state.data;
  const loading = state.key !== key;
  const leads = group.myRole === "leader" || group.myRole === "coleader";
  // Someone who has left the group is still named, marked "(left)"
  const left = (u) => (data?.people[u]?.left ? " (left)" : "");
  const nameOf = (u) => (sameId(u, me) ? "You" : `${data?.people[u]?.name?.split(" ")[0] || "Someone"}${left(u)}`);
  const fullName = (u) => (sameId(u, me) ? "You" : `${data?.people[u]?.name || "Someone"}${left(u)}`);
  const refresh = (text) => {
    setNote(text);
    setReload((n) => n + 1);
  };

  if (state.error && !loading) {
    return (
      <div className="rounded-card border border-line bg-surface p-5 text-center">
        <p className="text-sm text-text-2">{state.error}</p>
        <Button variant="secondary" className="mt-3" onClick={() => setReload((n) => n + 1)}>Try again</Button>
      </div>
    );
  }
  if (!data) return <p className="py-10 text-center text-sm text-text-muted" role="status">Loading the costs…</p>;

  const linked = data.trips.filter((t) => t.linked);
  const current = tripId ? data.trips.find((t) => sameId(t.id, tripId)) : null;

  if (!data.trips.length) {
    return (
      <div className="rounded-card border border-dashed border-line p-6 text-center">
        <p className="font-display text-lg font-semibold">No costs yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">Costs belong to a trip. Link one of your trips to the group in Trips, then add what you spend together.</p>
      </div>
    );
  }

  const pay = async () => {
    const p = paying;
    setPaying(null);
    setError("");
    try {
      await markPaid(group.id, { from: p.from, to: p.to, amount: fromMinor(p.amount, p.currency), currency: p.currency, trip: tripId || undefined });
      refresh(`Marked ${money(p.amount, p.currency)} as paid.`);
    } catch (err) {
      setError(errorText(err, "Couldn't mark it paid."));
    }
  };
  const undo = async (p) => {
    setError("");
    try {
      await undoPaid(group.id, p.id);
      refresh("Payment undone.");
    } catch (err) {
      setError(errorText(err, "Couldn't undo it."));
    }
  };

  // Before its first cost, a trip's maker or a leader can pick the money it adds up in
  const pick = current || (data.trips.length === 1 ? data.trips[0] : null);
  const chooseMoney = async (code) => {
    setError("");
    try {
      await setTripCurrency(group.id, pick.id, code);
      refresh(`Costs on ${pick.title} will add up in ${code}.`);
    } catch (err) {
      setError(errorText(err, "Couldn't set the currency."));
    }
  };

  const tripTitle = (t) => data.trips.find((x) => sameId(x.id, t))?.title || "A trip";
  const myShareOf = (t) => data.costs.filter((c) => sameId(c.trip, t)).reduce((a, c) => a + (c.people.find((p) => sameId(p.user, me))?.owe || 0), 0);
  const byTrip = !tripId && data.trips.filter((t) => t.count).length > 1;
  const oneMoney = new Set(data.trips.filter((t) => t.count).map((t) => t.homeCurrency)).size === 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start">
        <div role="group" aria-label="Which trips" className="flex min-w-0 flex-1 flex-wrap gap-2">
          {[{ id: "", title: "All trips" }, ...data.trips].map((t) => {
            const on = sameId(t.id, tripId || "");
            return (
              <button
                key={t.id || "all"}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setNote("");
                  setError("");
                  onPickTrip(t.id ? String(t.id) : "");
                }}
                className={`min-h-[44px] max-w-full truncate rounded-full px-4 text-[13px] font-semibold ${on ? "bg-text text-bg font-bold" : "border border-line text-text-2 hover:bg-raised hover:text-text"}`}
              >
                {t.title}
              </button>
            );
          })}
        </div>
        <Button icon={Plus} className="self-start shrink-0" disabled={!linked.length || (current && !current.linked)} onClick={() => setEditing({ cost: null })}>Add a cost</Button>
      </div>

      <p role="status" className="text-sm font-semibold text-teal-soft light:text-teal-deep empty:hidden">{note}</p>
      {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}
      {current && !current.linked && <p className="text-sm text-text-2">This trip has left the group. Its costs stay here; new ones go on the group's trips.</p>}
      {pick?.canSetCurrency && currencyNames && Object.keys(currencyNames).length > 0 && (
        <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4 sm:flex-row sm:items-center">
          <label htmlFor="trip-money" className="min-w-0 flex-1 text-sm text-text-2">
            <span className="block font-semibold text-text">Money for {pick.title}</span>
            Its costs add up in this. You can change it until the first cost.
          </label>
          <div className="w-full sm:w-60">
            <Select id="trip-money" value={pick.homeCurrency || ""} onChange={(e) => e.target.value && chooseMoney(e.target.value)}>
              {!pick.homeCurrency && <option value="">Set by the first cost</option>}
              {Object.entries(currencyNames).map(([code, name]) => (
                <option key={code} value={code}>{`${code} · ${name}`}</option>
              ))}
            </Select>
          </div>
        </div>
      )}

      {data.balances.length === 0 ? (
        <div className="rounded-card border border-dashed border-line p-6 text-center">
          <p className="font-display text-lg font-semibold">Nothing spent yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">Add a cost: say who paid and who it was for, and Nostosa works out who owes whom.</p>
        </div>
      ) : (
        data.balances.map((b) => {
          const mine = b.people.find((p) => sameId(p.id, me))?.net || 0;
          const owed = mine > 0;
          const square = mine === 0;
          const where = current ? `On ${current.title}` : data.balances.length > 1 ? `Trips counted in ${b.currency}` : data.trips.length > 1 ? "Across all the trips" : `On ${data.trips[0].title}`;
          const mineRows = b.settle.filter((s) => sameId(s.from, me) || sameId(s.to, me));
          const others = b.settle.filter((s) => !sameId(s.from, me) && !sameId(s.to, me));
          return (
            <section key={b.currency} aria-label={`Balances in ${b.currency}`} className="space-y-4">
              <div className={`rounded-card border p-4 ${square ? "border-line bg-surface" : owed ? "border-lime-deep/60 bg-lime/10 light:bg-lime/20" : "border-coral/50 bg-coral/10"}`}>
                <p className="text-[13px] text-text-2">{where}</p>
                <p className={`mt-0.5 font-display text-[26px] font-bold leading-tight ${square ? "text-text" : owed ? "text-lime light:text-lime-deep" : "text-coral-soft light:text-coral-deep"}`}>
                  {square ? "You're all square" : owed ? `You're owed ${money(mine, b.currency)}` : `You owe ${money(-mine, b.currency)}`}
                </p>
                <p className="mt-0.5 text-[13px] text-text-muted">{money(b.total, b.currency)} spent in all · costs in other money use the ECB rate for their day</p>
                {current && data.trips.length > 1 && (
                  <p className="mt-1.5 text-[13px] text-text-2">Only this trip's costs and payments. All trips shows what's left to pay overall.</p>
                )}
              </div>

              {b.settle.length > 0 && (
                <div>
                  <h2 className="mb-2 text-sm font-bold text-text-2">Settle up</h2>
                  <ul className="rounded-card border border-line bg-surface divide-y divide-line">
                    {[...mineRows, ...others].map((s) => {
                      const text = sameId(s.to, me) ? (
                        <>{fullName(s.from)} owes you <b className="text-lime light:text-lime-deep">{money(s.amount, b.currency)}</b></>
                      ) : sameId(s.from, me) ? (
                        <>You owe {fullName(s.to)} <b className="text-coral-soft light:text-coral-deep">{money(s.amount, b.currency)}</b></>
                      ) : (
                        <>{fullName(s.from)} owes {fullName(s.to)} <b>{money(s.amount, b.currency)}</b></>
                      );
                      const other = sameId(s.from, me) ? s.to : s.from;
                      const canMark = leads || sameId(s.from, me) || sameId(s.to, me);
                      return (
                        <li key={`${s.from}-${s.to}`} className="flex items-center gap-3 px-3 py-2.5">
                          <Avatar name={data.people[other]?.name} src={data.people[other]?.profilePicture} seed={other} size={32} />
                          <p className="min-w-0 flex-1 text-sm">{text}</p>
                          {canMark && (
                            <Button variant="secondary" className="!h-9 !px-3 !text-[13px]" onClick={() => setPaying({ ...s, currency: b.currency })}>Mark paid</Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          );
        })
      )}

      {byTrip && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">By trip</h2>
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line text-text-muted">
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Trip</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Spent</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Your share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.trips.filter((t) => t.count).map((t) => (
                  <tr key={t.id}>
                    <th scope="row" className="px-3 py-2 text-left font-semibold break-words">{t.title}</th>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{money(t.total, t.homeCurrency)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{money(myShareOf(t.id), t.homeCurrency)}</td>
                  </tr>
                ))}
              </tbody>
              {oneMoney && (
                <tfoot>
                  <tr className="border-t border-line font-bold">
                    <th scope="row" className="px-3 py-2 text-left">Total</th>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{money(data.trips.reduce((a, t) => a + t.total, 0), data.trips.find((t) => t.count).homeCurrency)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{money(data.trips.reduce((a, t) => a + myShareOf(t.id), 0), data.trips.find((t) => t.count).homeCurrency)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {data.costs.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">Costs · {data.costs.length}</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {data.costs.map((c) => {
              const meta = [
                !tripId && data.trips.length > 1 ? tripTitle(c.trip) : null,
                `${nameOf(c.paidBy)} paid`,
                c.mode === "exact" ? "by amounts" : `${c.people.reduce((a, p) => a + (p.share || 0), 0)} shares`,
                dayText(c.date),
              ].filter(Boolean).join(" · ");
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold break-words">{c.title}</span>
                    <span className="block text-[12px] text-text-muted">{meta}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold">{money(c.amount, c.currency)}</span>
                    {c.currency !== c.homeCurrency && <span className="block text-[12px] text-text-muted">{money(c.home, c.homeCurrency)}</span>}
                  </span>
                </>
              );
              return (
                <li key={c.id}>
                  {c.canChange ? (
                    <button type="button" onClick={() => setEditing({ cost: c })} aria-label={`Change ${c.title}, ${money(c.amount, c.currency)}`} className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-raised">
                      {body}
                    </button>
                  ) : (
                    <div className="flex min-h-[56px] items-center gap-3 px-3 py-2">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {data.payments.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">Paid back</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {data.payments.map((p) => (
              <li key={p.id} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
                <p className="min-w-0 flex-1 text-sm">
                  {fullName(p.from)} paid {sameId(p.to, me) ? "you" : fullName(p.to)}{" "}
                  <b>{money(p.amount, p.currency)}</b>
                  <span className="block text-[12px] text-text-muted">{new Date(p.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}{!tripId && p.trip && data.trips.length > 1 ? ` · ${tripTitle(p.trip)}` : ""}</span>
                </p>
                {p.canUndo && (
                  <Button variant="ghost" icon={Undo2} className="!h-9 !px-3 !text-[13px]" onClick={() => undo(p)}>Undo</Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {editing && (
        <CostDialog
          groupId={group.id}
          info={data}
          cost={editing.cost}
          tripId={tripId}
          me={me}
          currencies={currencyNames}
          onClose={() => setEditing(null)}
          onSaved={(_, what) => {
            setEditing(null);
            refresh(what === "deleted" ? "Cost deleted." : what === "changed" ? "Cost changed." : "Cost added.");
          }}
        />
      )}
      {paying && (
        <ConfirmDialog
          title="Mark it paid?"
          body={`${sameId(paying.from, me) ? "You" : fullName(paying.from)} paid ${sameId(paying.to, me) ? "you" : fullName(paying.to)} ${money(paying.amount, paying.currency)}. It comes off the balances, and can be undone.`}
          confirmLabel="Mark paid"
          cancelLabel="Not yet"
          onConfirm={pay}
          onClose={() => setPaying(null)}
        />
      )}
    </div>
  );
}
