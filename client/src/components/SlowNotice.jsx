import { useEffect, useState } from "react";

// Says why nothing has happened yet. Render it only while waiting for the
// server; the words appear after a few seconds.
export default function SlowNotice({ after = 4000, className = "" }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), after);
    return () => clearTimeout(timer);
  }, [after]);
  return (
    <p role="status" className={`text-sm text-text-2 ${className}`}>
      {slow ? "Waking up the server. This can take up to a minute." : ""}
    </p>
  );
}
