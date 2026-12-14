import { Lightbulb } from "lucide-react";
import { LABEL_COLORS, labelClasses } from "../ui";

// Travel tips card: one coloured bullet per tip, cycling the label palette.
export default function TravelTips({ tips = [] }) {
  if (!tips.length) return null;
  return (
    <section className="rounded-card bg-surface border border-line-soft p-5">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-text">
        <Lightbulb size={18} aria-hidden="true" className="text-amber-soft light:text-amber-deep" />
        Travel tips
      </h3>
      <ul className="mt-3 space-y-2.5">
        {tips.map((tip, i) => (
          <li key={i} className="flex gap-2.5 text-sm text-text-2">
            <span
              aria-hidden="true"
              className={`mt-[7px] w-2 h-2 rounded-full shrink-0 ${labelClasses(LABEL_COLORS[i % LABEL_COLORS.length]).dot}`}
            />
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
