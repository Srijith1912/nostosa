import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import Map, { AttributionControl, Marker } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ArrowRight, ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, RotateCcw, Shuffle, X } from "lucide-react";
import SmartImage from "../SmartImage";
import { Button, DuskScene } from "../ui";
import { formatTripDates } from "../../utils/tripOptions";
import DaySky from "./DaySky";
import { count } from "./profileData";
import { SPIN_PLACES } from "./spinPlaces";

// The hero of a profile: the person (children) beside a themed globe with their
// places as photo pins. The globe turns by itself, waits while it's being used,
// then carries on. Pins are whole towns and regions, never exact spots.

// Both themes' map colours. `space` is the page ground, so the map has no edge.
const LOOK = {
  night: {
    style: "mapbox://styles/mapbox/dark-v11",
    land: "#3C4670", water: "#1B203B", line: "#56618F", road: "#4E5985", building: "#465080", label: "#D0D4E4", halo: "#1A1F33",
    fog: { color: "#5A4684", "high-color": "#2E2858", "space-color": "#1A1F33", "horizon-blend": 0.06, "star-intensity": 0.45 },
  },
  day: {
    style: "mapbox://styles/mapbox/light-v11",
    land: "#FFF3DA", water: "#8CC4DF", line: "#D3A56C", road: "#E8C592", building: "#F6DFB8", label: "#2F3550", halo: "#FFF8EA",
    fog: { color: "rgba(255, 196, 140, 0.55)", "high-color": "#FFC08A", "space-color": "#EEE7DB", "horizon-blend": 0.03, "star-intensity": 0 },
  },
};

const LABELS = ["country-label", "settlement-major-label", "settlement-minor-label", "state-label", "natural-point-label"];

const watchTheme = (onChange) => {
  const seen = new MutationObserver(onChange);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => seen.disconnect();
};
const readTheme = () => (document.documentElement.classList.contains("light") ? "day" : "night");

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (onChange) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const readMotion = () => window.matchMedia(REDUCED).matches;

// Whether the visitor stopped or started the globe themselves: "on", "off" or null
const TURNING = "nostosa:globe";
const readTurning = () => {
  try {
    return localStorage.getItem(TURNING);
  } catch {
    return null;
  }
};

function paint(map, look) {
  for (const { id, type } of map.getStyle().layers) {
    if (type === "background") map.setPaintProperty(id, "background-color", look.land);
    else if (id === "water") map.setPaintProperty(id, "fill-color", look.water);
    else if (id === "waterway") map.setPaintProperty(id, "line-color", look.water);
    else if (id === "building") map.setPaintProperty(id, "fill-color", look.building);
    else if (id.startsWith("admin")) map.setPaintProperty(id, "line-color", look.line);
    else if (type === "line") map.setPaintProperty(id, "line-color", look.road);
    else if (type === "fill") map.setPaintProperty(id, "fill-opacity", 0.25);
    else if (type === "symbol") {
      map.setPaintProperty(id, "text-color", look.label);
      map.setPaintProperty(id, "text-halo-color", look.halo);
    }
  }
}

// Where the globe goes in a hero of w × h: beside the profile on wide screens,
// above it on narrow ones, always whole. d is its diameter on screen.
function place({ w, h }) {
  const side = w >= 1024;
  const phone = w < 640;
  const left = side ? Math.max((w - 1280) / 2, 0) + (w >= 1280 ? 540 : 470) : 0;
  const right = phone ? 56 : 0; // the buttons stand beside the globe on phones
  const tall = side ? Math.min(h, window.innerHeight - 72) : phone ? 276 : 420;
  const top = phone ? 18 : 66;
  const bottom = side ? 26 : 22;
  const d = Math.min(tall - top - bottom, (w - left - right) * 0.88);
  // Mapbox draws the globe in perspective, so its size depends on the map's height
  const r = d / 2;
  const far = 1.5 * h;
  const globe = (r * r) / far + Math.sqrt((r * r / far) ** 2 + r * r);
  return {
    side, left, tall, d,
    cx: left + (w - left - right) / 2,
    cy: top + (tall - top - bottom) / 2,
    zoom: Math.log2(globe / 115.2),
    padding: { top, right, left, bottom: Math.max(0, h - tall) + bottom },
  };
}

