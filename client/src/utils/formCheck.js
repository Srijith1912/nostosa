// Forms that mark what's missing or wrong when they're sent: each box with a
// problem gets its Field's error line and aria-invalid (a coral outline, see
// components/ui/controlStyles.js), and the first one gets the focus.
// problems: { [boxId]: "the words" | "" } in the order the boxes are on screen
export function focusFirst(problems) {
  const id = Object.keys(problems).find((k) => problems[k]);
  if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
  return Boolean(id);
}
