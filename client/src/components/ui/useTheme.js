import { useSyncExternalStore } from "react";

// Night (.dark) is the default theme, Daybreak is .light. The class is set
// before paint by the inline script in index.html; this hook follows it (so
// the navbar toggle and Settings agree) and saves changes under the existing
// "nostosa:theme" key.
const readTheme = () =>
  typeof document !== "undefined" && document.documentElement.classList.contains("light")
    ? "light"
    : "dark";

const watchTheme = (onChange) => {
  const seen = new MutationObserver(onChange);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => seen.disconnect();
};

export default function useTheme() {
  const theme = useSyncExternalStore(watchTheme, readTheme, () => "dark");

  const setTheme = (next) => {
    const root = document.documentElement;
    root.classList.toggle("light", next === "light");
    root.classList.toggle("dark", next !== "light");
    try {
      localStorage.setItem("nostosa:theme", next);
    } catch {
      /* storage unavailable: the theme still applies for this visit */
    }
  };

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return { theme, setTheme, toggleTheme };
}