const HOME = { lng: 12, lat: 24 };
const MAX_ZOOM = 13;
const ease = (t) => 1 - (1 - t) ** 3;
const RING = { done: "border-teal", next: "border-amber", dream: "border-violet", post: "border-sky" };
const NAME = "pointer-events-none absolute whitespace-nowrap rounded-full bg-[#1A1F33]/90 px-2.5 py-1 text-[13px] font-semibold text-[#FFFFFF] transition";

function Pin({ stop, on, onPick, i }) {
  return (
    <Marker longitude={stop.lng} latitude={stop.lat} occludedOpacity={0} style={{ zIndex: on ? 3 : 2 }}>
      <button
        type="button"
        data-pin
        aria-label={[stop.name, stop.country].filter(Boolean).join(", ")}
        aria-pressed={on}
        onClick={(e) => {
          e.stopPropagation();
          onPick(stop);
        }}
        style={{ animationDelay: `${i * 70}ms` }}
        className="pf-drop group/pin relative flex h-12 w-12 items-center justify-center"
      >
        {on && <span aria-hidden="true" className="pf-ripple absolute inset-0 rounded-full border-2 border-accent" />}
        <SmartImage src={stop.photo} query={stop.query} alt="" draggable="false" className={`pf-wobble h-10 w-10 rounded-full border-[3px] object-cover shadow-float transition-transform duration-300 group-hover/pin:scale-125 group-active/pin:scale-95 ${RING[stop.kind]} ${on ? "scale-125" : ""}`} />
        <span className={`${NAME} top-[52px] ${on ? "opacity-100" : "opacity-0 group-hover/pin:opacity-100 group-focus-visible/pin:opacity-100"}`}>{stop.name}</span>
      </button>
    </Marker>
  );
}

// Where Spin landed, or the country or city that was clicked
function Found({ spot }) {
  return (
    <Marker longitude={spot.lng} latitude={spot.lat} occludedOpacity={0} style={{ zIndex: 3, pointerEvents: "none" }}>
      <span className="relative flex h-12 w-12 items-center justify-center">
        <span className="pf-ripple absolute inset-0 rounded-full border-2 border-accent" />
        <span className="h-5 w-5 rounded-full border-[3px] border-[#FFFFFF] bg-accent shadow-float" />
        <span className={`${NAME} top-[42px]`}>{spot.name}</span>
      </span>
    </Marker>
  );
}

