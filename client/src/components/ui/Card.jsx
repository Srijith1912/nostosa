// Card (docs/DESIGN_SYSTEM.md §4): surface background, 1px line border,
// 20px radius. Add padding with className; pass as="section" / "article" etc.
export default function Card({ as = "div", className = "", children, ...rest }) {
  const Component = as;
  return (
    <Component
      className={`bg-surface border border-line rounded-card overflow-hidden ${className}`}
      {...rest}
    >
      {children}
    </Component>
  );
}
