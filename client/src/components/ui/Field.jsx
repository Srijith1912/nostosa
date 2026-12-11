import { ChevronDown } from "lucide-react";

// Field / Input / Select (docs/DESIGN_SYSTEM.md §4).
// <Field label="Days" id="days"><Input id="days" type="number" /></Field>
// The Field's id must match the control's id so the label is connected.

export function Field({ label, id, hint, error, className = "", children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block mb-1.5 text-[13px] font-semibold text-text-2">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-[13px] text-coral-soft light:text-coral-deep">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-text-muted">{hint}</p>
      )}
    </div>
  );
}

const CONTROL =
  "w-full h-[52px] rounded-field bg-bg border border-line text-text text-base " +
  "placeholder:text-text-muted transition " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "disabled:opacity-60 disabled:cursor-not-allowed";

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

export function Select({ icon: Icon, iconClassName = "text-text-muted", className = "", children, ...rest }) {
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
      <select
        className={`${CONTROL} appearance-none ${Icon ? "pl-11" : "pl-4"} pr-10 ${className}`}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted"
      />
    </div>
  );
}
