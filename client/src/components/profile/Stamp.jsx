import { labelClasses } from "../ui";
import { placeName, tripMonth } from "./profileData";

// One stamp in the Dream passport: a saved trip's place, country and month.
// Drawn, so it needs no image.

const SHAPES = [
  (
    <>
      <circle cx="80" cy="80" r="74" strokeWidth="3" />
      <circle cx="80" cy="80" r="67" strokeWidth="1.5" />
    </>
  ),
  <path d="M8 142V62a72 48 0 0 1 144 0v80Z" strokeWidth="3" />,
  (
    <>
      <path d="M46 8h68l40 72-40 72H46L6 80Z" strokeWidth="3" />
      <path d="M50 16h60l35 64-35 64H50L15 80Z" strokeWidth="1.5" />
    </>
  ),
  (
    <>
      <ellipse cx="80" cy="80" rx="77" ry="56" strokeWidth="3" />
      <ellipse cx="80" cy="80" rx="70" ry="49" strokeWidth="1.5" strokeDasharray="3 3" />
    </>
  ),
  (
    <>
      <rect x="6" y="26" width="148" height="108" rx="10" strokeWidth="3" />
      <rect x="13" y="33" width="134" height="94" rx="5" strokeWidth="1.5" />
    </>
  ),
];
const COLORS = ["coral", "violet", "teal", "sky", "blossom", "amber", "lime"];
const TILT = [-7, 5, -3, 8, -5, 4];
const short = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// index: its place in the passport, oldest first, so a stamp keeps its look as
// more trips are added
export default function Stamp({ trip, country, index, size = 70 }) {
  const name = short(placeName(trip.destination), 16);
  return (
    <svg
      viewBox="0 0 160 160"
      width={size}
      height={size}
      aria-hidden="true"
      className={`transition-transform duration-300 group-hover/stamp:!rotate-0 ${labelClasses(COLORS[index % COLORS.length]).text}`}
      style={{ transform: `rotate(${TILT[index % TILT.length]}deg)` }}
    >
      <g fill="none" stroke="currentColor">{SHAPES[index % SHAPES.length]}</g>
      <g fill="currentColor" textAnchor="middle" className="font-display">
        {country !== name && <text x="80" y="60" fontSize="12" fontWeight="600">{short(country, 18)}</text>}
        <text x="80" y="89" fontSize={Math.min(25, 190 / Math.max(name.length, 5))} fontWeight="700">{name}</text>
        <text x="80" y="111" fontSize="13" fontWeight="600">{tripMonth(trip)}</text>
      </g>
    </svg>
  );
}
