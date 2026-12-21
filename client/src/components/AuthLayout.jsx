import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Eye, EyeOff } from "lucide-react";
import { wakeServer } from "../services/serverStatus";
import { DuskScene, Input, Wordmark } from "./ui";

// Login and Signup: a dusk panel beside the form on wide screens, a short dusk
// band above it on phones (docs/DESIGN_SYSTEM.md §6.6).
export default function AuthLayout({ title, subtitle, panelTitle, panelText, points = [], children }) {
  useEffect(wakeServer, []);

  return (
    <div className="flex min-h-screen w-full bg-bg text-left text-text">
      <aside className="relative hidden overflow-hidden lg:flex lg:w-1/2">
        <DuskScene flight={false} ground={false} />
        <div className="relative z-10 flex w-full flex-col p-12 text-[#FFFFFF]">
          <Wordmark tone="white" className="min-h-[44px]" />
          <div className="mt-[10vh] max-w-md">
            <p className="font-display text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#FFFFFF]">{panelTitle}</p>
            <p className="mt-3 text-lg text-[#FFFFFF]/90">{panelText}</p>
            {points.length > 0 && (
              <ul className="mt-6 space-y-2.5">
                {points.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-[15px] text-[#FFFFFF]/90">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF]/20">
                      <Check size={14} strokeWidth={3} aria-hidden="true" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>

      <main className="flex w-full flex-col lg:w-1/2">
        <div className="relative h-40 overflow-hidden lg:hidden">
          <DuskScene flight={false} />
          <div className="absolute left-5 top-3 sm:left-8">
            <Wordmark tone="white" className="min-h-[44px]" />
          </div>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-8 sm:px-12 lg:items-center lg:py-12">
          <div className="w-full max-w-md">
            <h1 className="font-display text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-[36px]">{title}</h1>
            <p className="mb-8 mt-1.5 text-text-2">{subtitle}</p>
            {children}
            <p className="mt-6 text-center">
              <Link to="/" className="inline-flex min-h-[44px] items-center text-sm text-text-2 hover:text-text">
                Back to Explore
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

// A password box with a Show / Hide button inside it
export function PasswordInput({ id, ...rest }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={shown ? "text" : "password"} className="pr-14" {...rest} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:text-text"
      >
        {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}

// The live checklist under a new password (rules from utils/passwordRules)
export function PasswordRules({ id, results }) {
  return (
    <ul id={id} aria-label="Password rules" className="mt-3 grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
      {results.map((rule) => (
        <li key={rule.id} className={`flex items-center gap-2 text-[13px] ${rule.passed ? "text-teal-soft light:text-teal-deep" : "text-text-muted"}`}>
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${rule.passed ? "bg-teal text-teal-ink" : "border border-line"}`}>
            {rule.passed && <Check size={12} strokeWidth={3} aria-hidden="true" />}
          </span>
          {rule.label}
          <span className="sr-only">{rule.passed ? ", done" : ", not yet"}</span>
        </li>
      ))}
    </ul>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="mb-5 rounded-field bg-coral/[0.14] px-4 py-3 text-sm font-medium text-coral-soft light:text-coral-deep">
      {children}
    </p>
  );
}
