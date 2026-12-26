import { useEffect, useId, useMemo, useState } from 'react';
import { Backpack, Plus, X } from 'lucide-react';
import { Button } from './ui';

const MISC = 'Miscellaneous';
const keyOf = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();

const FIELD =
  'h-11 rounded-field bg-bg border border-line px-4 text-sm text-text placeholder:text-text-muted transition ' +
  'focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30';

function ChecklistRow({ text, hint, isChecked, onToggle, onRemove }) {
  return (
    <li className="flex items-center gap-2 group min-h-[40px]">
      <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0 py-1.5">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={onToggle}
          className="w-[18px] h-[18px] accent-amber shrink-0"
        />
        <span className={`text-sm transition ${isChecked ? 'text-text-muted line-through' : 'text-text-2 group-hover:text-text'}`}>
          {text}
        </span>
        {hint && <span className="text-[12px] text-text-muted">{hint}</span>}
      </label>
      {onRemove && <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${text}`}
        className="w-9 h-9 rounded-full flex items-center justify-center text-text-muted hover:text-coral-soft light:hover:text-coral-deep hover:bg-raised transition sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 shrink-0"
      >
        <X size={16} aria-hidden="true" />
      </button>}
    </li>
  );
}

// Renders the AI-generated packing list as an editable checklist. Checked state,
// the user's own items, and any items they've removed all persist per-trip in
// localStorage. Removing an AI item hides it locally (the saved trip is untouched).
// The user's own items go under the section they name: an existing heading
// (any capitalisation), a new heading, or Miscellaneous when left empty.
// bringing: on a group trip, the shared items you said you'll bring
// ([{ id, text }]); they come first, ticked here like the rest.
export default function PackingList({ packingList, storageKey, bringing = null }) {
  const checkedKey = `nostosa:packing:${storageKey}`;
  const customKey = `nostosa:packing-custom:${storageKey}`;
  const removedKey = `nostosa:packing-removed:${storageKey}`;
  const sectionListId = useId();

  const loadSet = (k) => {
    try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch { return new Set(); }
  };

  const [checked, setChecked] = useState(() => loadSet(checkedKey));
  const [removed, setRemoved] = useState(() => loadSet(removedKey));
  // [{ id, text, category? }] (items saved before sections existed have no category)
  const [customItems, setCustomItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(customKey) || '[]'); } catch { return []; }
  });
  const [newItem, setNewItem] = useState('');
  const [newSection, setNewSection] = useState('');

  useEffect(() => { localStorage.setItem(checkedKey, JSON.stringify([...checked])); }, [checked, checkedKey]);
  useEffect(() => { localStorage.setItem(removedKey, JSON.stringify([...removed])); }, [removed, removedKey]);
  useEffect(() => { localStorage.setItem(customKey, JSON.stringify(customItems)); }, [customItems, customKey]);

  const aiCategories = useMemo(
    () => (packingList || []).filter((c) => c && c.category && Array.isArray(c.items) && c.items.length),
    [packingList],
  );

  // Sections in order: the AI's, then ones the user made, then Miscellaneous.
  // Each AI item keeps its original index in its id (stable ids) and removed
  // ones are hidden; the user's items join the section they named.
  const sections = useMemo(() => {
    const list = aiCategories.map((cat) => ({
      name: cat.category,
      items: cat.items
        .map((item, i) => ({ text: item, id: `${storageKey}::${cat.category}::${item}::${i}`, custom: null }))
        .filter((x) => !removed.has(x.id)),
    }));
    const byKey = new Map(list.map((s) => [keyOf(s.name), s]));
    const misc = { name: MISC, items: [] };
    customItems.forEach((ci) => {
      const row = { text: ci.text, id: `${storageKey}::custom::${ci.id}`, custom: ci.id };
      const k = ci.category ? keyOf(ci.category) : '';
      if (!k || k === keyOf(MISC)) {
        misc.items.push(row);
        return;
      }
      if (!byKey.has(k)) {
        const made = { name: ci.category.trim(), items: [] };
        byKey.set(k, made);
        list.push(made);
      }
      byKey.get(k).items.push(row);
    });
    return [...list, misc].filter((s) => s.items.length > 0);
  }, [aiCategories, customItems, removed, storageKey]);

  // Headings offered as suggestions in the section box
  const sectionNames = useMemo(
    () => [...new Set([...aiCategories.map((c) => c.category), ...sections.map((s) => s.name), MISC])],
    [aiCategories, sections],
  );

  if (sections.length === 0 && !packingList && !bringing) return null;

  const shown = bringing?.length
    ? [{ name: "You're bringing", items: bringing.map((b) => ({ text: b.text, id: `shared::${b.id}`, custom: null, shared: true })) }, ...sections]
    : sections;
  const allIds = shown.flatMap((s) => s.items.map((x) => x.id));
  const total = allIds.length;
  const doneCount = allIds.filter((id) => checked.has(id)).length;
  const progress = total ? Math.round((doneCount / total) * 100) : 0;

  const toggle = (id) => setChecked((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const removeAiItem = (id) => {
    setRemoved((prev) => new Set(prev).add(id));
    setChecked((prev) => { const n = new Set(prev); n.delete(id); return n; });
  };

  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    // Use the existing heading's own spelling when the typed one matches it
    const typed = newSection.trim().replace(/\s+/g, ' ');
    const match = sectionNames.find((n) => keyOf(n) === keyOf(typed));
    const category = typed ? match || typed : '';
    setCustomItems((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text, category },
    ]);
    setNewItem('');
  };

  const removeCustom = (id) => {
    setCustomItems((prev) => prev.filter((ci) => ci.id !== id));
    setChecked((prev) => { const n = new Set(prev); n.delete(`${storageKey}::custom::${id}`); return n; });
  };

  return (
    <section className="rounded-card bg-surface border border-line-soft p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-text">
          <Backpack size={18} aria-hidden="true" className="text-teal-soft light:text-teal-deep" />
          {bringing ? "Your packing list" : "Packing list"}
        </h3>
        <span className="text-[13px] font-semibold text-text-2">{doneCount}/{total} packed</span>
      </div>
      <p className="mt-1 text-[13px] text-text-muted">
        {bringing
          ? "Only you see this list and your ticks. Things you said you'll bring show here too."
          : "AI suggestions to get you started. Tick them off, remove what you don't need, and add your own."}
      </p>

      <div
        className="mt-4 mb-5 h-1.5 bg-raised rounded-full overflow-hidden"
        role="progressbar"
        aria-label="Packed"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-teal transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
        {shown.map((section) => (
          <div key={section.name}>
            <p className="text-[13px] uppercase tracking-[0.12em] font-semibold text-text-muted mb-1">{section.name}</p>
            <ul>
              {section.items.map((x) => (
                <ChecklistRow
                  key={x.id}
                  text={x.text}
                  hint={x.shared ? "for the group" : ""}
                  isChecked={checked.has(x.id)}
                  onToggle={() => toggle(x.id)}
                  onRemove={x.shared ? null : () => (x.custom ? removeCustom(x.custom) : removeAiItem(x.id))}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Add your own */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addItem();
        }}
        className="mt-6 pt-5 border-t border-line-soft"
      >
        <p className="text-[13px] uppercase tracking-[0.12em] font-semibold text-amber-soft light:text-amber-deep mb-2">
          Add your own
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-2">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Item, e.g. Phone charger"
            aria-label="Item to pack"
            maxLength={80}
            className={`${FIELD} min-w-0`}
          />
          <input
            type="text"
            value={newSection}
            onChange={(e) => setNewSection(e.target.value)}
            placeholder="Section (optional)"
            aria-label="Section (optional)"
            aria-describedby={`${sectionListId}-hint`}
            list={sectionListId}
            maxLength={40}
            className={`${FIELD} min-w-0`}
          />
          <datalist id={sectionListId}>
            {sectionNames.map((n) => <option key={n} value={n} />)}
          </datalist>
          <Button type="submit" variant="secondary" shape="field" icon={Plus} disabled={!newItem.trim()}>
            Add
          </Button>
        </div>
        <p id={`${sectionListId}-hint`} className="mt-2 text-[13px] text-text-muted">
          Use an existing heading to add under it, a new name to start a section, or leave it empty for {MISC}.
        </p>
      </form>
    </section>
  );
}
