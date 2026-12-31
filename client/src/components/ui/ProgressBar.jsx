// A thin bar that fills from 0 to 100, with the number beside its label.
// label: what's loading (also read out); thin: a 4px bar with no words
// (on a photo thumbnail); tone: amber (default) or teal.
export default function ProgressBar({ value, label, note, thin = false, tone = "amber", className = "" }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const fill = tone === "teal" ? "bg-teal" : "bg-accent";
  const bar = (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`overflow-hidden rounded-full ${thin ? "h-1 bg-[#1A1F33]/60" : "h-2.5 bg-raised"}`}
    >
      <div className={`h-full rounded-full ${fill} transition-[width] duration-300 ease-out`} style={{ width: `${pct}%` }} />
    </div>
  );
  if (thin) return <div className={className}>{bar}</div>;
  return (
    <div className={className}>
      {bar}
      <p className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 text-text-2">{note || label}</span>
        <b className="tabular-nums text-text">{pct}%</b>
      </p>
    </div>
  );
}
