// Helpers for place info on a trip's stops (the server side is
// server/controllers/placeController.js). No components here.

import { localDay, toISO } from "../components/trips/tripData";

// The place an activity names, the same way the map and the server read it:
// `place` when the AI gave one ("" means it isn't a real spot), else the
// name or title of older trips.
export function placeLabel(activity) {
  if (typeof activity?.place === "string") return activity.place.trim() || null;
  return activity?.name || activity?.title || null;
}

// The ISO day of a trip's day (dayIndex from 0), or null for an undated trip.
export const stopDay = (startDate, dayIndex) => (startDate ? toISO(localDay(startDate, dayIndex)) : null);

// "Mon, Mar 8"
export const dayLabel = (iso) =>
  localDay(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

// "Monday"
export const weekday = (iso) => localDay(iso).toLocaleDateString("en", { weekday: "long" });

// What the hours say on that day: { open: true|false|null, text, note? } or null
export const hoursOn = (info, iso) => (iso && info?.hours?.days?.[iso]) || null;

// The hours as the line under a stop says them: "9:00 AM – 6:00 PM",
// "Open any time", "Sunrise to sunset".
export function shortHours(text = "") {
  if (/^Open 24 hours$/i.test(text)) return "Open any time";
  if (/^Open sunrise to sunset$/i.test(text)) return "Sunrise to sunset";
  return text.replace(/^Open /, "");
}

// What the line under a stop says (DayCard's PlaceLine):
// { closed } when it's closed on the planned day (closedText), else
// { hours, fee, warn }: hours on that day ("Open any time" for a park or a
// square with no hours, "Hours not confirmed" for a museum we couldn't check),
// "Entry fee" or "Free entry" when OpenStreetMap says, and warn when it's
// closed on another weekday every week ("Closed Mondays"; a one-off holiday
// in that week isn't one: the planned day itself gets `closed`).
export function placeSummary(info, iso) {
  const day = hoursOn(info, iso);
  if (day?.open === false) return { closed: closedText(day, iso) };
  const week = info.hours?.week || [];
  if (!iso && week.length && week.every((d) => d.open === false)) return { closed: "Listed as closed" };

  let hours;
  if (day) hours = day.open === null ? "Hours unclear" : shortHours(day.text);
  else if (info.hours) {
    // No date: one line for the week when every open day reads the same
    const open = [...new Set(week.filter((d) => d.open).map((d) => d.text))];
    hours = open.length === 1 && !week.some((d) => d.open === null) ? shortHours(open[0]) : "Hours vary by day";
  } else hours = info.hoursExpected ? "Hours not confirmed" : "Open any time";

  const shut = week.filter((d) => d.open === false && d.why === "weekday").map((d) => d.day);
  const plural = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };
  const warn =
    shut.length === 0 ? null : shut.length === 1 ? `Closed ${plural[shut[0]] || shut[0]}` : `Closed ${shut.length > 2 ? shut.join(", ") : shut.join(" & ")}`;
  const fee = info.fee === "Free" ? "Free entry" : info.fee || null;
  return { hours, fee, warn };
}

// Stops planned on a day their place is closed, in trip order.
export function closedStops(days = [], places = {}, startDate) {
  const out = [];
  days.forEach((day, dayIndex) => {
    const iso = stopDay(startDate, dayIndex);
    (day.activities || []).forEach((activity, i) => {
      const info = places[placeLabel(activity)];
      if (hoursOn(info, iso)?.open === false) out.push({ day, dayIndex, activity, info, iso, key: `${dayIndex}-${i}` });
    });
  });
  return out;
}

// The article's opening, kept short: the first sentence, and the second if
// both fit in about three lines. "Read more" links to the rest.
export function shortAbout(text = "") {
  const sentences = text.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) || [text];
  const first = sentences[0].trim();
  const two = `${first} ${(sentences[1] || "").trim()}`.trim();
  return two.length <= 240 ? two : first;
}

// Map pins, with place info's points added: a verified place's point wins
// (Wikipedia and OpenStreetMap agree on it), then the map's own pin, then a
// partly checked place's point. pins: { [place]: { lat, lng } | null } or null
export function mergePins(pins, places) {
  const out = { ...(pins || {}) };
  for (const [label, info] of Object.entries(places || {})) {
    if (!info || !Number.isFinite(info.lat)) continue;
    if (info.status === "verified" || !out[label]) out[label] = { lat: info.lat, lng: info.lng, name: info.name };
  }
  return out;
}

// "castelodesaojorge.pt" from a website address
export const siteName = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// How a closed day reads: "Listed as closed" (shut for now, maybe for works),
// "Closed on Mondays" (every week), "Closed that day" (a holiday, say).
export function closedText(day, iso) {
  if (day?.why === "listed") return "Listed as closed";
  if (day?.why === "weekday") return `Closed on ${weekday(iso)}s`;
  return "Closed that day";
}

// The request typed into the AI chat for a stop planned on a closed day
export function moveRequest({ activity, info, dayIndex, iso }) {
  const name = info?.name || activity.title;
  const day = hoursOn(info, iso);
  const when = `Day ${dayIndex + 1} (${dayLabel(iso)})`;
  if (day?.why === "listed") {
    return `${name} on ${when} is listed as closed at the moment. Please swap it for something similar nearby that's open, and keep the rest of the plan as it is.`;
  }
  const closed = day?.why === "weekday" ? `is closed on ${weekday(iso)}s` : `is closed on ${dayLabel(iso)}`;
  return `${name} ${closed}, but it's planned for ${when}. Please move it to a day when it's open, and keep the rest of the plan as it is.`;
}
