import { Check } from "lucide-react";
import { CONTROL } from "./controlStyles";

// Field / Input (docs/DESIGN_SYSTEM.md §4). Select lives in Select.jsx.
// <Field label="Days" id="days"><Input id="days" type="number" /></Field>
// The Field's id must match the control's id so the label is connected.

// error: a coral line (wins over the rest); ok: a teal line with a tick, for
// a box that checks itself as you type ("Looks good", "They match"); hint: a
// muted line. The line under the box is read out as it changes.
// optional: adds a muted "(optional)" after the label.
export function Field({ label, id, hint, error, ok, optional = false, className = "", children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block mb-1.5 text-[13px] font-semibold text-text-2">
          {label}
          {optional && <span className="font-normal text-text-muted"> (optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-[13px] text-coral-soft light:text-coral-deep">
          {error}
        </p>
      ) : ok ? (
        <p aria-live="polite" className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-teal-soft light:text-teal-deep">
          <Check size={14} strokeWidth={3} aria-hidden="true" className="shrink-0" />
          {ok}
        </p>
      ) : (
        hint && <p aria-live="polite" className="mt-1.5 text-[13px] text-text-muted">{hint}</p>
      )}
    </div>
  );
}


// icon: a lucide icon component shown inside the left edge.
// iconClassName: its colour, e.g. "text-coral" for the destination pin.
export function Input({ icon: Icon, iconClassName = "text-text-muted", className = "", ...rest }) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none ${iconClassName}`}
        />
      )}
      <input className={`${CONTROL} ${Icon ? "pl-11" : "pl-4"} pr-4 ${className}`} {...rest} />
    </div>
  );
}

// A multi-line box with the same look as Input; it grows when dragged.
export function Textarea({ className = "", rows = 5, ...rest }) {
  return <textarea rows={rows} className={`${CONTROL} !h-auto min-h-[120px] resize-y px-4 py-3 leading-relaxed ${className}`} {...rest} />;
}
