// The installable app: the install prompt, whether we're running installed,
// and the browser bar's colour. startPwa() runs once, before React starts,
// because the browser offers the install prompt only once, early.

const BAR = { dark: "#1A1F33", light: "#EEE7DB" }; // --bg in each theme

let promptEvent = null;
// Installed on this device: remembered, because a browser tab can't tell by
// itself (only the installed window runs "standalone"). The installed app
// and the browser share this storage, so opening the app once marks it.
const KEY = "nostosa:installed";
const remembered = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const remember = (on) => {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // private mode: the button just shows
  }
};
let installed = false;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());

export function startPwa() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // offered from Settings, not as a surprise banner
    promptEvent = e;
    // Chrome offers this only when the app isn't installed (it was removed)
    installed = false;
    remember(false);
    tell();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    installed = true;
    remember(true);
    tell();
  });
  if (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true) remember(true);
  // Chrome on Android and laptops can also say whether this site's app is installed
  navigator.getInstalledRelatedApps?.()
    .then((apps) => {
      if (apps?.length && !promptEvent) {
        installed = true;
        remember(true);
        tell();
      }
    })
    .catch(() => {});

  // Keep the bar colour in step with the theme
  const meta = document.querySelector('meta[name="theme-color"]');
  const paint = () => meta?.setAttribute("content", document.documentElement.classList.contains("light") ? BAR.light : BAR.dark);
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
}

// Running as the installed app (home screen or desktop window)
export const runningInstalled = () =>
  installed ||
  remembered() ||
  window.matchMedia?.("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

// iPhone and iPad have no install prompt: it's Share, then Add to Home Screen
export const isApple = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const installState = () => (runningInstalled() ? "installed" : promptEvent ? "ready" : isApple() ? "apple" : "other");

export function watchInstall(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Shows the browser's own install dialog. Resolves true when it's accepted.
export async function askToInstall() {
  if (!promptEvent) return false;
  const e = promptEvent;
  promptEvent = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") {
    installed = true;
    remember(true);
  }
  tell();
  return outcome === "accepted";
}
