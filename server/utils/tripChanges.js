// Words for what an edit did to a trip ("Added Belém Tower to day 2"), for
// the "What changed" list and the bell. Compares stop titles day by day.

const MAX = 8;

const titlesOf = (day) => (day?.activities || []).map((a) => String(a?.title || "").trim()).filter(Boolean);
const dayText = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const nice = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// before: the trip as it was; after: { title?, startDate? (Date|null), generatedItinerary? }
function describeChanges(before, after) {
  const lines = [];
  if (after.title !== undefined && after.title !== null && after.title !== before.title) {
    lines.push(`Renamed the trip to "${after.title}"`);
  }
  if (after.startDate !== undefined && dayText(after.startDate) !== dayText(before.startDate)) {
    lines.push(after.startDate ? `Set the first day to ${nice(dayText(after.startDate))}` : "Took the dates off");
  }
  if (after.generatedItinerary !== undefined) {
    const was = before.generatedItinerary?.days || [];
    const now = after.generatedItinerary?.days || [];
    if (now.length !== was.length) lines.push(`Made it ${now.length} ${now.length === 1 ? "day" : "days"}`);
    const added = [];
    const removed = [];
    const n = Math.max(was.length, now.length);
    for (let i = 0; i < n; i++) {
      const a = titlesOf(was[i]);
      const b = titlesOf(now[i]);
      b.filter((t) => !a.includes(t)).forEach((t) => added.push({ t, day: i + 1 }));
      a.filter((t) => !b.includes(t)).forEach((t) => removed.push({ t, day: i + 1 }));
      if (!lines.length && a.length === b.length && a.every((t) => b.includes(t)) && a.join("|") !== b.join("|")) {
        lines.push(`Reordered day ${i + 1}`);
      }
    }
    for (const r of [...removed]) {
      const to = added.find((x) => x.t === r.t);
      if (to) {
        lines.push(`Moved "${r.t}" from day ${r.day} to day ${to.day}`);
        added.splice(added.indexOf(to), 1);
        removed.splice(removed.indexOf(r), 1);
      }
    }
    added.forEach((x) => lines.push(`Added "${x.t}" to day ${x.day}`));
    removed.forEach((x) => lines.push(`Took "${x.t}" off day ${x.day}`));
    if (!lines.length && JSON.stringify(was) !== JSON.stringify(now)) lines.push("Edited the details of the plan");
  }
  if (lines.length > MAX) return [...lines.slice(0, MAX - 1), `…and ${lines.length - MAX + 1} more changes`];
  return lines;
}

module.exports = { describeChanges };
