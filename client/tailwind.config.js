/** @type {import('tailwindcss').Config} */

// Theme colours resolve through CSS variables (defined in index.css), so one
// class on <html> re-themes the whole app: `.dark` = Night (the default),
// `.light` = Daybreak. Variables hold "R G B" triplets so /opacity modifiers
// (e.g. bg-surface/80) keep working.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (key, steps) =>
  Object.fromEntries(steps.map((s) => [s, v(`${key}-${s}`)]));

export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  darkMode: ["class", ".dark"],
  theme: {
    extend: {
      // Plain `transition` eases a little slower and softer than Tailwind's 150ms
      transitionDuration: { DEFAULT: "220ms" },
      transitionTimingFunction: { DEFAULT: "cubic-bezier(0.22, 1, 0.36, 1)" },
      colors: {
        // ---- Night Departure v2 (docs/DESIGN_SYSTEM.md §2–3) ----
        bg: v("bg"),
        surface: v("surface"),
        raised: v("raised"),
        line: { DEFAULT: v("line"), soft: v("line-soft") },
        text: { DEFAULT: v("text"), 2: v("text-2"), muted: v("muted") },
        accent: { DEFAULT: v("accent"), on: v("on-accent") },

        // Label palette: DEFAULT = solid, ink = dark text on the solid,
        // soft = text on a tint in Night, deep = text on a tint in Daybreak.
        sky: { DEFAULT: "#79B8F4", ink: "#0F1E33", soft: "#A3CDF7", deep: "#2468B0" },
        teal: { DEFAULT: "#5CCAB8", ink: "#0E2A26", soft: "#8FDDD0", deep: "#1F7F72" },
        violet: { DEFAULT: "#B39BF5", ink: "#1E1438", soft: "#C9B8FA", deep: "#6B4FC8" },
        amber: { DEFAULT: "#F4A85C", ink: "#1B1406", soft: "#F8C48F", deep: "#9A5A14" },
        lime: { DEFAULT: "#BFDB7A", ink: "#1F2A0A", soft: "#D2E7A0", deep: "#5E7A1E" },
        // coral and blossom also keep their old numbered steps (coral-500…)
        // until every page has migrated; the named keys don't collide.
        coral: {
          ...scale("coral", [50, 100, 400, 500, 600, 700]),
          DEFAULT: "#F28B7A", ink: "#3A120B", soft: "#F7AA9D", deep: "#B4483A",
        },
        blossom: {
          ...scale("blossom", [50, 100, 200, 300, 400, 500, 600, 700]),
          DEFAULT: "#F08DBD", ink: "#3A0F24", soft: "#F5B0D2", deep: "#B0386F",
        },

        // ---- Legacy "warm editorial" scales: delete once no page uses them ----
        cream: scale("cream", [50, 100, 200, 300]),
        forest: scale("forest", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        terracotta: scale("terracotta", [50, 100, 200, 300, 400, 500, 600, 700]),
        ink: scale("ink", [300, 400, 500, 600, 700, 800, 900]),
        // Fixed near-black for photo scrims/backdrops — identical in both themes.
        night: "#141009",
      },
      fontFamily: {
        display: ['"Space Grotesk"', "system-ui", "sans-serif"],
        body: ['"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        // Only floating elements (AI pill, popovers, hero search) get a shadow.
        float: "0 12px 32px rgba(0,0,0,.35)",
        soft: "0 1px 2px rgba(20,16,9,0.05), 0 4px 12px rgba(20,16,9,0.07)",
        card: "0 2px 4px rgba(20,16,9,0.05), 0 12px 32px rgba(20,16,9,0.09)",
        hover: "0 8px 16px rgba(20,16,9,0.07), 0 24px 48px rgba(20,16,9,0.12)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
        field: "14px", // inputs and buttons inside form bands
        card: "20px",
      },
      maxWidth: {
        page: "1280px",
      },
    },
  },
  plugins: [
    // `light:` variant for the few places that differ in Daybreak
    // (e.g. label text on a tint: text-teal-soft light:text-teal-deep).
    ({ addVariant }) => addVariant("light", ".light &"),
  ],
};
