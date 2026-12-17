const DAY = 24 * 60 * 60 * 1000;

// Where a trip stands: "someday" (no dates), "ahead" (planned or under way) or
// "past". Start dates are stored as midnight UTC of the local day, so a trip
// counts as past once its last day is over everywhere on Earth.
const tripPhase = (trip, now = Date.now()) => {
  if (!trip.startDate) return "someday";
  const over = new Date(trip.startDate).getTime() + (trip.duration || 1) * DAY + DAY / 2;
  return now > over ? "past" : "ahead";
};

module.exports = { tripPhase };