function PlaceCard({ stop, own, onStep, at, total, onClose, onShowPosts, style }) {
  const { trip, trips = [], posts = [] } = stop;
  const line = trip
    ? [formatTripDates(trip.startDate, trip.duration) || count(trip.duration, "day"), trips.length > 1 && `${trips.length - 1} more here`].filter(Boolean).join(", ")
    : stop.kind === "post"
      ? "Posted from here"
      : stop.hook;
  const arrow = "inline-flex h-11 w-11 items-center justify-center rounded-full text-text-2 hover:bg-raised hover:text-text transition";
  return (
    <section data-chrome aria-label={stop.name} aria-live="polite" style={style} className="pf-card above-nav fixed inset-x-3 bottom-3 z-20 mx-auto flex max-w-[420px] overflow-hidden rounded-[22px] bg-surface/95 shadow-float backdrop-blur lg:absolute lg:inset-x-auto lg:bottom-12 lg:w-[400px]">
      <div className="relative w-24 shrink-0 overflow-hidden bg-raised sm:w-32">
        <SmartImage key={stop.id} src={stop.photo} query={stop.query} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <div className="min-w-0 flex-1 py-3 pl-4 pr-2">
        <p className="truncate pr-9 font-display text-lg font-semibold leading-tight">{stop.name}</p>
        <p className="mt-0.5 truncate pr-9 text-[13px] text-text-muted">{trip ? trip.title : stop.country}</p>
        <p className="truncate text-[13px] text-text-2">{line}</p>
        <div className="mt-1 flex items-center">
          {trip && (
            <Button as={Link} to={own ? `/trips/${trip._id}` : `/t/${trip.shareId}`} variant="ghost" className="!px-2.5 -ml-2.5">
              {own ? "Open trip" : "See trip"}
            </Button>
          )}
          {!trip && stop.kind !== "post" && (
            <Button as={Link} to={`/planner?destination=${encodeURIComponent(stop.query)}`} iconRight={ArrowRight} className="!px-4">
              Plan a trip here
            </Button>
          )}
          {posts.length > 0 && (
            <Button variant="ghost" className={trip ? "!px-2.5" : "!px-2.5 -ml-2.5"} onClick={() => onShowPosts(stop)}>
              {count(posts.length, "post")}
            </Button>
          )}
          {at >= 0 && total > 1 && (
            <span className="ml-auto flex items-center">
              <button type="button" aria-label="Previous place" onClick={() => onStep(-1)} className={arrow}><ChevronLeft size={20} aria-hidden="true" /></button>
              <button type="button" aria-label="Next place" onClick={() => onStep(1)} className={arrow}><ChevronRight size={20} aria-hidden="true" /></button>
            </span>
          )}
        </div>
      </div>
      <button type="button" aria-label="Close this place" onClick={onClose} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-text-2 hover:text-text">
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}

const CONTROL = "inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-full bg-surface/90 px-3 text-sm font-semibold text-text shadow-float backdrop-blur hover:bg-raised active:scale-95 transition";

// stops:    from stopsFor (profileData.js)
// selected: the stop, Spin place or map label whose card is open, or null
export default function ProfileGlobe({ stops, selected, onSelect, onShowPosts, own, children }) {
  const theme = useSyncExternalStore(watchTheme, readTheme);
  const look = LOOK[theme];
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 640);
  const [box, setBox] = useState(() => ({ w: document.documentElement.clientWidth, h: window.innerHeight - 72 }));
  const [ready, setReady] = useState(null); // the theme whose map has loaded
  const [near, setNear] = useState(false); // zoomed in: the map runs under the profile
  const [broken, setBroken] = useState(false); // no WebGL, or Mapbox refused
  const reduced = useSyncExternalStore(watchMotion, readMotion);
  // Turning by itself is off when the device asks for less motion, unless the
  // visitor presses play
  const [choice, setChoice] = useState(readTurning);
  const turning = choice ? choice === "on" : !reduced;
  const motion = turning || !reduced;
  const loaded = ready === theme;
  const at = place(box);

  const hero = useRef(null);
  const ref = useRef(null);
  const frame = useRef(0);
  const spinning = useRef(false);
  const drag = useRef(null);
  const last = useRef({ down: false, time: 0 }); // the visitor's last touch
  const recent = useRef([]); // where Spin landed lately, so it doesn't repeat
  const hadCard = useRef(false);
  const now = useRef(at);
  useEffect(() => {
    now.current = at;
  });

  const mapOf = () => ref.current?.getMap();

  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    seen.observe(hero.current);
    return () => seen.disconnect();
  }, []);

  // Keep the globe in its spot when the hero changes size. Mapbox only notices
  // the window resizing, not the hero growing as the profile loads.
  useEffect(() => {
    const map = mapOf();
    if (!map || !loaded) return;
    map.resize();
    map.jumpTo({ zoom: now.current.zoom, padding: now.current.padding });
  }, [box.w, box.h, loaded]);

  const chosen = selected?.id;
  const chosenLng = selected?.lng;
  const chosenLat = selected?.lat;

  // A chosen place: fly in. When its card closes: back out, and keep turning.
  useEffect(() => {
    const map = mapOf();
    if (!map || !loaded) return;
    if (chosen) {
      hadCard.current = true;
      map.flyTo({
        center: [chosenLng, chosenLat],
        zoom: Math.min(Math.max(map.getZoom(), now.current.zoom + 1.5), 6),
        padding: now.current.padding,
        offset: [0, now.current.side ? -60 : 0],
        duration: motion ? 1600 : 0,
        essential: true,
      });
    } else if (hadCard.current) {
      hadCard.current = false;
      if (spinning.current) return;
      map.easeTo({ center: [map.getCenter().lng, HOME.lat], zoom: now.current.zoom, padding: now.current.padding, duration: motion ? 1200 : 0, essential: true });
    }
  }, [chosen, chosenLng, chosenLat, loaded, motion]);

  // The globe turns by itself. It waits while someone is using it, has a pin
  // under the pointer or has zoomed in close, then carries on and levels itself.
  useEffect(() => {
    const map = mapOf();
    if (!map || !loaded || !turning || chosen) return undefined;
    let inView = true;
    const seen = new IntersectionObserver(([e]) => (inView = e.isIntersecting));
    seen.observe(hero.current);
    let before = performance.now();
    let id = requestAnimationFrame(function turn(time) {
      const dt = Math.min(time - before, 50);
      before = time;
      id = requestAnimationFrame(turn);
      const { zoom } = now.current;
      if (!inView) return;
      if (spinning.current || last.current.down || time - last.current.time < 1800 || map.isMoving()) return;
      const zoomed = map.getZoom() - zoom;
      if (zoomed > 2.2 || hero.current?.querySelector("[data-pin]:hover")) return;
      const c = map.getCenter();
      if (zoomed > 0.6) {
        // A light zoom keeps its place and turns more slowly
        map.jumpTo({ center: [c.lng + (dt * 0.0045) / 2 ** (zoomed + 0.5), c.lat] });
        return;
      }
      const back = Math.min(1, dt * 0.0012);
      map.jumpTo({ center: [c.lng + dt * 0.0045, c.lat + (HOME.lat - c.lat) * back], zoom: map.getZoom() - zoomed * back });
    });
    return () => {
      cancelAnimationFrame(id);
      seen.disconnect();
    };
  }, [loaded, turning, chosen]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const stopSpin = () => {
    spinning.current = false;
    cancelAnimationFrame(frame.current);
  };

  // Two full turns, slowing down, then it lands on somewhere good
  const spin = () => {
    const map = mapOf();
    if (!map) return;
    stopSpin();
    const options = SPIN_PLACES.filter((i) => !recent.current.includes(i.id));
    const to = options[Math.floor(Math.random() * options.length)];
    recent.current = [...recent.current, to.id].slice(-8);
    if (!motion) {
      onSelect(to);
      return;
    }
    spinning.current = true;
    onSelect(null);
    const from = map.getCenter();
    const z = map.getZoom();
    const turn = ((to.lng - from.lng + 540) % 360) - 180 + 720;
    const start = performance.now();
    const step = (time) => {
      const raw = Math.min(1, Math.max(0, time - start) / 2600);
      const t = ease(raw);
      map.jumpTo({ center: [from.lng + turn * t, from.lat + (to.lat - from.lat) * t], zoom: z + (now.current.zoom - z) * Math.min(1, t * 2), padding: now.current.padding });
      if (raw < 1) frame.current = requestAnimationFrame(step);
      else {
        spinning.current = false;
        onSelect(to);
      }
    };
    frame.current = requestAnimationFrame(step);
  };

  const zoomBy = (d) => {
    stopSpin();
    const map = mapOf();
    const around = selected ? [selected.lng, selected.lat] : undefined; // keep an open place in view
    map?.easeTo({ zoom: map.getZoom() + d, around, duration: motion ? 350 : 0, essential: true });
  };
  const toggleTurning = () => {
    const next = turning ? "off" : "on";
    setChoice(next);
    try {
      localStorage.setItem(TURNING, next);
    } catch {
      // It still applies until the page is left
    }
  };
  const reset = () => {
    stopSpin();
    hadCard.current = false;
    onSelect(null);
    last.current = { down: false, time: 0 };
    const { zoom, padding } = now.current;
    mapOf()?.flyTo({ center: [HOME.lng, HOME.lat], zoom, padding, bearing: 0, pitch: 0, duration: motion ? 1400 : 0, essential: true });
  };

  // Clicking a country, city or mountain on the map itself opens a card for it
  const pickLabel = (e) => {
    const { x, y } = e.point;
    const spots = e.target.queryRenderedFeatures([[x - 28, y - 22], [x + 28, y + 22]], { layers: LABELS.filter((l) => e.target.getLayer(l)) });
    const hit = spots.find((f) => f.geometry.type === "Point");
    if (!hit) {
      onSelect(null);
      return;
    }
    const [lng, lat] = hit.geometry.coordinates;
    const name = hit.properties.name_en || hit.properties.name;
    const country = hit.layer.id === "country-label";
    onSelect({ id: `label-${name}`, kind: "label", name, country: "", hook: country ? "A whole country to pick from" : "Not on this profile yet", query: name, lat, lng });
  };

  // On touch screens a sideways drag turns the globe and a vertical one still
  // scrolls the page, so the hero can't trap you.
  const onPointerDown = (e) => {
    if (e.target.closest("[data-chrome]")) return;
    stopSpin();
    last.current = { down: true, time: performance.now() };
    // A second finger means a pinch, which the map handles
    drag.current = touch && e.isPrimary ? { x: e.clientX, v: 0, at: e.timeStamp } : null;
  };
  const perPx = () => 360 / (512 * 2 ** mapOf().getZoom());
  const onPointerMove = (e) => {
    if (!drag.current || e.pointerType === "mouse" || !mapOf()) return;
    const map = mapOf();
    const dx = e.clientX - drag.current.x;
    drag.current = { x: e.clientX, v: dx / Math.max(1, e.timeStamp - drag.current.at), at: e.timeStamp };
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng - dx * perPx(), c.lat] });
  };
  const onPointerEnd = () => {
    if (!last.current.down) return;
    last.current = { down: false, time: performance.now() };
    const v = drag.current?.v || 0;
    drag.current = null;
    if (!motion || Math.abs(v) < 0.15) return;
    const map = mapOf();
    const c = map.getCenter();
    map.easeTo({ center: [c.lng - v * 420 * perPx(), c.lat], duration: 1100, easing: ease, essential: true });
  };
  useEffect(() => {
    // A drag can end outside the hero
    const up = () => {
      if (last.current.down) last.current = { down: false, time: performance.now() };
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const index = stops.findIndex((s) => s.id === selected?.id);
  const step = (d) => onSelect(stops[(index + d + stops.length) % stops.length]);
  const cardStyle = at.side ? { left: at.cx - 200 } : undefined;

  return (
    <section
      ref={hero}
      aria-label="Profile"
      data-motion={motion ? "on" : "off"}
      style={{ minHeight: at.side ? "calc(100svh - 72px)" : undefined }}
      className="pf-map relative w-full overflow-hidden bg-bg lg:flex lg:flex-col"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <style>{`
        .pf-map .mapboxgl-canvas-container, .pf-map .mapboxgl-canvas { touch-action: pan-y !important; }
        @media (min-width: 1024px) { .pf-map .mapboxgl-ctrl-top-left { top: auto; left: auto; right: 12px; bottom: 8px; display: flex; align-items: center; } .pf-map .mapboxgl-ctrl-top-left .mapboxgl-ctrl { margin: 0 0 0 8px; } }
        .pf-map[data-motion=on] .pf-drop { animation: pf-drop .6s both cubic-bezier(.3,1.5,.5,1); }
        .pf-map[data-motion=on] .pf-drop:hover .pf-wobble { animation: pf-wobble .7s ease-out; }
        .pf-map[data-motion=on] .pf-ripple { animation: pf-ripple 1.6s infinite ease-out; }
        .pf-map[data-motion=on] .pf-card { animation: pf-card .4s .25s both ease-out; }
        @keyframes pf-drop { from { translate: 0 -34px; opacity: 0 } }
        @keyframes pf-wobble { 20% { rotate: -16deg } 45% { rotate: 12deg } 70% { rotate: -7deg } 88% { rotate: 3deg } }
        @keyframes pf-ripple { from { scale: .85; opacity: .9 } to { scale: 1.7; opacity: 0 } }
        @keyframes pf-card { from { translate: 0 14px; opacity: 0 } }
      `}</style>

      {broken ? (
        <div
          className="absolute right-0 top-0 overflow-hidden"
          style={{ left: at.left, height: at.side ? "100%" : at.tall, maskImage: at.side ? "linear-gradient(to right, transparent, #000 160px)" : undefined }}
        >
          <DuskScene />
          <p role="status" className="absolute inset-x-4 bottom-10 text-center text-sm font-semibold text-[#FFFFFF] lg:bottom-24">The globe can't load right now.</p>
        </div>
      ) : (
      <div className="absolute inset-0 isolate">
        <Map
          key={theme}
          ref={ref}
          initialViewState={{ longitude: HOME.lng, latitude: HOME.lat, zoom: at.zoom, padding: at.padding }}
          mapStyle={look.style}
          mapboxAccessToken={import.meta.env.VITE_MAPBOX_TOKEN}
          projection={{ name: "globe" }}
          fog={look.fog}
          minZoom={0}
          maxZoom={MAX_ZOOM}
          scrollZoom={false}
          dragPan={!touch}
          dragRotate={false}
          touchPitch={false}
          attributionControl={false}
          logoPosition="top-left"
          onLoad={(e) => {
            paint(e.target, look);
            setReady(theme);
          }}
          onMove={(e) => setNear(e.viewState.zoom > now.current.zoom + 0.5)}
          onClick={pickLabel}
          onError={(e) => {
            // A missing tile isn't worth mentioning; a refused key or no WebGL is
            if ([401, 403].includes(e.error?.status) || !e.target) setBroken(true);
          }}
          style={{ width: "100%", height: "100%" }}
        >
          {/* Inside the map, so the pins and Mapbox's logo stay above the sky */}
          {theme === "day" && <DaySky cx={at.cx} cy={at.cy} d={at.d} side={at.side} hidden={near} motion={turning} />}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-bg to-transparent" />
          <AttributionControl compact position="top-left" />
          {stops.map((s, i) => <Pin key={s.id} stop={s} i={i} on={selected?.id === s.id} onPick={onSelect} />)}
          {selected && index < 0 && <Found key={selected.id} spot={selected} />}
        </Map>
      </div>
      )}

      {/* Zoomed in, the map would run under the words: the page colour covers it there */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${near ? "opacity-100" : "opacity-0"}`}
        style={{
          background: at.side
            ? `linear-gradient(to right, rgb(var(--bg)) ${at.left - 70}px, transparent ${at.left + 90}px)`
            : `linear-gradient(to bottom, transparent ${at.tall - 90}px, rgb(var(--bg)) ${at.tall}px)`,
        }}
      />
      {!broken && <div data-chrome className="absolute right-3 top-3 z-20 flex flex-col gap-1.5 sm:top-4 sm:flex-row sm:right-[max(32px,calc((100vw-1280px)/2+32px))] sm:gap-2">
        <button type="button" onClick={spin} aria-label="Spin to a random place" className={`${CONTROL} sm:!px-4`}><Shuffle size={18} aria-hidden="true" /><span className="hidden sm:inline">Spin</span></button>
        <button type="button" onClick={reset} aria-label="Reset the globe" title="Back to the start" className={`${CONTROL} sm:!px-4`}><RotateCcw size={18} aria-hidden="true" /><span className="hidden sm:inline">Reset</span></button>
        <button type="button" onClick={toggleTurning} aria-label={turning ? "Stop the globe turning" : "Keep the globe turning"} className={CONTROL}>
          {turning ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label="Zoom out" className={CONTROL}><Minus size={18} aria-hidden="true" /></button>
        <button type="button" onClick={() => zoomBy(1)} aria-label="Zoom in" className={CONTROL}><Plus size={18} aria-hidden="true" /></button>
      </div>}

      {/* Empty space here belongs to the globe, so only the content takes clicks */}
      <div
        className="pointer-events-none relative z-10 mx-auto w-full max-w-page px-5 sm:px-8 lg:flex lg:flex-1 lg:flex-col lg:justify-center"
        style={at.side ? { paddingTop: 20, paddingBottom: 20 } : { paddingTop: at.tall }}
      >
        <div data-chrome className="pointer-events-auto lg:w-[430px] xl:w-[490px]">{children}</div>
      </div>

      {selected && (
        <PlaceCard stop={selected} own={own} onStep={step} at={index} total={stops.length} onClose={() => onSelect(null)} onShowPosts={(s) => {
          onShowPosts(s);
          if (!at.side) onSelect(null); // there it covers the posts
        }} style={cardStyle} />
      )}
    </section>
  );
}
