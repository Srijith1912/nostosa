import { useEffect, useId, useRef, useState } from "react";

// A button for something that can't be undone: it has to be held for
// `ms` (2 s) while it fills with coral. Letting go early does nothing. With a
// keyboard, hold Space or Enter. `onStart` runs first and can return false to
// refuse (say, when a password is missing).
export default function HoldButton({ children, onConfirm, onStart, ms = 2000, disabled, className = "", holdingLabel = "Keep holding…" }) {
  const hintId = useId();
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    if (disabled || holding) return;
    if (onStart && onStart() === false) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, ms);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-describedby={hintId}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative inline-flex h-11 touch-none select-none items-center justify-center overflow-hidden whitespace-nowrap rounded-full border border-coral px-5 text-sm font-bold text-text [-webkit-touch-callout:none] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <span>{holding ? holdingLabel : children}</span>
      {/* The fill carries its own copy of the words, so they stay readable
          where it has reached in both themes */}
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center bg-coral-deep text-[#FFFFFF]"
        style={{
          clipPath: holding ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
          transition: holding ? `clip-path ${ms}ms linear` : "clip-path 0.2s ease-out",
        }}
      >
        {holding ? holdingLabel : children}
      </span>
      <span id={hintId} className="sr-only">
        Press and hold for {Math.round(ms / 1000)} seconds
      </span>
    </button>
  );
}
