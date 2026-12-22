import { Sparkles } from "lucide-react";

// AIPill (docs/DESIGN_SYSTEM.md §4): floating bottom-right button that opens
// the PlannerChat popup. A pill in the text colour, so it's light on Night and
// dark on Daybreak and stands out on both.
export default function AIPill({ onClick, children = "Ask the AI" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${children}: open the AI chat`}
      className="above-nav fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 inline-flex items-center gap-2.5 h-12 pl-4 pr-5 rounded-full bg-text text-bg font-semibold text-sm shadow-float hover:scale-[1.03] transition"
    >
      <Sparkles size={18} aria-hidden="true" className="text-violet-deep light:text-violet-soft" />
      {children}
    </button>
  );
}
