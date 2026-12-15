import { useEffect, useState } from "react";

const QUIET = 4; // the blank border scanners need, in modules

// A QR code for a link, drawn as one SVG path. Always dark on white, because
// scanners expect it; the hex matters, since Night remaps bg-white to a dark
// surface. The generator loads only when a code is shown.
export default function QrCode({ value, label, className = "" }) {
  const [code, setCode] = useState(null);

  useEffect(() => {
    let active = true;
    import("qrcode-generator")
      .then(({ default: qrcode }) => {
        const qr = qrcode(0, "M");
        qr.addData(value);
        qr.make();
        const n = qr.getModuleCount();
        let path = "";
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            if (qr.isDark(y, x)) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
          }
        }
        if (active) setCode({ value, path, size: n + QUIET * 2 });
      })
      .catch(() => {}); // the link itself is still there to copy
    return () => {
      active = false;
    };
  }, [value]);

  const ready = code?.value === value;
  return (
    <div className={`bg-[#FFFFFF] rounded-xl overflow-hidden ${className}`}>
      {ready && (
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${code.size} ${code.size}`}
          shapeRendering="crispEdges"
          className="block w-full h-full"
        >
          <path d={code.path} fill="#1A1F33" />
        </svg>
      )}
    </div>
  );
}
