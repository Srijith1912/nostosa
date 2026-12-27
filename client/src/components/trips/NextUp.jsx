import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CloudSun, Map as MapIcon, MapPin, Pencil } from "lucide-react";
import SmartImage from "../SmartImage";
import { Button, Chip, labelClasses } from "../ui";
import { getWeather } from "../../services/weatherService";
import { budgetLabel, formatTripDates, travellersLabel } from "../../utils/tripOptions";
import { PackingBar } from "./TripParts";
import {
  countdown, dayOfTrip, daysTo, forecastFrom, phaseOf, placeName, placesIn, shortDate, toISO, today, todayPlan, whoColor,
} from "./tripData";

const readUnit = () => {
  try {
    return localStorage.getItem("nostosa:tempUnit") === "F" ? "F" : "C";
  } catch {
    return "C";
  }
};
const inUnit = (c, unit) => Math.round(unit === "F" ? (c * 9) / 5 + 32 : c);

// The forecast for the first day of the trip, or for today while it's under
// way: "14° / 8°, light rain". Null until it's close enough to forecast.
function useForecast(trip) {
  const [found, setFound] = useState({ id: null, text: null });
  const near = forecastFrom(trip) <= today();
  const now = phaseOf(trip) === "now";
  useEffect(() => {
    if (!near) return undefined;
    let active = true;
    const start = String(trip.startDate).slice(0, 10);
    getWeather(trip.destination, { start, days: trip.duration })
      .then((w) => {
        const want = now ? toISO(today()) : start;
        const day = w.forecast?.find((d) => d.date === want) || w.forecast?.[0];
        if (!active || !day) return;
        const unit = readUnit();
        setFound({ id: trip._id, text: `${inUnit(day.tempMax, unit)}° / ${inUnit(day.tempMin, unit)}°`, sky: day.description });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [near, now, trip._id, trip.destination, trip.startDate, trip.duration]);
  return found.id === trip._id ? found : null;
}

function Stat({ icon, color, value, label }) {
  const Icon = icon;
  return (
    <div className="min-w-0 rounded-2xl bg-raised/70 px-4 py-3">
      <Icon size={18} aria-hidden="true" className={labelClasses(color).text} />
      <p className="mt-1.5 truncate font-display text-xl font-semibold leading-none">{value}</p>
      <p className="mt-1 truncate text-[13px] text-text-2">{label}</p>
    </div>
  );
}

// The feature card at the top of My trips: the trip under way, else the next
// one. Before it, a countdown, packing and the forecast; during it, today's plan.
export default function NextUp({ trip, then, packing, onAction }) {
  const now = phaseOf(trip) === "now";
  const forecast = useForecast(trip);
  const plan = now ? todayPlan(trip).slice(0, 4) : [];
  const from = forecastFrom(trip);
  const color = whoColor(trip.travellers);

  return (
    // The whole card opens the trip (the title's link stretches over it);
    // the buttons sit above it
    <section aria-label={now ? "Happening now" : "Next up"} className="group/next relative overflow-hidden rounded-[28px] border border-line bg-surface md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="relative block aspect-[16/10] overflow-hidden bg-raised md:aspect-auto md:min-h-[360px]">
        <SmartImage query={trip.destination} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover/next:scale-[1.03]" />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0D1020]/80 via-[#0D1020]/20 to-transparent" />
        <span className="absolute bottom-4 left-5 right-5 text-[#FFFFFF] sm:bottom-6 sm:left-7">
          <span className="block text-sm font-semibold opacity-90">{now ? `You're in ${placeName(trip.destination)}` : `Counting down to ${placeName(trip.destination)}`}</span>
          <span className="block font-display text-[64px] font-bold leading-none tracking-[-0.02em] sm:text-[88px]">
            {now ? `Day ${dayOfTrip(trip)}` : daysTo(trip)}
            <span className="ml-3 text-2xl font-semibold tracking-normal sm:text-3xl">{now ? `of ${trip.duration}` : daysTo(trip) === 1 ? "day" : "days"}</span>
          </span>
        </span>
      </div>

      <div className="p-5 sm:p-7">
        <p className={`text-[13px] font-semibold ${labelClasses("amber").text}`}>{now ? "Happening now" : `Next up · ${countdown(trip).toLowerCase()}`}</p>
        <h2 className="mt-1 font-display text-[28px] font-semibold leading-tight">
          <Link to={`/trips/${trip._id}`} className="after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[28px] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent">{trip.title}</Link>
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip color="amber">{formatTripDates(trip.startDate, trip.duration)}</Chip>
          <Chip color="teal">{budgetLabel(trip.budget)}</Chip>
          {color && <Chip color={color}>{travellersLabel(trip.travellers)}</Chip>}
        </div>

        {now ? (
          <div className="mt-7">
            <p className="text-[13px] font-semibold text-text-2">
              Today{forecast && <span className="font-normal"> · {forecast.text}{forecast.sky ? `, ${forecast.sky.toLowerCase()}` : ""}</span>}
            </p>
            {plan.length ? (
              // The time column fits its longest word ("Afternoon", "9:00 AM")
              <ol className="mt-4 grid grid-cols-[fit-content(110px)_minmax(0,1fr)] gap-x-5 gap-y-4">
                {plan.map((a, i) => (
                  <li key={`${a.time}-${i}`} className="contents text-[15px] leading-snug">
                    <span className="font-semibold text-text-muted">{a.time}</span>
                    <span className="min-w-0">{a.title}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-text-2">Nothing planned for today. A free day.</p>
            )}
          </div>
        ) : (
          <>
            {packing.total > 0 && <PackingBar packing={packing} className="mt-5" />}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <Stat icon={MapIcon} color="sky" value={trip.duration} label="days planned" />
              <Stat icon={MapPin} color="coral" value={placesIn(trip)} label="places to see" />
              <Stat icon={CloudSun} color="violet" value={forecast ? forecast.text : shortDate(from)} label={forecast ? "first day" : "forecast from"} />
            </div>
          </>
        )}

        <div className="relative z-[2] mt-7 flex flex-wrap gap-2">
          <Button as={Link} to={`/trips/${trip._id}`} iconRight={ArrowRight}>{now ? "Open today" : "Open trip"}</Button>
          {trip.mine !== false && <Button variant="secondary" icon={Pencil} onClick={() => onAction("edit", trip)}>Edit itinerary</Button>}
          {!now && packing.total > 0 && <Button variant="ghost" onClick={() => onAction("pack", trip)}>Pack</Button>}
        </div>
        {then && (
          <Link to={`/trips/${then._id}`} className="relative z-[2] mt-6 flex min-h-[44px] items-center gap-2 border-t border-line pt-4 text-sm text-text-2 hover:text-text">
            <span>Then <span className="font-semibold text-text">{then.title}</span>, {countdown(then).toLowerCase()}</span>
            <ArrowRight size={14} aria-hidden="true" className="shrink-0" />
          </Link>
        )}
      </div>
    </section>
  );
}
