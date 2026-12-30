// Button (docs/DESIGN_SYSTEM.md §4).
// variant: primary (amber CTA) · secondary (outlined) · ghost · light (cream pill
//          for dark heroes, same in both themes)
// size:    sm = 36px (its tap area still 44px) · md = 44px · lg = 52px.
//          A small outlined button (variant secondary, size sm) is for actions
//          that used to be underlined words: Log in, Undo, Add a bio.
// shape:   pill (standalone) · field (14px radius, inside form bands)
// as:      render as a Link or <a> instead of <button>, e.g. as={Link} to="/planner"
// icon / iconRight: a lucide icon component. For an icon-only button pass
//          iconOnly and an aria-label.

const VARIANTS = {
  primary: "bg-accent text-accent-on font-bold hover:brightness-105 active:brightness-95",
  secondary: "border border-line text-text font-semibold hover:bg-raised",
  ghost: "text-text-2 font-semibold hover:bg-raised hover:text-text",
  light: "bg-[#F4EFE6] text-[#1A1F33] font-bold hover:bg-white",
};

const SIZES = {
  sm: { box: "relative h-9 px-3.5 text-[13px] gap-1.5 after:absolute after:-inset-1 after:content-['']", square: "w-9 h-9", glyph: 15 },
  md: { box: "h-11 px-5 text-sm gap-2", square: "w-11 h-11", glyph: 18 },
  lg: { box: "h-[52px] px-6 text-base gap-2.5", square: "w-[52px] h-[52px]", glyph: 20 },
};

export default function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  shape = "pill",
  icon: Icon,
  iconRight: IconRight,
  iconOnly = false,
  className = "",
  children,
  ...rest
}) {
  const s = SIZES[size] || SIZES.md;
  const classes = [
    "inline-flex items-center justify-center whitespace-nowrap transition select-none",
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100",
    shape === "field" ? "rounded-field" : "rounded-full",
    VARIANTS[variant] || VARIANTS.primary,
    iconOnly ? s.square : s.box,
    className,
  ].join(" ");

  // Plain <button>s default to type="button" so they never submit a form by accident.
  const typeProp = Component === "button" && !rest.type ? { type: "button" } : {};

  return (
    <Component className={classes} {...typeProp} {...rest}>
      {Icon && <Icon size={s.glyph} strokeWidth={2} aria-hidden="true" />}
      {!iconOnly && children}
      {IconRight && <IconRight size={s.glyph} strokeWidth={2} aria-hidden="true" />}
    </Component>
  );
}
