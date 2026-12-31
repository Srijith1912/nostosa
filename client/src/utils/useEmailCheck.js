import { useState } from "react";

// An email box that checks itself from the first letter typed: while you're
// still in it, a soft hint until it looks like an email, then "Looks good";
// once you've left it, a wrong one is an error (and stays one, updating live,
// until it's fixed). Spread `box` on the Input, the rest on its Field.
export const looksLikeEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export default function useEmailCheck(value, { current = "" } = {}) {
  const [left, setLeft] = useState(false);
  const v = value.trim();
  const shaped = looksLikeEmail(v);
  const same = Boolean(current) && v.toLowerCase() === current.toLowerCase();
  let error = "";
  let hint = "";
  let ok = "";
  if (v && !shaped) {
    if (left) error = "That doesn't look like an email.";
    else hint = "Keep going: an email looks like name@example.com.";
  } else if (v && same) {
    hint = "That's your email now.";
  } else if (v) ok = "Looks good";
  return { box: { onBlur: () => v && setLeft(true) }, error, hint, ok, valid: shaped && !same };
}
