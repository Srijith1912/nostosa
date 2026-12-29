import { useEffect } from "react";

// Keeps a whole-phone screen (.screen-fit in index.css) over the part of the
// screen you can see. When the keyboard opens, phones shrink only the visual
// viewport and scroll the page to bring the text box into view; when it
// closes, the page can stay scrolled up. This follows window.visualViewport
// (--screen-top, --screen-h) and puts the page back at the top once the
// keyboard has gone, so the header and the composer never move off screen.
// While the keyboard is up, <html> has .keyboard-open: the keyboard covers
// the home bar, so the composer drops its safe-area padding (.chat-composer)
// and sits right on the keyboard (on iPhones, on Safari's ˄ ˅ ✓ bar, which a
// website can't hide).
// A text box has the focus on a touch screen: the keyboard is up. iPhones'
// installed apps shrink window.innerHeight too once the keyboard has opened,
// so comparing it with the visual viewport stops telling after the first time.
const NOT_TYPED = new Set(["button", "checkbox", "radio", "submit", "reset", "file", "range", "color", "image", "hidden"]);
function typing() {
  if (!window.matchMedia?.("(pointer: coarse)").matches) return false;
  const el = document.activeElement;
  if (!el) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  return el.tagName === "INPUT" && !NOT_TYPED.has(el.type);
}

export function useScreenFit(on) {
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!on || !vv) return undefined;
    const root = document.documentElement;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // No keyboard (the visual viewport is the whole window): back to the top
        const keyboard = typing() || window.innerHeight - vv.height > 150;
        const open = keyboard || window.innerHeight - vv.height > 1;
        if (!open && (window.scrollY || vv.offsetTop)) window.scrollTo(0, 0);
        root.classList.toggle("keyboard-open", keyboard);
        root.style.setProperty("--screen-top", `${open ? vv.offsetTop : 0}px`);
        root.style.setProperty("--screen-h", `${vv.height}px`);
      });
    };
    // The keyboard closing doesn't always resize at once: check again a moment later
    const later = () => setTimeout(fit, 350);
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    window.addEventListener("scroll", fit, { passive: true });
    document.addEventListener("focusout", later);
    document.addEventListener("focusin", fit);
    return () => {
      document.removeEventListener("focusin", fit);
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      window.removeEventListener("scroll", fit);
      document.removeEventListener("focusout", later);
      root.style.removeProperty("--screen-top");
      root.style.removeProperty("--screen-h");
      root.classList.remove("keyboard-open");
    };
  }, [on]);
}
