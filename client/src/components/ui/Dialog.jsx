import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import Button from "./Button";
import HoldButton from "./HoldButton";

// Dialog (docs/DESIGN_SYSTEM.md §4): a themed popup over the page. Centred on
// larger screens, a sheet from the bottom on phones. Escape, the backdrop and
// the X all close it; focus stays inside while it's open and returns to where
// it was afterwards. It renders at the end of <body>, so a parent with a
// transform or overflow can't clip it.
//
// label: what the dialog is, for screen readers (or labelledBy, an element id)
// Focus goes to the [data-autofocus] element inside, or to the dialog itself.

const open = []; // the dialogs on screen, newest last; only the newest reacts to keys

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Dialog({
  label,
  labelledBy,
  role = "dialog",
  onClose,
  showClose = true,
  className = "max-w-lg",
  children,
}) {
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const me = {};
    const before = document.activeElement;
    open.push(me);
    if (open.length === 1) document.body.style.overflow = "hidden";
    (panel.current.querySelector("[data-autofocus]") || panel.current).focus({ preventScroll: true });

    const onKey = (e) => {
      if (open[open.length - 1] !== me) return;
      if (e.key === "Escape" && !e.defaultPrevented) {
        close.current();
      } else if (e.key === "Tab") {
        const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent);
        if (items.length === 0) {
          e.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const at = document.activeElement;
        if (e.shiftKey && (at === first || at === panel.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && at === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      open.splice(open.indexOf(me), 1);
      if (open.length === 0) document.body.style.overflow = "";
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-6 bg-[#0D1020]/70"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`dialog-in relative w-full max-h-[92dvh] overflow-y-auto scrollbar-thin text-left text-text rounded-t-[24px] sm:rounded-[24px] border border-line bg-surface shadow-float outline-none ${className}`}
      >
        {children}
        {showClose && (
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute right-3 top-3 z-10 w-11 h-11 rounded-full bg-raised text-text inline-flex items-center justify-center hover:brightness-110 transition"
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

// A yes/no question before something that can't be undone (tone "plain": a
// question before something that can, e.g. adding a photo to an album)
// hold: the confirm button has to be held for 2 seconds (HoldButton), for
// things that can't be undone, such as deleting a group.
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel = "Keep it", tone = "danger", hold = false, onConfirm, onClose }) {
  const titleId = useId();
  return (
    <Dialog role="alertdialog" labelledBy={titleId} onClose={onClose} showClose={false} className="max-w-sm p-6">
      <h2 id={titleId} className="font-display font-semibold text-xl text-text">
        {title}
      </h2>
      <p className="mt-2 mb-6 text-sm text-text-2">{body}</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} data-autofocus>
          {cancelLabel}
        </Button>
        {hold ? (
          <HoldButton
            onConfirm={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirmLabel}
          </HoldButton>
        ) : (
          <Button
            className={tone === "danger" ? "!bg-coral !text-coral-ink" : ""}
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
