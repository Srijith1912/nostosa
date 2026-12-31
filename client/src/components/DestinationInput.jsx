import { CONTROL } from "./ui/controlStyles";
import { useEffect, useId, useRef, useState } from "react";
import { autocompleteDestinations } from "../utils/geocode";

// Destination input with an autocomplete dropdown of real places (Mapbox, or
// the server's Open-Meteo search when there's no Mapbox token). Each option
// shows its region and country, so namesakes are easy to tell apart. Calls
// onChange with the selected/typed string, and onSelect(place) when an option
// is picked from the list.
export default function DestinationInput({
  value,
  onChange,
  onSelect,
  placeholder,
  className = `${CONTROL} px-4`,
  inputClassName,
  id,
  iconLeft,
  ariaLabel = "Destination",
  invalid = false, // left empty when the form was sent: a coral outline
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const wrapperRef = useRef(null);
  const listId = useId();
  const expanded = open && suggestions.length > 0;
  const lastFetchedFor = useRef("");
  // Track whether the most recent input came from the user typing vs. a programmatic value change.
  // We only fetch suggestions on user-typed input — keeps the dropdown from popping up after a select.
  const userTypedRef = useRef(false);

  // Debounced fetch
  useEffect(() => {
    if (!userTypedRef.current) return;
    const q = (value || "").trim();
    if (q.length < 2) return;
    if (q === lastFetchedFor.current) return;
    // A slower reply for an earlier keystroke must not replace a newer one
    let current = true;
    const t = setTimeout(async () => {
      const results = await autocompleteDestinations(q);
      if (!current) return;
      lastFetchedFor.current = q;
      setSuggestions(results);
      setHighlight(-1);
      // Not if they've moved on to another field meanwhile
      if (results.length > 0 && wrapperRef.current?.contains(document.activeElement)) setOpen(true);
    }, 220);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [value]);

  // Close on outside click
  useEffect(() => {
    const onDoc = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const handleInput = (e) => {
    const next = e.target.value;
    userTypedRef.current = true;
    if (next.trim().length < 2) {
      // Too short to search: drop the old list, and let the same text search again later
      lastFetchedFor.current = "";
      setSuggestions([]);
    }
    onChange(next);
  };

  const handleSelect = (s) => {
    userTypedRef.current = false;
    onChange(s.name);
    onSelect?.(s);
    setOpen(false);
    setSuggestions([]);
  };

  const handleKey = (e) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? suggestions.length - 1 : h - 1));
    } else if (e.key === "Enter" && highlight >= 0) {
      e.preventDefault();
      handleSelect(suggestions[highlight]);
    } else if (e.key === "Escape") {
      e.preventDefault(); // closes the list only, not a dialog around it
      setOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      {iconLeft ? (
        <div className="flex items-center gap-3">
          {iconLeft}
          <input
            id={id}
            type="text"
            value={value}
            onChange={handleInput}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onBlur={() => setOpen(false)} // picking an option keeps the focus here
            onKeyDown={handleKey}
            placeholder={placeholder}
            aria-label={ariaLabel}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-invalid={invalid || undefined}
            aria-activedescendant={expanded && highlight >= 0 ? `${listId}-${highlight}` : undefined}
            className={inputClassName || className}
          />
        </div>
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          onChange={handleInput}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setOpen(false)} // picking an option keeps the focus here
          onKeyDown={handleKey}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
            aria-invalid={invalid || undefined}
          aria-activedescendant={expanded && highlight >= 0 ? `${listId}-${highlight}` : undefined}
          className={inputClassName || className}
        />
      )}

      {expanded && (
        <ul
          id={listId}
          role="listbox"
          className="menu-in absolute left-0 right-0 top-full mt-1 z-50 bg-surface border border-line rounded-field shadow-float max-h-64 overflow-y-auto scrollbar-thin text-left"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.id || s.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(s);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`px-4 py-2.5 text-sm cursor-pointer transition ${
                i === highlight ? "bg-raised text-text" : "text-text hover:bg-raised"
              }`}
            >
              <div className="font-medium">{s.shortName}</div>
              {(s.detail ?? s.name) && (
                <div className="text-[13px] text-text-muted truncate">{s.detail ?? s.name}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
