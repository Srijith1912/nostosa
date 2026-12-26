import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { CONTROL } from "./controlStyles";

// DatePicker (docs/DESIGN_SYSTEM.md §4): a field-like button that opens a
// themed calendar, in place of the browser's date input (its calendar looked
// like the device, and on phones the input overflowed its column).
// value / onChange use "YYYY-MM-DD" strings, "" for none. Days before `min`
// are greyed and can't be picked.
// Keyboard: arrows move a day or a week, Page Up / Page Down a month, Home and
// End to the week's ends, Enter picks, Escape closes.

const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
// Same day of the month, clamped (Jan 31 + 1 month → Feb 28)
const addMonths = (iso, n) => {
  const d = fromISO(iso);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), last));
  return toISO(target);
};
const monthOf = (iso) => iso.slice(0, 7); // "2026-12"

// First day of the week for the visitor's locale (0 = Sunday)
const WEEK_START = (() => {
  try {
    const locale = new Intl.Locale(navigator.language);
    const info = locale.getWeekInfo?.() || locale.weekInfo;
    return (info?.firstDay ?? 7) % 7;
  } catch {
    return 0;
  }
})();

const POPOVER_WIDTH = 336; // 7 × 44px days + padding
const EDGE = 16;
const GAP = 6;

// Where the calendar goes: under the field, or above it when there's more room
// there, nudged in from the screen's edges. It floats (position: fixed), so it
// never stretches a popup or a card it sits in.
const placeBy = (field, height) => {
  const r = field.getBoundingClientRect();
  const width = Math.min(POPOVER_WIDTH, window.innerWidth - EDGE * 2);
  const left = Math.min(Math.max(r.left, EDGE), window.innerWidth - EDGE - width);
  const below = window.innerHeight - r.bottom - GAP - EDGE;
  const above = r.top - GAP - EDGE;
  const up = below < height && above > below;
  const top = up ? r.top - GAP - height : r.bottom + GAP;
  return { left, width, top: Math.max(EDGE, Math.min(top, window.innerHeight - EDGE - height)) };
};

