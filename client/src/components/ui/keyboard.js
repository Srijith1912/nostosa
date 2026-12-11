// Arrow-key handling for tab lists and radio groups (roving focus).
// Returns the index to move to, or null if the key isn't handled.
export const rovingIndex = (key, index, count, orientation = "horizontal") => {
  const prev = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
  const next = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
  if (key === next) return (index + 1) % count;
  if (key === prev) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
};

// Moves selection and focus together inside a container of [role] items.
export const handleRovingKeyDown = (e, index, count, onSelect, role) => {
  const target = rovingIndex(e.key, index, count);
  if (target === null) return;
  e.preventDefault();
  onSelect(target);
  const items = e.currentTarget.parentElement?.querySelectorAll(`[role="${role}"]`);
  items?.[target]?.focus();
};
