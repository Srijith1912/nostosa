import { Children, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { CONTROL } from "./controlStyles";

// Select (docs/DESIGN_SYSTEM.md §4): a themed dropdown in place of the
// browser's own menu, which looked like the device rather than Nostosa.
// It takes the same props as a native <select>, <option> children included,
// and calls onChange({ target: { value, name } }), so pages swap it in as is.
// Keyboard (WAI-ARIA "select-only combobox"): Enter, Space or the arrows open
// it; arrows, Home and End move; typing jumps to a match; Enter picks; Escape
// closes.

const optionsOf = (children) =>
  Children.toArray(children)
    .filter((c) => c?.type === "option")
    .map((c) => ({ value: c.props.value ?? String(c.props.children), label: c.props.children }));

export default function Select({
  id,
  value,
  defaultValue,
  onChange,
  name,
  icon: Icon,
  iconClassName = "text-text-muted",
  className = "",
  disabled,
  children,
  ...rest
}) {
  const options = optionsOf(children);
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => String(o.value) === String(current)),
  );

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const autoId = useId();
  const buttonId = id || autoId;
  const listId = `${buttonId}-list`;
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: "", at: 0 });

  // A click or tap outside closes it (Safari doesn't focus buttons on click,
  // so blur alone isn't enough)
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

  // Keep the highlighted option in view
  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
    buttonRef.current?.focus();
  };

  const choose = (i) => {
    const next = options[i]?.value;
    setOpen(false);
    if (next === undefined || String(next) === String(current)) return;
    if (value === undefined) setInner(next);
    onChange?.({ target: { value: next, name }, currentTarget: { value: next, name } });
  };

  // Typing letters finds the next option starting with them
  const matchTyped = (key, from) => {
    const now = Date.now();
    typed.current = {
      text: now - typed.current.at < 700 ? typed.current.text + key.toLowerCase() : key.toLowerCase(),
      at: now,
    };
    const text = typed.current.text;
    // One letter cycles from the next option; more letters refine from this one
    const start = text.length > 1 ? 0 : 1;
    for (let n = start; n < options.length + start; n += 1) {
      const i = (from + n) % options.length;
      if (String(options[i].label).toLowerCase().startsWith(text)) return i;
    }
    return -1;
  };

  const onKeyDown = (e) => {
    if (disabled || options.length === 0) return;
    const last = options.length - 1;
    const isChar = e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      } else if (isChar) {
        const i = matchTyped(e.key, selectedIndex);
        if (i >= 0) choose(i);
      }
      return;
    }
    const move = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key];
    if (move !== undefined) {
      e.preventDefault();
      setActive(move);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (isChar) {
      const i = matchTyped(e.key, active);
      if (i >= 0) setActive(i);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      {Icon && (
        <Icon
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none ${iconClassName}`}
        />
      )}
      <button
        ref={buttonRef}
        type="button"
        id={buttonId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`${CONTROL} flex items-center text-left ${Icon ? "pl-11" : "pl-4"} pr-10 ${className}`}
        {...rest}
      >
        <span className="truncate">{options[selectedIndex]?.label}</span>
      </button>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted transition-transform duration-200 ${
          open ? "rotate-180" : ""
        }`}
      />
      {name && <input type="hidden" name={name} value={current} />}

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={buttonId}
          tabIndex={-1}
          className="menu-in absolute z-50 left-0 right-0 mt-1.5 max-h-72 overflow-auto rounded-field bg-surface border border-line shadow-float p-1.5"
        >
          {options.map((o, i) => {
            const selected = i === selectedIndex;
            return (
              <li
                key={`${o.value}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                data-index={i}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={`flex items-center justify-between gap-3 min-h-[44px] px-3 rounded-[10px] cursor-pointer text-sm transition-colors ${
                  i === active ? "bg-raised text-text" : "text-text-2"
                } ${selected ? "font-semibold" : ""}`}
              >
                <span className="truncate">{o.label}</span>
                {selected && <Check size={16} aria-hidden="true" className="shrink-0 text-amber-soft light:text-amber-deep" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
