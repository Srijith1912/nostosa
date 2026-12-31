import { useState } from "react";

// The drawn part of an on/off switch. The button around it keeps
// role="switch", aria-checked and the label, and needs the `sw` class: while
// it's pressed the knob squashes (index.css). Turning it on flashes teal,
// turning it off flashes coral. Reduce motion: no squash, no flash.
const SIZES = {
  md: { track: "h-7 w-12", knob: 20, travel: 20, grow: 6 },
  sm: { track: "h-6 w-10", knob: 16, travel: 16, grow: 5 },
};

export default function SwitchTrack({ on, size = "md" }) {
  const s = SIZES[size] || SIZES.md;
  // A flash only when it changes, not when it first appears
  const [seen, setSeen] = useState(on);
  const [flash, setFlash] = useState(0);
  if (seen !== on) {
    setSeen(on);
    setFlash((n) => n + 1);
  }
  return (
    <span aria-hidden="true" className={`relative shrink-0 rounded-full transition-colors duration-300 ${s.track} ${on ? "bg-teal" : "bg-line"}`}>
      {flash > 0 && <span key={flash} className={`absolute inset-0 rounded-full ${on ? "sw-flash-on" : "sw-flash-off"}`} />}
      <span
        data-on={on}
        className="sw-knob absolute left-1 top-1/2 rounded-full bg-[#FFFFFF] shadow"
        style={{ "--k": `${s.knob}px`, "--travel": `${s.travel}px`, "--grow": `${s.grow}px`, height: s.knob, marginTop: -s.knob / 2 }}
      />
    </span>
  );
}
