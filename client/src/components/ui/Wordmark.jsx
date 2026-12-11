import { Link } from "react-router-dom";

// Lowercase "nostosa" beside a small compass mark (docs/DESIGN_SYSTEM.md §1).
// A text wordmark until a real logo exists.
// tone="auto" follows the theme · "white" for use over the dusk hero.
export function CompassMark({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="14" fill="none" stroke="#F4A85C" strokeWidth="2" />
      <g transform="rotate(35 16 16)">
        <path d="M16 5.5l3.6 10.5h-7.2z" fill="#F4A85C" />
        <path d="M16 26.5l-3.6-10.5h7.2z" fill="currentColor" opacity=".55" />
      </g>
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
    </svg>
  );
}

export default function Wordmark({ tone = "auto", size = "md", className = "" }) {
  const text = tone === "white" ? "text-white" : "text-text";
  const big = size === "md";
  return (
    <Link
      to="/"
      aria-label="Nostosa, go to Explore"
      className={`inline-flex items-center gap-2 rounded-full ${text} ${className}`}
    >
      <CompassMark className={big ? "w-7 h-7" : "w-6 h-6"} />
      <span
        className={`font-display font-bold tracking-[-0.03em] leading-none ${
          big ? "text-[22px]" : "text-lg"
        }`}
      >
        nostosa
      </span>
    </Link>
  );
}