export default function DatePicker({
  id,
  value = "",
  onChange,
  min,
  placeholder = "Pick a date",
  dialogLabel = "Choose a date",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [focusDate, setFocusDate] = useState(value || toISO(new Date()));
  const [spot, setSpot] = useState(null); // { left, top, width } on screen
  const popRef = useRef(null);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const gridRef = useRef(null);

  const today = toISO(new Date());
  const isDisabled = (iso) => Boolean(min) && iso < min;

  // Move keyboard focus to the focused day whenever it changes
  useEffect(() => {
    if (open) gridRef.current?.querySelector(`[data-date="${focusDate}"]`)?.focus();
  }, [open, focusDate]);

  // A click or tap outside closes it
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  // Place it once it's drawn (its height decides above or below), and follow
  // the field when the page or a popup scrolls or the window resizes
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => buttonRef.current && setSpot(placeBy(buttonRef.current, popRef.current?.offsetHeight || 420));
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, focusDate]);

  const openPicker = () => {
    const start = value || (min && min > today ? min : today);
    setFocusDate(start);
    setSpot(null);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const pick = (iso) => {
    if (isDisabled(iso)) return;
    onChange?.(iso);
    close();
  };

  const onGridKey = (e) => {
    const step = {
      ArrowLeft: () => addDays(focusDate, -1),
      ArrowRight: () => addDays(focusDate, 1),
      ArrowUp: () => addDays(focusDate, -7),
      ArrowDown: () => addDays(focusDate, 7),
      PageUp: () => addMonths(focusDate, -1),
      PageDown: () => addMonths(focusDate, 1),
      Home: () => addDays(focusDate, -((fromISO(focusDate).getDay() - WEEK_START + 7) % 7)),
      End: () => addDays(focusDate, 6 - ((fromISO(focusDate).getDay() - WEEK_START + 7) % 7)),
    }[e.key];
    if (step) {
      e.preventDefault();
      setFocusDate(step());
    }
  };

  // The month being shown, as a grid of weeks (null = a blank cell)
  const [year, month] = monthOf(focusDate).split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const lead = (first.getDay() - WEEK_START + 7) % 7;
  const cells = [
    ...Array(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => toISO(new Date(year, month - 1, i + 1))),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const monthTitle = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 1, 1 + ((WEEK_START + i) % 7)); // Feb 1, 2026 is a Sunday
    return {
      short: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      long: d.toLocaleDateString(undefined, { weekday: "long" }),
    };
  });
  const canGoBack = !min || monthOf(addMonths(focusDate, -1)) >= monthOf(min);

  const shown = value
    ? fromISO(value).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    : "";

  return (
    <div
      ref={wrapRef}
      className="relative"
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <CalendarDays
        size={18}
        aria-hidden="true"
        className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted"
      />
      <button
        ref={buttonRef}
        type="button"
        id={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : openPicker())}
        className={`${CONTROL} flex items-center text-left pl-11 pr-10 ${className}`}
      >
        <span className={`truncate ${shown ? "" : "text-text-muted"}`}>{shown || placeholder}</span>
      </button>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted transition-transform duration-200 ${
          open ? "rotate-180" : ""
        }`}
      />

      {open && (
        <div
          role="dialog"
          aria-label={dialogLabel}
          ref={popRef}
          style={spot ? { left: spot.left, top: spot.top, width: spot.width } : { left: 0, top: 0, width: POPOVER_WIDTH, visibility: "hidden" }}
          className="menu-in fixed z-[70] rounded-card bg-surface border border-line shadow-float p-3"
          onBlur={(e) => {
            // Tabbing out of the calendar closes it
            if (e.relatedTarget && !wrapRef.current?.contains(e.relatedTarget)) setOpen(false);
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <button
              type="button"
              aria-label="Previous month"
              disabled={!canGoBack}
              onClick={() => setFocusDate(addMonths(focusDate, -1))}
              className="h-11 w-11 grid place-items-center rounded-full text-text-2 hover:bg-raised hover:text-text disabled:opacity-30 disabled:pointer-events-none"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <p aria-live="polite" className="font-display font-semibold text-text">
              {monthTitle}
            </p>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setFocusDate(addMonths(focusDate, 1))}
              className="h-11 w-11 grid place-items-center rounded-full text-text-2 hover:bg-raised hover:text-text"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>

          <table ref={gridRef} role="grid" aria-label={monthTitle} className="w-full table-fixed border-collapse" onKeyDown={onGridKey}>
            <thead>
              <tr>
                {weekdays.map((d) => (
                  <th key={d.long} scope="col" abbr={d.long} className="h-8 text-[12px] font-semibold text-text-muted">
                    {d.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week, w) => (
                <tr key={w}>
                  {week.map((iso, i) => {
                    if (!iso) return <td key={`b${i}`} />;
                    const selected = iso === value;
                    const disabled = isDisabled(iso);
                    const isToday = iso === today;
                    return (
                      <td key={iso} className="p-0 text-center">
                        <button
                          type="button"
                          data-date={iso}
                          tabIndex={iso === focusDate ? 0 : -1}
                          aria-pressed={selected}
                          aria-disabled={disabled || undefined}
                          aria-label={fromISO(iso).toLocaleDateString(undefined, {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })}
                          aria-current={isToday ? "date" : undefined}
                          onClick={() => pick(iso)}
                          onFocus={() => iso !== focusDate && setFocusDate(iso)}
                          className={`mx-auto h-11 w-11 grid place-items-center rounded-full text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                            selected
                              ? "bg-accent text-accent-on font-bold"
                              : disabled
                                ? "text-text-muted/40 cursor-not-allowed"
                                : `text-text hover:bg-raised ${isToday ? "ring-1 ring-inset ring-accent font-semibold" : ""}`
                          }`}
                        >
                          {Number(iso.slice(8))}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-2 pt-2 border-t border-line-soft flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange?.("");
                close();
              }}
              disabled={!value}
              className="h-11 px-3 rounded-full text-sm font-semibold text-text-2 hover:bg-raised hover:text-text disabled:opacity-40 disabled:pointer-events-none"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => (isDisabled(today) ? setFocusDate(min) : pick(today))}
              className="h-11 px-3 rounded-full text-sm font-semibold text-amber-soft light:text-amber-deep hover:bg-raised"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
