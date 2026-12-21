import { useEffect, useMemo, useRef, useState } from "react";
import Map, { Layer, Marker, Popup, Source } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { getPins } from "../services/geoService";
import { getSharedPins } from "../services/tripService";
import { dayWalkText } from "../utils/routes";
import { mergePins } from "../utils/places";
import { Chip, LABEL_HEX, ScrollRow, colorForDay } from "./ui";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

// Each day keeps its label colour (the same as its day pill), so pins, chips
// and day cards stay visually grouped. Days are numbered from 1.
const dayColor = (day) => LABEL_HEX[colorForDay(day - 1)];

// Decide what (if anything) to pin for an activity.
// New itineraries include a `place` field: a concrete landmark name, or "" when
// the activity isn't a mappable spot (e.g. "lunch at a local café") — we skip those.
// Older itineraries have no `place` field, so we fall back to the title.
function mappableLabel(activity) {
  if (typeof activity.place === "string") {
    return activity.place.trim() ? activity.place.trim() : null; // "" => skip
  }
  return activity.name || activity.title || null; // legacy fallback
}

// Camera that shows every point: one pin gets street-level zoom, several get
// fitted bounds, none falls back to the destination itself.
function cameraFor(points, center) {
  if (points.length === 0) {
    return center
      ? { longitude: center.lng, latitude: center.lat, zoom: 11 }
      : { longitude: 0, latitude: 20, zoom: 1.5 };
  }
  if (points.length === 1) {
    return { longitude: points[0].lng, latitude: points[0].lat, zoom: 13 };
  }
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  return {
    bounds: [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    fitBoundsOptions: { padding: 60, maxZoom: 14 },
  };
}

// shareId: on a shared trip's public page, pins come from the share route
// (the server reads the places from the trip; visitors aren't signed in).
// focus: { label, lat, lng, n } shows one place (a place card's "Show on the
// map"): its pin is selected and the map flies there. A new n asks again.
// onPins(pins): hands the found pins to the page (for walking routes).
// routes: from useDayRoutes. With a day picked, its pins are numbered in
// visiting order and its walking route is drawn (dashed when it's a guess).
// places: place info ({ [place]: info }); its checked points fill in and
// correct the pins (see mergePins).
export default function MapView({ destination, itinerary, height = 450, shareId, focus, onPins, routes, places }) {
  const mapRef = useRef(null);
  const [fetched, setFetched] = useState({ key: null }); // { key, data } or { key, error }
  const [activeDay, setActiveDay] = useState(null); // null = all days
  const [selectedKey, setSelectedKey] = useState(null);
  const [refused, setRefused] = useState(false); // Mapbox turned the token away

  // Every activity that names a mappable place.
  const visits = useMemo(() => {
    const out = [];
    (itinerary || []).forEach((day, dayIndex) => {
      (day.activities || []).forEach((activity) => {
        const label = mappableLabel(activity);
        if (label) {
          out.push({ label, day: dayIndex + 1, time: activity.time || "", title: activity.title || "" });
        }
      });
    });
    return out;
  }, [itinerary]);

  // A string key, so the lookup only re-runs when the actual places change.
  const labelsKey = useMemo(() => [...new Set(visits.map((v) => v.label))].join("\n"), [visits]);
  const requestKey = `${destination}\n${labelsKey}`;
  const loading = fetched.key !== requestKey;
  const onPinsRef = useRef(onPins);
  useEffect(() => {
    onPinsRef.current = onPins;
  });

  // Coordinates come from the server, which checks Wikipedia + OpenStreetMap
  // and caches every place — see server/controllers/geoController.js.
  useEffect(() => {
    if (!destination) return;
    let cancelled = false;
    const places = labelsKey ? labelsKey.split("\n") : [];
    (shareId ? getSharedPins(shareId) : getPins(destination, places))
      .then((data) => {
        if (cancelled) return;
        setFetched({ key: requestKey, data });
        onPinsRef.current?.(data.pins || {});
      })
      .catch(() => !cancelled && setFetched({ key: requestKey, error: true }));
    return () => {
      cancelled = true;
    };
  }, [destination, labelsKey, requestKey, shareId]);

  // One marker per spot; a place visited on two days gets one pin listing both.
  const allPins = useMemo(() => mergePins(fetched.data?.pins, places), [fetched.data, places]);
  const markers = useMemo(() => {
    const pins = allPins;
    const byPoint = new globalThis.Map();
    for (const v of visits) {
      const pin = pins[v.label];
      if (!pin) continue;
      const key = `${pin.lat.toFixed(4)},${pin.lng.toFixed(4)}`;
      if (!byPoint.has(key)) byPoint.set(key, { key, lat: pin.lat, lng: pin.lng, label: v.label, visits: [] });
      byPoint.get(key).visits.push(v);
    }
    return [...byPoint.values()];
  }, [allPins, visits]);

  const pinnedDays = [...new Set(markers.flatMap((m) => m.visits.map((v) => v.day)))].sort((a, b) => a - b);
  // Every day gets a chip, so none silently disappears; a day with no pins has
  // a disabled chip and is named in the caption.
  const allDays = (itinerary || []).map((_, i) => i + 1);
  const unpinnedDays = allDays.filter((d) => !pinnedDays.includes(d));
  const dayFilter = pinnedDays.includes(activeDay) ? activeDay : null;
  const markersFor = (day) => (day ? markers.filter((m) => m.visits.some((v) => v.day === day)) : markers);
  const shown = markersFor(dayFilter);
  const selected = shown.find((m) => m.key === selectedKey) || null;
  // The picked day's route, and each of its pins' place in the visiting order
  const route = dayFilter ? routes?.[dayFilter - 1] : null;
  const order = (label) => (route ? route.stops.findIndex((s) => s.label === label) + 1 : 0);

  const placeCount = labelsKey ? labelsKey.split("\n").length : 0;
  const pinnedCount = labelsKey ? labelsKey.split("\n").filter((l) => allPins[l]).length : 0;

  // Named places with no pin, each once, with the days that visit it
  const missing = [];
  for (const v of visits) {
    if (allPins[v.label]) continue;
    const seen = missing.find((m) => m.label === v.label);
    if (seen) {
      if (!seen.days.includes(v.day)) seen.days.push(v.day);
    } else missing.push({ label: v.label, days: [v.day] });
  }

  // "Show on the map": select the place's pin while rendering (no effect
  // needed for state), then fly there once the map exists.
  const [seenFocus, setSeenFocus] = useState(null);
  if (focus && focus.n !== seenFocus && !loading) {
    setSeenFocus(focus.n);
    const pin = markers.find((m) => m.label === focus.label);
    setActiveDay(null);
    setSelectedKey(pin ? pin.key : null);
  }
  const flown = useRef(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!focus || loading || !map || flown.current === focus.n) return;
    flown.current = focus.n;
    const pin = markers.find((m) => m.label === focus.label) || (Number.isFinite(focus.lat) ? focus : null);
    if (pin) map.flyTo({ center: [pin.lng, pin.lat], zoom: 15, duration: 900 });
  }, [focus, loading, markers]);

  const focusDay = (day) => {
    setActiveDay(day);
    setSelectedKey(null);
    const map = mapRef.current;
    if (!map) return;
    const camera = cameraFor(markersFor(day), fetched.data?.center);
    if (camera.bounds) map.fitBounds(camera.bounds, { ...camera.fitBoundsOptions, duration: 800 });
    else map.flyTo({ center: [camera.longitude, camera.latitude], zoom: camera.zoom, duration: 800 });
  };

  return (
    <div>
      {!loading && !fetched.error && allDays.length > 1 && pinnedDays.length > 0 && (
        <ScrollRow label="Show pins for" className="p-3 border-b border-line-soft">
          <Chip variant="filter" selected={dayFilter === null} onClick={() => focusDay(null)} className="shrink-0 whitespace-nowrap">
            All days
          </Chip>
          {allDays.map((d) => {
            const hasPins = pinnedDays.includes(d);
            return (
              <Chip
                key={d}
                variant="filter"
                color={colorForDay(d - 1)}
                selected={dayFilter === d}
                onClick={() => focusDay(d)}
                disabled={!hasPins}
                title={hasPins ? undefined : `No places could be pinned for Day ${d}`}
                className={`shrink-0 whitespace-nowrap ${hasPins ? "" : "opacity-50 cursor-not-allowed"}`}
              >
                Day {d}
              </Chip>
            );
          })}
        </ScrollRow>
      )}

      <div className="relative w-full" style={{ height }}>
        {!MAPBOX_TOKEN ? (
          // Without a token Mapbox draws an empty, draggable canvas; say why instead.
          <div className="w-full h-full flex items-center justify-center bg-raised text-text-muted text-sm px-6 text-center">
            {import.meta.env.DEV
              ? "The map needs a Mapbox token: add VITE_MAPBOX_TOKEN to client/.env and restart the dev server."
              : "The map isn't available right now."}
          </div>
        ) : loading ? (
          <div className="w-full h-full flex items-center justify-center bg-raised text-text-muted text-sm animate-pulse">
            Finding your places on the map…
          </div>
        ) : fetched.error ? (
          <div className="w-full h-full flex items-center justify-center bg-raised text-text-muted text-sm px-6 text-center">
            Couldn't load the map pins right now. Try reloading the page.
          </div>
        ) : (
          <Map
            ref={mapRef}
            initialViewState={cameraFor(markers, fetched.data?.center)}
            mapStyle="mapbox://styles/mapbox/streets-v12"
            mapboxAccessToken={MAPBOX_TOKEN}
            style={{ width: "100%", height: "100%" }}
            onError={(e) => [401, 403].includes(e.error?.status) && setRefused(true)}
          >
            {route?.line?.length > 1 && (
              <Source id="day-route" type="geojson" data={{ type: "Feature", geometry: { type: "LineString", coordinates: route.line } }}>
                <Layer
                  id="day-route-line"
                  type="line"
                  layout={{ "line-join": "round", "line-cap": "round" }}
                  paint={{
                    "line-color": dayColor(dayFilter),
                    "line-width": 4,
                    "line-opacity": 0.9,
                    ...(route.estimated ? { "line-dasharray": [1.5, 1.5] } : {}),
                  }}
                />
              </Source>
            )}
            {shown.map((marker) => (
              <Marker
                key={marker.key}
                longitude={marker.lng}
                latitude={marker.lat}
                anchor="left"
                onClick={(e) => {
                  e.originalEvent.stopPropagation();
                  setSelectedKey(marker.key);
                }}
              >
                {/* Labeled pin: colored dot + place name. The map stays light in
                    dark mode, so the label uses a literal white the theme won't flip. */}
                <div className="flex items-center gap-1 cursor-pointer group">
                  {order(marker.label) > 0 ? (
                    <span
                      className="w-6 h-6 -ml-[5px] rounded-full border-2 border-white shadow-md shrink-0 flex items-center justify-center text-[11px] font-bold text-[#141009]"
                      style={{ backgroundColor: dayColor(dayFilter) }}
                    >
                      {order(marker.label)}
                    </span>
                  ) : (
                    <span
                      className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-md shrink-0"
                      style={{ backgroundColor: dayColor(dayFilter || marker.visits[0].day) }}
                    />
                  )}
                  <span className="text-[10px] font-semibold text-gray-800 bg-white/90 group-hover:bg-[#fff] px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap max-w-[150px] truncate transition">
                    {marker.label}
                  </span>
                </div>
              </Marker>
            ))}

            {selected && (
              <Popup
                longitude={selected.lng}
                latitude={selected.lat}
                anchor="top"
                onClose={() => setSelectedKey(null)}
                closeOnClick={false}
                focusAfterOpen={false}
              >
                <div className="text-xs p-1 text-gray-800 max-w-[220px]">
                  <p className="font-semibold">{selected.label}</p>
                  {selected.visits.map((v, i) => (
                    <p key={i} className="text-gray-500">
                      Day {v.day}
                      {v.time && ` · ${v.time}`}
                      {v.title && v.title !== selected.label && ` — ${v.title}`}
                    </p>
                  ))}
                </div>
              </Popup>
            )}

            {refused && (
              // Without this, a refused token looks like a blank white map
              <div role="alert" className="absolute inset-x-3 top-3 flex justify-center pointer-events-none">
                <span className="text-[13px] bg-[#1A1F33] text-[#FFFFFF] px-3.5 py-2 rounded-xl shadow-float text-center">
                  {import.meta.env.DEV
                    ? `Mapbox won't draw the map on ${window.location.origin}. Add this address to the token's allowed URLs, or use http://localhost:5173.`
                    : "The map background can't load right now. The pins are still in the right places."}
                </span>
              </div>
            )}

            {markers.length === 0 && (
              <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none">
                <span className="text-[11px] bg-white/90 text-gray-600 px-3 py-1 rounded-full shadow">
                  No specific landmarks to pin for this trip.
                </span>
              </div>
            )}
          </Map>
        )}
      </div>

      {route && (
        <p className="px-4 py-2.5 text-[13px] text-text-muted border-t border-line-soft">
          Day {dayFilter}: {route.stops.length} places in visiting order · {dayWalkText(route)}
          {route.estimated ? ", a rough guess." : "."}
        </p>
      )}
      {!loading && !fetched.error && placeCount > 0 && pinnedCount < placeCount && (
        <div className="px-4 py-2.5 text-[13px] text-text-muted border-t border-line-soft">
          <p>
            {pinnedCount} of {placeCount} named places pinned
            {unpinnedDays.length > 0 && pinnedDays.length > 0 &&
              ` (none for ${unpinnedDays.length === 1 ? "Day" : "Days"} ${unpinnedDays.join(", ")})`}
            .{" "}
            {fetched.data?.incomplete
              ? "Some couldn't be checked just now; reload to try again."
              : "Meals and free time have no pin, and places that couldn't be located precisely are left off rather than guessed."}
          </p>
          <details className="group mt-1">
            <summary className="inline-flex min-h-[44px] items-center cursor-pointer font-semibold text-text-2 hover:text-text list-none [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Show which {missing.length === 1 ? "place isn't" : `${missing.length} places aren't`} on the map</span>
              <span className="hidden group-open:inline">Hide the list</span>
            </summary>
            <ul className="pb-1.5 space-y-1.5">
              {missing.map((m) => (
                <li key={m.label} className="flex items-baseline gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full translate-y-[-1px]"
                    style={{ background: dayColor(m.days[0]) }}
                  />
                  <span>
                    <span className="text-text">{m.label}</span>{" "}
                    <span className="whitespace-nowrap">
                      · {m.days.length === 1 ? "Day" : "Days"} {m.days.join(", ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}

