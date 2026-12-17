// Daybreak's answer to the night stars: a morning sky around the globe, with a
// warm glow, drifting clouds, floating specks of light and a few birds. It's
// laid over the map and cut out where the globe is, so everything passes behind.

const COLORS = ["#F4A85C", "#F28B7A", "#5FAED6", "#F4A85C", "#E7B04E", "#B39BF5"];

// The same scatter every time, without Math.random
const spread = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const SPECKS = Array.from({ length: 90 }, (_, i) => ({
  x: spread(i + 1) * 100,
  y: spread(i + 101) * 100,
  r: 3 + spread(i + 201) * 4,
  color: COLORS[i % COLORS.length],
  o: 0.55 + spread(i + 301) * 0.4,
  time: 5 + spread(i + 401) * 7,
  wait: -spread(i + 501) * 10,
}));

const CLOUDS = [
  { y: 13, w: 210, o: 0.95, time: 120, at: -0.42 },
  { y: 70, w: 270, o: 0.9, time: 150, at: -0.66 },
  { y: 34, w: 150, o: 0.8, time: 95, at: -0.9 },
  { y: 84, w: 170, o: 0.85, time: 130, at: -0.15 },
];

function Cloud({ w }) {
  return (
    <svg width={w} height={w * 0.42} viewBox="0 0 200 84" fill="#FFFFFF">
      <path d="M28 80a24 24 0 0 1-3-47.800A34 34 0 0 1 88 20a28 28 0 0 1 50 10 25 25 0 0 1 36 8 21 21 0 0 1 3 42Z" />
    </svg>
  );
}

export default function DaySky({ cx, cy, d, side, hidden, motion }) {
  const r = d / 2;
  const cut = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${r - 1}px, #000 ${r + 5}px)`;
  // On narrow screens the sky stays near the globe, off the text below it
  const fade = side ? null : `linear-gradient(to bottom, #000 ${cy + r * 0.7}px, transparent ${cy + r + 40}px)`;
  const mask = fade ? `${cut}, ${fade}` : cut;
  const play = { animationPlayState: motion ? "running" : "paused" };
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${hidden ? "opacity-0" : "opacity-100"}`}
      style={{ WebkitMaskImage: mask, maskImage: mask, WebkitMaskComposite: "source-in", maskComposite: "intersect" }}
    >
      <style>{`
        @keyframes sky-float { 50% { translate: 10px -18px; opacity: .25 } }
        @keyframes sky-cloud { from { left: -25% } to { left: 110% } }
        @keyframes sky-birds { 50% { translate: 26px -12px } }
      `}</style>
      <div
        className="absolute inset-0"
        style={{
          background: [
            `radial-gradient(circle at ${cx}px ${cy}px, rgba(255,170,96,.6) ${r * 0.95}px, rgba(255,186,128,.35) ${r * 1.18}px, rgba(255,200,150,0) ${r * 1.65}px)`,
            "linear-gradient(to bottom, rgba(150,205,232,.75), rgba(190,220,230,.35) 45%, rgba(238,231,219,0) 85%)",
          ].join(","),
        }}
      />
      {CLOUDS.map((c) => (
        <span key={c.y} className="absolute" style={{ top: `${c.y}%`, opacity: c.o, animation: `sky-cloud ${c.time}s linear ${c.at * c.time}s infinite`, ...play }}>
          <Cloud w={side ? c.w : c.w * 0.5} />
        </span>
      ))}
      {/* Few behind the profile, where a speck next to a number looks like a typo */}
      {SPECKS.filter((s, i) => !side || s.x > 46 || i % 5 === 0).map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, background: s.color, opacity: s.o, animation: `sky-float ${s.time}s ease-in-out ${s.wait}s infinite`, ...play }}
        />
      ))}
      <svg
        className="absolute"
        style={{ left: side ? cx - r * 1.12 : cx + r * 0.62, top: cy - r * (side ? 0.86 : 1.02), animation: "sky-birds 14s ease-in-out infinite", ...play }}
        width={side ? 92 : 46}
        viewBox="0 0 92 46"
        fill="none"
        stroke="#3A4058"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <path d="M4 22q8-9 14 0q6-9 14 0M38 10q7-8 12 0q5-8 12 0M60 32q7-8 12 0q5-8 12 0" />
      </svg>
    </div>
  );
}
