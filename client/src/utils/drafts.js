// Chat drafts: what's typed in a group's message box and not sent, kept in
// this browser per group (nostosa:draft:<groupId>) so leaving the chat doesn't
// lose it. Sending clears it; logging out wipes them all (forgetDrafts).

const PREFIX = "nostosa:draft:";

export function readDraft(groupId) {
  try {
    return (groupId && localStorage.getItem(PREFIX + groupId)) || "";
  } catch {
    return "";
  }
}

export function saveDraft(groupId, text) {
  if (!groupId) return;
  try {
    if (text && text.trim()) localStorage.setItem(PREFIX + groupId, text.slice(0, 2000));
    else localStorage.removeItem(PREFIX + groupId);
  } catch {
    /* storage full or off: the draft just isn't kept */
  }
}

export function forgetDrafts() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage off */
  }
}
