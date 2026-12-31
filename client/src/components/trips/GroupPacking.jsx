import { useCallback, useEffect, useState } from "react";
import { Check, Plus, UsersRound, X } from "lucide-react";
import PackingList from "../PackingList";
import { Avatar, Button } from "../ui";
import { addPackItem, claimPackItem, getPacking, removePackItem, unclaimPackItem } from "../../services/tripExtrasService";
import { errorText } from "../../services/serverStatus";

const FIELD =
  "h-11 rounded-field bg-bg border border-line px-4 text-sm text-text placeholder:text-text-muted transition " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const first = (name = "") => name.split(" ")[0] || "Someone";

function SharedRow({ item, busy, onClaim, onUnclaim, onRemove }) {
  const who = item.claimedBy;
  // Small outlined buttons (their tap area is still 44px)
  const link = "relative inline-flex h-9 shrink-0 items-center rounded-full border border-line px-3 text-[13px] font-semibold text-text-2 transition hover:bg-raised hover:text-text disabled:opacity-50 after:absolute after:-inset-1 after:content-['']";
  return (
    <li className="flex min-h-[56px] items-center gap-2 border-t border-line-soft py-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-text break-words">{item.text}</p>
        {item.claimedByMe ? (
          <p className="mt-0.5 flex items-center gap-1 text-[13px] font-semibold text-teal-soft light:text-teal-deep">
            <Check size={15} strokeWidth={2.4} aria-hidden="true" />
            You're bringing it
          </p>
        ) : who ? (
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-text-2">
            <Avatar name={who.name} src={who.profilePicture} seed={who.id} className="!h-5 !w-5 !text-[9px]" />
            <span className="truncate">{first(who.name)} brings it</span>
          </p>
        ) : null}
        <p className="text-[12px] text-text-muted">added by {item.mine ? "you" : item.addedBy?.username || first(item.addedBy?.name)}</p>
      </div>
      {item.claimedByMe ? (
        <button type="button" disabled={busy} onClick={onUnclaim} aria-label={`Undo: you won't bring ${item.text}`} className={link}>
          Undo
        </button>
      ) : who ? (
        item.canUnclaim && (
          <button type="button" disabled={busy} onClick={onUnclaim} aria-label={`Clear: ${first(who.name)} won't bring ${item.text}`} className={link}>
            Clear
          </button>
        )
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onClaim}
          aria-label={`I'll bring ${item.text}`}
          className="h-10 shrink-0 rounded-full border border-accent px-3.5 text-[13px] font-semibold text-amber-soft light:text-amber-deep hover:bg-accent/10 disabled:opacity-50"
        >
          I'll bring it
        </button>
      )}
      {item.canRemove && (
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          aria-label={`Remove ${item.text}`}
          className="-mr-2 flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-text-muted transition hover:bg-raised hover:text-coral-soft light:hover:text-coral-deep disabled:opacity-50"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

// A group trip's Packing tab: the shared list on top (on the server, the
// whole group sees it), then your own list below (in this browser), which
// also lists what you said you'll bring.
export default function GroupPacking({ tripId, packingList }) {
  const [state, setState] = useState({ items: null, canAdd: false, max: 100, error: "" });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const take = (d) => setState({ items: d.items, canAdd: d.canAdd, max: d.max, error: "" });
  useEffect(() => {
    let live = true;
    getPacking(tripId)
      .then((d) => live && take(d))
      .catch((err) => live && setState((s) => ({ ...s, items: s.items || [], error: errorText(err, "Couldn't load the shared list.") })));
    return () => {
      live = false;
    };
  }, [tripId]);

  const run = useCallback(async (call, fallback) => {
    setBusy(true);
    setNote("");
    try {
      take(await call());
      return true;
    } catch (err) {
      // A clash still answers with the list as it is now
      if (err.response?.data?.items) take(err.response.data);
      setNote(errorText(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const add = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    if (await run(() => addPackItem(tripId, t), "Couldn't add it.")) setText("");
  };

  const items = state.items || [];
  const taken = items.filter((i) => i.claimedBy).length;
  const bringing = items.filter((i) => i.claimedByMe).map((i) => ({ id: i.id, text: i.text }));
  const full = items.length >= state.max;

  return (
    <div className="space-y-4">
      <section aria-labelledby="shared-packing" className="rounded-card bg-surface border border-line-soft p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 id="shared-packing" className="flex items-center gap-2 font-display text-lg font-semibold text-text">
            <UsersRound size={18} aria-hidden="true" className="text-amber-soft light:text-amber-deep" />
            Shared with the group
          </h3>
          {items.length > 0 && <span className="text-[13px] font-semibold text-text-2">{taken} of {items.length} taken</span>}
        </div>
        <p className="mt-1 text-[13px] text-text-muted">One person brings it for everyone. The whole group sees this list.</p>

        {state.items === null ? (
          <p role="status" className="mt-4 text-sm text-text-muted">Loading the shared list…</p>
        ) : (
          <>
            {items.length > 0 ? (
              <ul className="mt-3">
                {items.map((item) => (
                  <SharedRow
                    key={item.id}
                    item={item}
                    busy={busy}
                    onClaim={() => run(() => claimPackItem(tripId, item.id), "Couldn't save that.")}
                    onUnclaim={() => run(() => unclaimPackItem(tripId, item.id), "Couldn't save that.")}
                    onRemove={() => run(() => removePackItem(tripId, item.id), "Couldn't remove it.")}
                  />
                ))}
              </ul>
            ) : (
              !state.error && <p className="mt-4 text-sm text-text-2">Nothing yet. Add what one person can bring for everyone: a tent, an adapter, a speaker.</p>
            )}
            {state.error && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
            <p role="status" className="mt-2 text-sm text-coral-soft light:text-coral-deep empty:hidden">{note}</p>
            {state.canAdd && !state.error && (
              <form onSubmit={add} className="mt-3 flex gap-2">
                <label htmlFor="shared-new" className="sr-only">Add a shared item</label>
                <input
                  id="shared-new"
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={full ? `The list holds ${state.max} things` : "Add a shared item"}
                  maxLength={80}
                  disabled={full}
                  className={`${FIELD} min-w-0 flex-1`}
                />
                <Button type="submit" variant="secondary" shape="field" icon={Plus} disabled={!text.trim() || busy || full}>
                  Add
                </Button>
              </form>
            )}
          </>
        )}
      </section>

      <PackingList packingList={packingList} storageKey={tripId} bringing={bringing} />
    </div>
  );
}
