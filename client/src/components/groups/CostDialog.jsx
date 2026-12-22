import { useId, useMemo, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, DatePicker, Dialog, Field, Input, Segmented, Select } from "../ui";
import { addCost, deleteCost, updateCost } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { minorDigits, money, plain, splitByWeights, toMinor } from "../../utils/money";

// Add or change a cost (the "Add a cost" mockup): what, amount and money, who
// paid, the day, then who's in it, split by shares (1 each to start) or by
// exact amounts. A cost in other money than the trip's is converted on the
// server with the ECB rate for its day, saved with the cost.

const LAST_CURRENCY = "nostosa:cost-currency";
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const lastCurrency = () => {
  try {
    return localStorage.getItem(LAST_CURRENCY) || "";
  } catch {
    return "";
  }
};

export default function CostDialog({ groupId, info, cost, tripId, me, currencies, onClose, onSaved }) {
  const titleId = useId();
  const linked = info.trips.filter((t) => t.linked);
  const [trip, setTrip] = useState(cost ? String(cost.trip) : tripId || linked[0]?.id || "");
  const tripInfo = info.trips.find((t) => String(t.id) === String(trip));
  const home = tripInfo?.homeCurrency || "";

  const [title, setTitle] = useState(cost?.title || "");
  const [currency, setCurrency] = useState(cost?.currency || home || lastCurrency() || "EUR");
  const [amount, setAmount] = useState(cost ? plain(cost.amount, cost.currency) : "");
  const [paidBy, setPaidBy] = useState(cost ? String(cost.paidBy) : String(me));
  const [date, setDate] = useState(cost?.date || today());
  const [mode, setMode] = useState(cost?.mode || "shares");

  // Everyone who can be in it: the group now, plus anyone already on this cost
  const ids = useMemo(() => {
    const list = info.members.map(String);
    if (cost) [cost.paidBy, ...cost.people.map((p) => p.user)].map(String).forEach((u) => !list.includes(u) && list.push(u));
    return list;
  }, [info.members, cost]);
  const nameOf = (u) => (String(u) === String(me) ? "You" : info.people[u]?.name || "Someone");
  const [rows, setRows] = useState(() =>
    Object.fromEntries(
      ids.map((u) => {
        const p = cost?.people.find((x) => String(x.user) === u);
        return [u, { on: cost ? Boolean(p) : true, share: p?.share || 1, exact: p?.exact != null ? plain(p.exact, cost.currency) : "" }];
      }),
    ),
  );
  const setRow = (u, change) => setRows((r) => ({ ...r, [u]: { ...r[u], ...change } }));

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  const total = toMinor(amount, currency);
  const inIt = ids.filter((u) => rows[u].on);
  const shareParts = splitByWeights(total || 0, inIt.map((u) => rows[u].share));
  const partOf = (u) => shareParts[inIt.indexOf(u)] || 0;
  const shareCount = inIt.reduce((a, u) => a + rows[u].share, 0);
  const exactSum = ids.reduce((a, u) => a + (toMinor(rows[u].exact, currency) || 0), 0);
  const exactBad = ids.some((u) => toMinor(rows[u].exact, currency) === null);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (!trip) return setError("Pick the trip it was for.");
    if (!title.trim()) return setError("Say what it was for.");
    if (!total) return setError("Enter an amount above zero.");
    let people;
    if (mode === "shares") {
      if (!inIt.length) return setError("Tick at least one person it's for.");
      people = inIt.map((u) => ({ user: u, share: rows[u].share }));
    } else {
      if (exactBad) return setError("The amounts need to be numbers.");
      people = ids.filter((u) => toMinor(rows[u].exact, currency) > 0).map((u) => ({ user: u, exact: rows[u].exact.replace(",", ".") }));
      if (!people.length) return setError("Give at least one person an amount.");
      if (exactSum !== total) return setError(`The amounts add up to ${money(exactSum, currency)}, not ${money(total, currency)}.`);
    }
    const body = { trip, title: title.trim(), amount: amount.replace(",", "."), currency, date, paidBy, mode: mode === "shares" ? "shares" : "exact", people };
    setBusy(true);
    try {
      const saved = cost ? await updateCost(groupId, cost.id, body) : await addCost(groupId, body);
      try {
        localStorage.setItem(LAST_CURRENCY, currency);
      } catch {
        // storage blocked: the next cost just starts from the trip's money
      }
      onSaved(saved, cost ? "changed" : "added");
    } catch (err) {
      setError(errorText(err, "Couldn't save the cost."));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteCost(groupId, cost.id);
      onSaved(null, "deleted");
    } catch (err) {
      setError(errorText(err, "Couldn't delete the cost."));
      setBusy(false);
      setAsking(false);
    }
  };

  const codes = Object.keys(currencies || {}).sort();
  if (!codes.includes(currency)) codes.unshift(currency);
  const step = 1 / 10 ** minorDigits(currency);

  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-lg">
      <form onSubmit={save} noValidate className="p-5 sm:p-6 space-y-4">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold break-words">
          {cost ? "Change the cost" : "Add a cost"}
          {tripInfo && <span className="text-text-muted"> · {tripInfo.title}</span>}
        </h2>

        {!cost && linked.length > 1 && (
          <Field label="Trip" id="cost-trip">
            <Select id="cost-trip" value={trip} onChange={(e) => setTrip(e.target.value)}>
              {linked.map((t) => <option key={t.id} value={String(t.id)}>{t.title}</option>)}
            </Select>
          </Field>
        )}

        <Field label="What for" id="cost-title">
          <Input id="cost-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Dinner at the Taberna" autoComplete="off" />
        </Field>

        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <Field label="Amount" id="cost-amount">
            <Input id="cost-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={(0).toFixed(minorDigits(currency))} className="font-bold" autoComplete="off" />
          </Field>
          <Field label="Money" id="cost-currency">
            <Select id="cost-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {codes.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
        </div>
        <p className="-mt-2 text-[13px] text-text-muted">
          {home
            ? currency === home
              ? `${tripInfo.title}'s money is ${home}.`
              : `${tripInfo.title}'s money is ${home}. This one is converted at the ECB rate for its day.`
            : `This trip's first cost: its costs will be counted in ${currency}.`}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Paid by" id="cost-paid">
            <Select id="cost-paid" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {ids.map((u) => <option key={u} value={u}>{nameOf(u)}{info.people[u]?.left ? " (left)" : ""}</option>)}
            </Select>
          </Field>
          <Field label="Day" id="cost-date">
            <DatePicker id="cost-date" value={date} onChange={setDate} dialogLabel="The day of the cost" />
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-text-2">Split</p>
          <Segmented
            label="How to split"
            className="w-full"
            options={[{ value: "shares", label: "By shares" }, { value: "exact", label: "By amounts" }]}
            value={mode}
            onChange={setMode}
          />
        </div>

        {mode === "shares" ? (
          <div>
            <ul className="divide-y divide-line border-y border-line">
              {ids.map((u) => {
                const r = rows[u];
                const name = nameOf(u);
                return (
                  <li key={u} className={`flex min-h-[52px] items-center gap-2 ${r.on ? "" : "text-text-muted"}`}>
                    <label className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={r.on} onChange={(e) => setRow(u, { on: e.target.checked })} className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]" />
                      <span className="truncate text-sm">{name}{info.people[u]?.left ? " (left)" : ""}</span>
                    </label>
                    {r.on ? (
                      <>
                        <Button type="button" variant="secondary" iconOnly icon={Minus} className="!h-9 !w-9" aria-label={`Fewer shares for ${name}`} disabled={r.share <= 1} onClick={() => setRow(u, { share: r.share - 1 })} />
                        <span className={`w-6 text-center font-bold ${r.share > 1 ? "text-accent" : ""}`} aria-label={`${r.share} ${r.share === 1 ? "share" : "shares"}`}>{r.share}</span>
                        <Button type="button" variant="secondary" iconOnly icon={Plus} className="!h-9 !w-9" aria-label={`More shares for ${name}`} disabled={r.share >= 20} onClick={() => setRow(u, { share: r.share + 1 })} />
                        <span className="w-20 text-right text-sm text-text-2">{total ? money(partOf(u), currency) : "–"}</span>
                      </>
                    ) : (
                      <span className="text-[13px]">not in this one</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[13px] text-text-muted">
              {shareCount} {shareCount === 1 ? "share" : "shares"}
              {total && shareCount ? ` · ${money(Math.round(total / shareCount), currency)} a share` : ""} · everyone starts at 1
            </p>
          </div>
        ) : (
          <div>
            <ul className="divide-y divide-line border-y border-line">
              {ids.map((u) => (
                <li key={u} className="flex min-h-[52px] items-center gap-3">
                  <label htmlFor={`exact-${u}`} className="min-w-0 flex-1 truncate text-sm">{nameOf(u)}{info.people[u]?.left ? " (left)" : ""}</label>
                  <Input
                    id={`exact-${u}`}
                    inputMode="decimal"
                    value={rows[u].exact}
                    onChange={(e) => setRow(u, { exact: e.target.value })}
                    placeholder={(0).toFixed(minorDigits(currency))}
                    step={step}
                    className="!h-10 !w-28 text-right"
                    autoComplete="off"
                  />
                </li>
              ))}
            </ul>
            <p className={`mt-2 text-[13px] ${total && exactSum === total ? "text-lime light:text-lime-deep" : "text-text-muted"}`}>
              {money(exactSum, currency)} of {money(total || 0, currency)} split
              {total ? (exactSum === total ? " · all of it" : exactSum < total ? ` · ${money(total - exactSum, currency)} to go` : ` · ${money(exactSum - total, currency)} too much`) : ""}
            </p>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button type="submit" className="flex-1" disabled={busy}>{busy ? "Saving…" : "Save cost"}</Button>
          {cost && (
            <Button type="button" variant="ghost" icon={Trash2} className="hover:!text-coral-soft light:hover:!text-coral-deep" disabled={busy} onClick={() => setAsking(true)}>
              Delete
            </Button>
          )}
        </div>
      </form>
      {asking && (
        <ConfirmDialog
          title="Delete this cost?"
          body={`"${cost.title}" comes out of everyone's balances.`}
          confirmLabel="Delete"
          onConfirm={remove}
          onClose={() => setAsking(false)}
        />
      )}
    </Dialog>
  );
}
