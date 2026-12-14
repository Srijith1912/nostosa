import { useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Snowflake,
  Sun,
  Thermometer,
  Tornado,
} from 'lucide-react';
import { getWeather } from '../services/weatherService';
import { getSharedWeather } from '../services/tripService';

// Condition → icon and its label colour class
const ICON = {
  Clear: [Sun, 'text-amber-soft light:text-amber-deep'],
  Clouds: [Cloud, 'text-sky-soft light:text-sky-deep'],
  Rain: [CloudRain, 'text-sky-soft light:text-sky-deep'],
  Drizzle: [CloudDrizzle, 'text-sky-soft light:text-sky-deep'],
  Thunderstorm: [CloudLightning, 'text-violet-soft light:text-violet-deep'],
  Snow: [Snowflake, 'text-sky-soft light:text-sky-deep'],
  Mist: [CloudFog, 'text-text-muted'],
  Fog: [CloudFog, 'text-text-muted'],
  Haze: [CloudSun, 'text-amber-soft light:text-amber-deep'],
  Tornado: [Tornado, 'text-violet-soft light:text-violet-deep'],
};

// Temperature unit, remembered per browser. The server sends whole °C.
const UNIT_KEY = 'nostosa:tempUnit';
const readUnit = () => {
  try {
    return localStorage.getItem(UNIT_KEY) === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
};
const inUnit = (c, unit) => (unit === 'F' ? Math.round((c * 9) / 5 + 32) : c);

function UnitSwitch({ unit, onChange }) {
  return (
    <div role="group" aria-label="Temperature unit" className="flex shrink-0 -my-2 -mr-2">
      {['C', 'F'].map((u) => {
        const on = unit === u;
        return (
          <button
            key={u}
            type="button"
            aria-pressed={on}
            aria-label={u === 'C' ? 'Celsius' : 'Fahrenheit'}
            onClick={() => onChange(u)}
            className="group h-11 w-10 grid place-items-center rounded-full"
          >
            <span
              className={`h-7 w-8 grid place-items-center rounded-full text-[13px] font-semibold transition-colors ${
                on ? 'bg-text text-bg' : 'text-text-muted group-hover:text-text'
              }`}
            >
              °{u}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const DAY_MS = 864e5;
// "2026-12-25" ↔ a local date, so the day doesn't shift with the time zone
const localDate = (iso) => new Date(`${iso}T00:00:00`);
const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (iso, n) => {
  const d = localDate(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
const fmt = (iso, opts) => localDate(iso).toLocaleDateString(undefined, opts);
const shortDate = (iso) => fmt(iso, { day: 'numeric', month: 'short' });
const range = (a, b) => (a === b ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`);

// What the card covers, in words, plus an optional note under it.
function describe(data, today) {
  const { mode, from, to, trip, forecastEnd } = data;
  if (mode === 'trip') {
    let note = null;
    if (trip?.status === 'partial' && to < trip.end) {
      note = `Days after ${shortDate(to)} are too far ahead to forecast yet.`;
    } else if (localDate(from) - localDate(today) > 7 * DAY_MS) {
      note = 'Forecasts more than a week ahead can still change.';
    }
    return { line: `Your trip days · ${range(from, to)}`, note };
  }
  const line = `Next ${data.forecast.length} days from today · ${range(from, to)}`;
  if (trip?.status === 'beyond') {
    // The forecast reaches (forecastEnd - from) days ahead, so the trip's own
    // days come into range that many days before it starts.
    const reach = Math.round((localDate(forecastEnd) - localDate(from)) / DAY_MS);
    return {
      line,
      note: `Your trip starts ${shortDate(trip.start)}. Its own forecast shows here from ${shortDate(addDays(trip.start, -reach))}.`,
    };
  }
  if (trip?.status === 'past') return { line, note: 'Your trip dates have passed, so this is the coming week.' };
  return { line, note: null };
}

// Forecast card. With a trip start date it shows the trip's own days when they're
// within the forecast range (about 16 days); otherwise the next 5 days. Hides
// itself when there's no forecast, so pages can drop it in unconditionally.
// shareId: on a shared trip's public page, load through the share route.
export default function WeatherStrip({ city, startDate, days, shareId }) {
  const start = startDate ? String(startDate).slice(0, 10) : '';
  const key = `${city}|${start}|${start ? days : ''}`;
  // Keyed by request: while the stored key differs, we're loading
  const [result, setResult] = useState({ key: null, data: null });
  const [unit, setUnit] = useState(readUnit);
  const changeUnit = (u) => {
    setUnit(u);
    try {
      localStorage.setItem(UNIT_KEY, u);
    } catch {
      // storage blocked: the choice just won't stick
    }
  };
  const loading = Boolean(city) && result.key !== key;

  useEffect(() => {
    if (!city) return undefined;
    let active = true;
    (shareId ? getSharedWeather(shareId) : getWeather(city, { start, days }))
      .then((data) => active && setResult({ key, data }))
      .catch(() => active && setResult({ key, data: null }));
    return () => {
      active = false;
    };
  }, [city, start, days, key, shareId]);

  if (loading) {
    return (
      <section className="rounded-card bg-surface border border-line-soft p-5" aria-busy="true">
        <div className="h-5 w-24 bg-raised rounded animate-pulse mb-4" />
        <div className="grid grid-cols-5 gap-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-[108px] bg-raised rounded-xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  const data = result.data;
  if (!city || !data || data.available === false || !data.forecast?.length) return null;

  const today = toISO(new Date());
  const { line, note } = describe(data, today);

  return (
    <section className="rounded-card bg-surface border border-line-soft p-5">
      <div className="flex items-center gap-3">
        <h3 className="font-display text-lg font-semibold text-text">Weather</h3>
        <span className="flex-1 min-w-0 text-[13px] text-text-muted truncate" title={data.city}>
          {data.city}
        </span>
        <UnitSwitch unit={unit} onChange={changeUnit} />
      </div>
      <p className="mt-1 mb-4 text-[13px] text-text-2">{line}</p>
      <ul className="grid grid-cols-5 gap-2">
        {data.forecast.map((d) => {
          const [Icon, tone] = ICON[d.main] || [Thermometer, 'text-text-muted'];
          const hi = inUnit(d.tempMax, unit);
          const lo = inUnit(d.tempMin, unit);
          const label = `${fmt(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.description || 'forecast'}, high ${hi}°${unit}, low ${lo}°${unit}`;
          return (
            <li
              key={d.date}
              title={label}
              aria-label={label}
              className="rounded-xl bg-raised/60 px-1 py-2.5 text-center flex flex-col items-center gap-1"
            >
              <span aria-hidden="true" className="text-[13px] font-semibold text-text-2 leading-none">
                {d.date === today ? 'Today' : fmt(d.date, { weekday: 'short' })}
              </span>
              <span aria-hidden="true" className="text-[13px] text-text-muted leading-none whitespace-nowrap">
                {shortDate(d.date)}
              </span>
              <Icon size={22} aria-hidden="true" className={`my-1 ${tone}`} />
              <span aria-hidden="true" className="text-sm font-bold text-text leading-none">{hi}°</span>
              <span aria-hidden="true" className="text-[13px] text-text-muted leading-none">{lo}°</span>
            </li>
          );
        })}
      </ul>
      {note && <p className="mt-3 text-[13px] text-text-muted">{note}</p>}
    </section>
  );
}
