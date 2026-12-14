import { useEffect, useMemo, useState } from 'react';
import { Backpack, Plus, X } from 'lucide-react';
import { Button } from './ui';

function ChecklistRow({ text, isChecked, onToggle, onRemove }) {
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
      </label>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${text}`}
        className="w-9 h-9 rounded-full flex items-center justify-center text-text-muted hover:text-coral-soft light:hover:text-coral-deep hover:bg-raised transition sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 shrink-0"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

// Renders the AI-generated packing list as an editable checklist. Checked state,
// the user's own items, and any items they've removed all persist per-trip in
// localStorage. Removing an AI item hides it locally (the saved trip is untouched).
export default function PackingList({ packingList, storageKey }) {
  const checkedKey = `nostosa:packing:${storageKey}`;
  const customKey = `nostosa:packing-custom:${storageKey}`;
  const removedKey = `nostosa:packing-removed:${storageKey}`;

  const loadSet = (k) => {
    try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch { return new Set(); }
  };

  const [checked, setChecked] = useState(() => loadSet(checkedKey));
  const [removed, setRemoved] = useState(() => loadSet(removedKey));
  const [customItems, setCustomItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(customKey) || '[]'); } catch { return []; }
  });
  const [newItem, setNewItem] = useState('');

  useEffect(() => { localStorage.setItem(checkedKey, JSON.stringify([...checked])); }, [checked, checkedKey]);
  useEffect(() => { localStorage.setItem(removedKey, JSON.stringify([...removed])); }, [removed, removedKey]);
  useEffect(() => { localStorage.setItem(customKey, JSON.stringify(customItems)); }, [customItems, customKey]);

  // Each category keeps original item indices (for stable ids) but hides removed ones.
  const categories = useMemo(() => {
    return (packingList || [])
      .filter((c) => c && Array.isArray(c.items) && c.items.length)
      .map((cat) => ({
        category: cat.category,
        items: cat.items
          .map((item, i) => ({ item, id: `${storageKey}::${cat.category}::${item}::${i}` }))
          .filter((x) => !removed.has(x.id)),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [packingList, removed, storageKey]);

  const allIds = useMemo(() => {
    const ids = [];
    categories.forEach((cat) => cat.items.forEach((x) => ids.push(x.id)));
    customItems.forEach((ci) => ids.push(`${storageKey}::custom::${ci.id}`));
    return ids;
  }, [categories, customItems, storageKey]);

  if (categories.length === 0 && customItems.length === 0 && !packingList) return null;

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
    setCustomItems((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text }]);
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
          Packing list
        </h3>
        <span className="text-[13px] font-semibold text-text-2">{doneCount}/{total} packed</span>
      </div>
      <p className="mt-1 text-[13px] text-text-muted">
        AI suggestions to get you started. Tick them off, remove what you don't need, and add your own.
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
        {categories.map((cat) => (
          <div key={cat.category}>
            <p className="text-[13px] uppercase tracking-[0.12em] font-semibold text-text-muted mb-1">{cat.category}</p>
            <ul>
              {cat.items.map((x) => (
                <ChecklistRow
                  key={x.id}
                  text={x.item}
                  isChecked={checked.has(x.id)}
                  onToggle={() => toggle(x.id)}
                  onRemove={() => removeAiItem(x.id)}
                />
              ))}
            </ul>
          </div>
        ))}

        {/* Your own items */}
        <div className="sm:col-span-2">
          <p className="text-[13px] uppercase tracking-[0.12em] font-semibold text-amber-soft light:text-amber-deep mb-1">Your items</p>
          <ul className="mb-3">
            {customItems.length === 0 && (
              <li className="text-sm text-text-muted py-1.5">Nothing added yet. Chargers, meds, that one lucky hat…</li>
            )}
            {customItems.map((ci) => {
              const id = `${storageKey}::custom::${ci.id}`;
              return (
                <ChecklistRow
                  key={ci.id}
                  text={ci.text}
                  isChecked={checked.has(id)}
                  onToggle={() => toggle(id)}
                  onRemove={() => removeCustom(ci.id)}
                />
              );
            })}
          </ul>
          <div className="flex gap-2">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addItem(); }}
              placeholder="Add an item…"
              aria-label="Add a packing item"
              maxLength={80}
              className="flex-1 min-w-0 h-11 rounded-field bg-bg border border-line px-4 text-sm text-text placeholder:text-text-muted transition focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
            <Button variant="secondary" shape="field" icon={Plus} onClick={addItem} disabled={!newItem.trim()}>
              Add
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
