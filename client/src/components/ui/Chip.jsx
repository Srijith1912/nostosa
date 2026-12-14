import { labelClasses } from "./labels";

// Chip (docs/DESIGN_SYSTEM.md §2.2 and §4).
// variant="filter": a toggle button. Unselected = surface + line border + an
//   optional coloured dot. Selected look:
//     selectedLook="light" (default): the light pill (category filters, tabs)
//     selectedLook="tint": tint + solid border + coloured text (interest and
//                          budget chips in the planner and profile)
// variant="category": tinted chip with an icon, solid when selected (Explore)
// variant="tag":   tint + coloured text (destination tags), not interactive
// variant="label": solid colour + dark text (on photos, day pills)
// color: sky · teal · violet · coral · amber · lime · blossom

export default function Chip({
  variant = "tag",
  color,
  selected = false,
  selectedLook = "light",
  icon: Icon,
  className = "",
  children,
  ...rest
}) {
  const c = labelClasses(color);

  // variant="category": Explore's category filter. Tinted in its own colour
  // with an icon; the selected chip goes solid. Without a colour ("All") it
  // falls back to the neutral filter look.
  if (variant === "category") {
    let look;
    if (!color) {
      look = selected ? "bg-text text-bg" : "bg-surface border border-line text-text-2 hover:text-text";
    } else {
      look = selected ? `${c.solid} shadow-float` : `${c.tint} hover:brightness-110`;
    }
    return (
      <button
        type="button"
        aria-pressed={selected}
        className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition ${look} ${className}`}
        {...rest}
      >
        {Icon && <Icon size={16} strokeWidth={2.25} aria-hidden="true" />}
        {children}
      </button>
    );
  }

  if (variant === "filter") {
    let look;
    if (!selected) {
      look = "bg-surface border-line text-text-2 hover:text-text hover:bg-raised";
    } else if (selectedLook === "tint" && color) {
      look = `${c.tint} ${c.border}`;
    } else {
      look = "bg-text text-bg border-transparent";
    }
    return (
      <button
        type="button"
        aria-pressed={selected}
        className={`inline-flex items-center gap-2 min-h-[44px] px-[18px] py-2.5 rounded-full border text-sm font-semibold transition ${look} ${className}`}
        {...rest}
      >
        {color && !(selected && selectedLook === "tint") && (
          <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${c.dot}`} />
        )}
        {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" />}
        {children}
      </button>
    );
  }

  if (variant === "label") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${c.solid} ${className}`}
        {...rest}
      >
        {Icon && <Icon size={14} strokeWidth={2.25} aria-hidden="true" />}
        {children}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-semibold ${c.tint} ${className}`}
      {...rest}
    >
      {Icon && <Icon size={14} strokeWidth={2} aria-hidden="true" />}
      {children}
    </span>
  );
}
