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

// OpenWeather's "main" condition → icon and its label colour class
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
  Smoke: [CloudFog, 'text-text-muted'],
  Dust: [CloudFog, 'text-text-muted'],
  Sand: [CloudFog, 'text-text-muted'],
  Tornado: [Tornado, 'text-violet-soft light:text-violet-deep'],
};

const weekday = (dateStr) =>
  new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' });

// 5-day forecast card. Hides itself when the weather API isn't configured or
// returns nothing, so pages can drop it in unconditionally.
export default function WeatherStrip({ city }) {
  // Keyed by city: while the stored city differs from the prop, we're loading
  const [result, setResult] = useState({ city: null, data: null });
  const loading = Boolean(city) && result.city !== city;

  useEffect(() => {
    if (!city) return undefined;
    let active = true;
    getWeather(city)
      .then((data) => active && setResult({ city, data }))
      .catch(() => active && setResult({ city, data: null }));
    return () => {
      active = false;
    };
  }, [city]);

  if (loading) {
    return (
      <section className="rounded-card bg-surface border border-line-soft p-5" aria-busy="true">
        <div className="h-5 w-24 bg-raised rounded animate-pulse mb-4" />
        <div className="grid grid-cols-5 gap-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-[92px] bg-raised rounded-xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  const data = result.data;
  if (!city || !data || data.available === false || !data.forecast?.length) return null;

  return (
    <section className="rounded-card bg-surface border border-line-soft p-5">
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h3 className="font-display text-lg font-semibold text-text">Weather</h3>
        <span className="text-[13px] text-text-muted truncate">Next 5 days · {data.city}</span>
      </div>
      <ul className="grid grid-cols-5 gap-2">
        {data.forecast.slice(0, 5).map((d) => {
          const [Icon, tone] = ICON[d.main] || [Thermometer, 'text-text-muted'];
          return (
            <li
              key={d.date}
              title={`${new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}: ${d.description}`}
              className="rounded-xl bg-raised/60 px-1 py-2.5 text-center flex flex-col items-center gap-1"
            >
              <span className="text-[13px] font-semibold text-text-2 leading-none">{weekday(d.date)}</span>
              <Icon size={22} aria-label={d.description} className={`my-1 ${tone}`} />
              <span className="text-sm font-bold text-text leading-none">{d.tempMax}°</span>
              <span className="text-[13px] text-text-muted leading-none">{d.tempMin}°</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
