import { ArrowDown, ArrowUp, MapPin, Plus, Trash2, X } from "lucide-react";
import { Button, Chip, colorForDay } from "./ui";

// Manual itinerary editor. Owns nothing: it renders `itinerary` and calls
// onChange(next) with an updated copy for every edit. Days are renumbered so
// adding, removing and reordering always keep them 1..N.

const clone = (o) => JSON.parse(JSON.stringify(o));

const TIME_SUGGESTIONS = ["Morning", "Afternoon", "Evening", "Night"];

const CONTROL =
  "w-full rounded-field bg-bg border border-line text-text placeholder:text-text-muted transition " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const SECTION = "rounded-card bg-surface border border-line-soft p-4 sm:p-5";

function IconButton({ icon, label, onClick, disabled }) {
  return (
    <Button
      variant="ghost"
      iconOnly
      icon={icon}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="disabled:opacity-30 disabled:pointer-events-none"
    />
  );
}

export default function ItineraryEditor({ itinerary, onChange }) {
  const days = itinerary?.days || [];
  const tips = itinerary?.tips || [];

  const commit = (mutator) => {
    const next = clone(itinerary);
    if (!next.days) next.days = [];
    mutator(next);
    next.days.forEach((d, i) => {
      d.day = i + 1;
    });
    onChange(next);
  };

  const setSummary = (v) => commit((n) => { n.summary = v; });

  const setDayTheme = (di, v) => commit((n) => { n.days[di].theme = v; });
  const addDay = () =>
    commit((n) => {
      n.days.push({ day: n.days.length + 1, theme: "New day", activities: [] });
    });
  const removeDay = (di) => commit((n) => { n.days.splice(di, 1); });
  const moveDay = (di, dir) =>
    commit((n) => {
      const j = di + dir;
      if (j < 0 || j >= n.days.length) return;
      [n.days[di], n.days[j]] = [n.days[j], n.days[di]];
    });

  const setActivity = (di, ai, field, v) => commit((n) => { n.days[di].activities[ai][field] = v; });
  const addActivity = (di) =>
    commit((n) => {
      if (!n.days[di].activities) n.days[di].activities = [];
      n.days[di].activities.push({ time: "Morning", title: "", description: "", place: "", imageQuery: "" });
    });
  const removeActivity = (di, ai) => commit((n) => { n.days[di].activities.splice(ai, 1); });
  const moveActivity = (di, ai, dir) =>
    commit((n) => {
      const acts = n.days[di].activities;
      const j = ai + dir;
      if (j < 0 || j >= acts.length) return;
      [acts[ai], acts[j]] = [acts[j], acts[ai]];
    });

  const setTip = (i, v) => commit((n) => { n.tips[i] = v; });
  const addTip = () => commit((n) => { n.tips = [...(n.tips || []), ""]; });
  const removeTip = (i) => commit((n) => { n.tips.splice(i, 1); });

  return (
    <div className="space-y-4">
      <section className={SECTION}>
        <label htmlFor="edit-summary" className="block mb-1.5 text-[13px] font-semibold text-text-2">
          Trip summary
        </label>
        <textarea
          id="edit-summary"
          value={itinerary.summary || ""}
          onChange={(e) => setSummary(e.target.value)}
          rows={3}
          placeholder="A short overview of the trip…"
          className={`${CONTROL} px-4 py-3 text-[15px] leading-relaxed resize-y`}
        />
      </section>

      {days.map((day, di) => {
        const dayName = `Day ${day.day}`;
        const activities = day.activities || [];
        return (
          <section key={di} aria-label={dayName} className={SECTION}>
            <div className="flex items-center gap-1">
              <Chip variant="label" color={colorForDay(di)} className="shrink-0">
                {dayName}
              </Chip>
              <span className="flex-1" />
              <IconButton icon={ArrowUp} label={`Move ${dayName} up`} onClick={() => moveDay(di, -1)} disabled={di === 0} />
              <IconButton
                icon={ArrowDown}
                label={`Move ${dayName} down`}
                onClick={() => moveDay(di, 1)}
                disabled={di === days.length - 1}
              />
              <IconButton icon={Trash2} label={`Delete ${dayName}`} onClick={() => removeDay(di)} />
            </div>
            <input
              value={day.theme || ""}
              onChange={(e) => setDayTheme(di, e.target.value)}
              aria-label={`${dayName} theme`}
              placeholder="Day theme (e.g. Old town and harbour)"
              className={`${CONTROL} mt-3 h-12 px-4 font-display text-lg font-semibold`}
            />

            <ol className="mt-4 space-y-3">
              {activities.map((act, ai) => {
                const stop = `${dayName}, stop ${ai + 1}`;
                return (
                  <li key={ai} className="rounded-field bg-raised/50 border border-line-soft p-3">
                    <div className="flex items-center gap-1">
                      <span className="flex-1 text-[13px] font-semibold text-text-muted">Stop {ai + 1}</span>
                      <IconButton icon={ArrowUp} label={`Move ${stop} up`} onClick={() => moveActivity(di, ai, -1)} disabled={ai === 0} />
                      <IconButton
                        icon={ArrowDown}
                        label={`Move ${stop} down`}
                        onClick={() => moveActivity(di, ai, 1)}
                        disabled={ai === activities.length - 1}
                      />
                      <IconButton icon={X} label={`Remove ${stop}`} onClick={() => removeActivity(di, ai)} />
                    </div>
                    <div className="mt-2 grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
                      <input
                        value={act.time || ""}
                        onChange={(e) => setActivity(di, ai, "time", e.target.value)}
                        list="time-suggestions"
                        aria-label={`${stop} time`}
                        placeholder="Time"
                        className={`${CONTROL} h-11 px-3 text-sm font-semibold`}
                      />
                      <input
                        value={act.title || ""}
                        onChange={(e) => setActivity(di, ai, "title", e.target.value)}
                        aria-label={`${stop} title`}
                        placeholder="Activity title"
                        className={`${CONTROL} h-11 px-3 text-sm font-semibold`}
                      />
                    </div>
                    <textarea
                      value={act.description || ""}
                      onChange={(e) => setActivity(di, ai, "description", e.target.value)}
                      rows={2}
                      aria-label={`${stop} description`}
                      placeholder="What to do and why it's worth it…"
                      className={`${CONTROL} mt-2 px-3 py-2.5 text-sm resize-y`}
                    />
                    <div className="relative mt-2">
                      <MapPin
                        size={16}
                        aria-hidden="true"
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-coral pointer-events-none"
                      />
                      <input
                        value={act.place || ""}
                        onChange={(e) => setActivity(di, ai, "place", e.target.value)}
                        aria-label={`${stop} place on the map`}
                        placeholder="Place to pin, e.g. Louvre Museum (blank if none)"
                        className={`${CONTROL} h-11 pl-9 pr-3 text-sm`}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>

            <button
              type="button"
              onClick={() => addActivity(di)}
              className="mt-3 w-full h-11 inline-flex items-center justify-center gap-2 rounded-field border border-dashed border-line text-sm font-semibold text-text-2 hover:text-text hover:bg-raised transition"
            >
              <Plus size={16} aria-hidden="true" />
              Add a stop to {dayName}
            </button>
          </section>
        );
      })}

      <datalist id="time-suggestions">
        {TIME_SUGGESTIONS.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <Button variant="secondary" icon={Plus} onClick={addDay} className="w-full">
        Add a day
      </Button>

      <section aria-labelledby="edit-tips" className={SECTION}>
        <h3 id="edit-tips" className="mb-3 text-[13px] font-semibold text-text-2">
          Travel tips
        </h3>
        <ul className="space-y-2">
          {tips.map((tip, i) => (
            <li key={i} className="flex items-center gap-1">
              <input
                value={tip}
                onChange={(e) => setTip(i, e.target.value)}
                aria-label={`Tip ${i + 1}`}
                placeholder="A useful tip…"
                className={`${CONTROL} h-11 px-3 text-sm`}
              />
              <IconButton icon={X} label={`Remove tip ${i + 1}`} onClick={() => removeTip(i)} />
            </li>
          ))}
        </ul>
        <Button variant="ghost" icon={Plus} onClick={addTip} className="mt-2 -ml-2">
          Add a tip
        </Button>
      </section>
    </div>
  );
}
