import { useEffect, useState } from "react";
import { Check, ChevronDown, Plus, Undo2 } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Select } from "../ui";
import CostDialog from "./CostDialog";
import { listCosts, listCurrencies, markPaid, setTripCurrency, undoPaid } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { fromMinor, money } from "../../utils/money";

// The group's Costs tab: pick All trips or one trip; one card for what you
// owe or are owed (a line per currency, never mixed); who pays whom to settle
// up (Mark paid); spending by trip; the costs and payments still open (tap a
// cost to change it); and History: what's settled, one line each, tapped open
// for the details. The server marks what's settled (`settled`).

const HISTORY_SHOWN = 6;

let currencyList = null; // the ECB list, asked for once per visit
const currencies = () => (currencyList ||= listCurrencies().catch((err) => {
  currencyList = null;
  throw err;
}));

const sameId = (a, b) => String(a) === String(b);
const shortDate = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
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
  const [openRow, setOpenRow] = useState(null); // a History line that's open
  const [allHistory, setAllHistory] = useState(false);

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

  // Where you stand, in each currency the trips are counted in
  const standing = data.balances.map((b) => ({ currency: b.currency, total: b.total, net: b.people.find((p) => sameId(p.id, me))?.net || 0 }));
  const owing = standing.filter((s) => s.net < 0);
  const owedTo = standing.filter((s) => s.net > 0);
  const squareIn = standing.filter((s) => s.net === 0).map((s) => s.currency);
  const allSquare = !owing.length && !owedTo.length;
  const where = current ? `On ${current.title}` : data.trips.length > 1 ? "Across all the trips" : `On ${data.trips[0].title}`;
  const tone = allSquare || (owing.length && owedTo.length)
    ? "border-line bg-surface"
    : owing.length
      ? "border-coral/50 bg-coral/10"
      : "border-lime-deep/60 bg-lime/10 light:bg-lime/20";
  const settle = data.balances.flatMap((b) => b.settle.map((s) => ({ ...s, currency: b.currency })));
  const involvesMe = (s) => sameId(s.from, me) || sameId(s.to, me);
  const settleRows = [...settle.filter(involvesMe), ...settle.filter((s) => !involvesMe(s))];
  const openCosts = data.costs.filter((c) => !c.settled);
  const openPayments = data.payments.filter((p) => !p.settled);
  const history = [
    ...data.costs.filter((c) => c.settled).map((c) => ({ key: `c${c.id}`, cost: c, day: String(c.date).slice(0, 10) })),
    ...data.payments.filter((p) => p.settled).map((p) => ({ key: `p${p.id}`, pay: p, day: new Date(p.at).toISOString().slice(0, 10) })),
  ].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));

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
        <>
          <div className={`rounded-card border p-4 ${tone}`}>
            <p className="text-[13px] text-text-2">{where}</p>
            {allSquare ? (
              <p className="mt-0.5 font-display text-[26px] font-bold leading-tight text-text">You're all square</p>
            ) : (
              [...owing, ...owedTo].map((s) => (
                <p
                  key={s.currency}
                  className={`mt-0.5 font-display font-bold leading-tight ${owing.length + owedTo.length > 1 ? "text-[22px]" : "text-[26px]"} ${s.net < 0 ? "text-coral-soft light:text-coral-deep" : "text-lime light:text-lime-deep"}`}
                >
                  {s.net < 0 ? `You owe ${money(-s.net, s.currency)}` : `You're owed ${money(s.net, s.currency)}`}
                </p>
              ))
            )}
            {!allSquare && squareIn.length > 0 && <p className="mt-1 text-[13px] text-text-2">Square in {squareIn.join(" and ")}</p>}
            <p className="mt-1 text-[13px] text-text-muted">{standing.map((s) => money(s.total, s.currency)).join(" · ")} spent</p>
          </div>

          {settleRows.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-bold text-text-2">Settle up</h2>
              <ul className="rounded-card border border-line bg-surface divide-y divide-line">
                {settleRows.map((s) => {
                  const text = sameId(s.to, me) ? (
                    <>{fullName(s.from)} owes you <b className="text-lime light:text-lime-deep">{money(s.amount, s.currency)}</b></>
                  ) : sameId(s.from, me) ? (
                    <>You owe {fullName(s.to)} <b className="text-coral-soft light:text-coral-deep">{money(s.amount, s.currency)}</b></>
                  ) : (
                    <>{fullName(s.from)} owes {fullName(s.to)} <b>{money(s.amount, s.currency)}</b></>
                  );
                  const other = sameId(s.from, me) ? s.to : s.from;
                  const canMark = leads || sameId(s.from, me) || sameId(s.to, me);
                  return (
                    <li key={`${s.currency}-${s.from}-${s.to}`} className="flex items-center gap-3 px-3 py-2.5">
                      <Avatar name={data.people[other]?.name} src={data.people[other]?.profilePicture} seed={other} size={32} />
                      <p className="min-w-0 flex-1 text-sm">{text}</p>
                      {canMark && (
                        <Button variant="secondary" className="!h-9 !px-3 !text-[13px]" onClick={() => setPaying(s)}>Mark paid</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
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

      {openCosts.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">Costs · {openCosts.length}</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {openCosts.map((c) => {
              const meta = [
                !tripId && data.trips.length > 1 ? tripTitle(c.trip) : null,
                `${nameOf(c.paidBy)} paid`,
                c.mode === "exact" ? "by amounts" : ((n) => `${n} ${n === 1 ? "share" : "shares"}`)(c.people.reduce((a, p) => a + (p.share || 0), 0)),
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

      {openPayments.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">Paid back</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {openPayments.map((p) => (
              <li key={p.id} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
                <p className="min-w-0 flex-1 text-sm">
                  {fullName(p.from)} paid {sameId(p.to, me) ? "you" : fullName(p.to)}{" "}
                  <b>{money(p.amount, p.currency)}</b>
                  <span className="block text-[12px] text-text-muted">{shortDate(p.at)}{!tripId && p.trip && data.trips.length > 1 ? ` · ${tripTitle(p.trip)}` : ""}</span>
                </p>
                {p.canUndo && (
                  <Button variant="ghost" icon={Undo2} className="!h-9 !px-3 !text-[13px]" onClick={() => undo(p)}>Undo</Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {history.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-text-2">History · {history.length}</h2>
          <ul className="rounded-card border border-line bg-surface divide-y divide-line">
            {(allHistory ? history : history.slice(0, HISTORY_SHOWN)).map((h) => {
              const on = openRow === h.key;
              const c = h.cost;
              const p = h.pay;
              const panel = `history-${h.key}`;
              return (
                <li key={h.key}>
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={panel}
                    onClick={() => setOpenRow(on ? null : h.key)}
                    className="flex min-h-[48px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-raised"
                  >
                    <Check size={16} strokeWidth={2.4} aria-hidden="true" className="shrink-0 text-teal-soft light:text-teal-deep" />
                    <span className="min-w-0 flex-1 truncate text-sm text-text-2">
                      {c ? c.title : `${nameOf(p.from)} paid ${sameId(p.to, me) ? "you" : nameOf(p.to)}`}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-text-2">{c ? money(c.amount, c.currency) : money(p.amount, p.currency)}</span>
                    <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-text-muted transition-transform ${on ? "rotate-180" : ""}`} />
                  </button>
                  {on && (
                    <div id={panel} className="menu-in space-y-2 px-3 pb-3 pl-10 text-[13px] text-text-2">
                      {c ? (
                        <>
                          <p>
                            {fullName(c.paidBy)} paid · {dayText(c.date)}
                            {data.trips.length > 1 ? ` · ${tripTitle(c.trip)}` : ""}
                            {c.currency !== c.homeCurrency ? ` · ${money(c.home, c.homeCurrency)}` : ""}
                          </p>
                          <ul className="space-y-0.5">
                            {c.people.map((x) => (
                              <li key={String(x.user)} className="flex justify-between gap-3">
                                <span className="min-w-0 truncate">{fullName(x.user)}</span>
                                <span className="shrink-0">{money(x.owe, c.homeCurrency)}</span>
                              </li>
                            ))}
                          </ul>
                          {c.canChange && (
                            <Button variant="secondary" className="!h-9 !px-3 !text-[13px]" onClick={() => setEditing({ cost: c })}>Change it</Button>
                          )}
                        </>
                      ) : (
                        <>
                          <p>
                            {fullName(p.from)} paid {sameId(p.to, me) ? "you" : fullName(p.to)} · {shortDate(p.at)}
                            {p.trip && data.trips.length > 1 ? ` · ${tripTitle(p.trip)}` : ""}
                          </p>
                          {p.canUndo && (
                            <Button variant="ghost" icon={Undo2} className="!h-9 !px-3 !text-[13px]" onClick={() => undo(p)}>Undo</Button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {history.length > HISTORY_SHOWN && (
            <Button variant="ghost" className="mt-1 !h-10 !text-[13px]" onClick={() => setAllHistory((v) => !v)}>
              {allHistory ? "Show fewer" : `Show all ${history.length}`}
            </Button>
          )}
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
