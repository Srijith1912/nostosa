import { handleRovingKeyDown } from "./keyboard";
import { labelClasses } from "./labels";

// Segmented control (docs/DESIGN_SYSTEM.md §4), e.g. "Travelling as".
// Behaves like a radio group: one choice, arrow keys move between options.
// options: ["Solo", "Couple"] or [{ value: "solo", label: "Solo", color?: "teal" }, …]
// An option with a label colour is selected in its tint with a solid border
// (like the planner's chips); without one, the selected option is the light pill.
export default function Segmented({ options, value, onChange, label, className = "" }) {
  const items = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const selectedIndex = items.findIndex((o) => o.value === value);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex h-[54px] p-1 gap-1 bg-bg border border-line rounded-field ${className}`}
    >
      {items.map((o, i) => {
        const selected = i === selectedIndex;
        // Only one option is in the tab order: the selected one, or the first.
        const focusable = selected || (selectedIndex === -1 && i === 0);
        const look = !selected
          ? "border-transparent text-text-2 hover:text-text hover:bg-raised"
          : o.color
            ? `${labelClasses(o.color).tint} ${labelClasses(o.color).border}`
            : "border-transparent bg-text text-bg";
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={focusable ? 0 : -1}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) =>
              handleRovingKeyDown(e, i, items.length, (t) => onChange?.(items[t].value), "radio")
            }
            className={`flex-1 min-w-0 px-1.5 sm:px-3 rounded-[10px] border text-sm font-semibold transition truncate ${look}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
