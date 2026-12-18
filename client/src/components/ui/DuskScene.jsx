import { useId } from "react";

// The illustrated dusk scene (docs/DESIGN_SYSTEM.md §5): purple-to-peach sky,
// setting sun, stars, a dotted flight path and layered mountains. Decorative
// only. Place it inside a `relative` parent; by default it fills that parent.
// The last hill is filled with the page ground colour, so it melts into the
// page in both themes.
// flight={false} leaves out the dotted flight path (when text sits on the sky);
// ground={false} paints the last hill deep purple instead (a standalone panel).

const STARS = [
  [120, 70, 1.4], [260, 150, 1], [410, 60, 1.6], [560, 190, 1.1], [690, 95, 1.3],
  [840, 40, 1], [930, 170, 1.5], [1110, 80, 1.2], [1250, 200, 1], [1370, 110, 1.6],
  [40, 210, 1.1], [1010, 25, 1],
];

export default function DuskScene({ className = "absolute inset-0 h-full w-full", flight = true, ground = true }) {
  // Unique gradient id, so two scenes on one page don't clash.
  const skyId = `dusk-sky-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#211C45" />
          <stop offset=".45" stopColor="#4A3A78" />
          <stop offset=".72" stopColor="#C46E78" />
          <stop offset=".9" stopColor="#F2A86A" />
        </linearGradient>
      </defs>
      <rect width="1440" height="760" fill={`url(#${skyId})`} />
      <g fill="#FFF6E6" opacity=".8">
        {STARS.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
      <circle cx="1060" cy="560" r="96" fill="#FFD08A" opacity=".9" />
      {flight && (
        <>
          <path
            d="M-20 300 C 300 140, 700 160, 1000 260 S 1380 330, 1470 250"
            fill="none"
            stroke="#FFE7C2"
            strokeWidth="2"
            strokeDasharray="2 10"
            strokeLinecap="round"
            opacity=".7"
          />
          <path d="M1000 252 l18 6 -18 6 4 -6z" fill="#FFE7C2" />
        </>
      )}
      <path
        d="M0 600 L180 470 L300 540 L460 410 L620 560 L760 470 L900 580 L1060 460 L1220 560 L1340 480 L1440 540 L1440 760 L0 760Z"
        fill="#6A4C86"
      />
      <path
        d="M0 650 L140 580 L320 640 L520 540 L700 640 L880 570 L1080 650 L1260 580 L1440 640 L1440 760 L0 760Z"
        fill="#3E3466"
      />
      <path
        d="M0 700 C 240 660, 480 720, 720 690 S 1200 660, 1440 700 L1440 760 L0 760Z"
        style={{ fill: ground ? "rgb(var(--bg))" : "#2A2350" }}
      />
    </svg>
  );
}
