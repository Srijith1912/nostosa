import { handleRovingKeyDown } from "./keyboard";
import useGlide from "./useGlide";

// Tabs (docs/DESIGN_SYSTEM.md §4).
// variant="underline": planner views (active = text colour + 2px amber underline)
// variant="pill":      profile, My trips, feed filters (active = light pill)
// tabs: [{ id, label, icon?, count?, panelId? }]. Give panelId and put
// role="tabpanel" id={panelId} aria-labelledby={`tab-${id}`} on the panel.
export default function Tabs({ tabs, value, onChange, variant = "underline", label, className = "" }) {
  const selectedIndex = Math.max(0, tabs.findIndex((t) => t.id === value));
  const pill = variant === "pill";
  // The light pill (or the amber underline) glides to the chosen tab
  const { row, mark } = useGlide(selectedIndex, { bar: !pill, shape: tabs.map((t) => `${t.label}${t.count ?? ""}`).join("|") });

  return (
    <div
      ref={row}
      role="tablist"
      aria-label={label}
      className={
        pill
          ? `relative flex flex-wrap gap-2 ${className}`
          : // The baseline is an inset shadow, not a border: a border plus the tabs'
            // -1px overlap made the row 1px too tall, which showed a tiny scrollbar.
            // The row still scrolls sideways on narrow screens, with no scrollbar.
            `relative flex gap-6 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_rgb(var(--line))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`
      }
    >
      <span ref={mark} aria-hidden="true" className={`glide-mark ${pill ? "rounded-full bg-text" : "bg-accent"}`} />
      {tabs.map((t, i) => {
        const selected = i === selectedIndex;
        const Icon = t.icon;
        const look = pill
          ? `h-11 px-[18px] rounded-full ${
              selected ? "text-bg" : "text-text-2 hover:text-text hover:bg-raised"
            }`
          : `h-12 border-b-2 ${
              selected ? "text-text border-transparent" : "text-text-2 border-transparent hover:text-text"
            }`;
        return (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            data-glide
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={t.panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange?.(t.id)}
            onKeyDown={(e) => handleRovingKeyDown(e, i, tabs.length, (n) => onChange?.(tabs[n].id), "tab")}
            className={`relative inline-flex min-w-[44px] items-center justify-center gap-2 shrink-0 text-sm font-semibold transition ${look}`}
          >
            {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" />}
            {t.label}
            {t.count != null && (
              <span className={`text-[13px] font-medium ${selected && pill ? "opacity-70" : "text-text-muted"}`}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
