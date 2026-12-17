import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Map, { AttributionControl, Marker } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ArrowRight, ChevronLeft, ChevronRight, Globe2, Minus, Plus, Shuffle, X } from "lucide-react";
import SmartImage from "../../components/SmartImage";
import { Button } from "../../components/ui";
import { dayMonth, yearOf } from "./profileMock";

// The interactive cover of the Profile mockup: a themed globe (or flat map) with
// the person's places as photo pins. Nothing here is saved or sent anywhere.

// Both themes' map colours. `space` is the page ground, so the map has no edge.
const LOOK = {
  night: {
    style: "mapbox://styles/mapbox/dark-v11",
    land: "#3C4670", water: "#1B203B", line: "#4A5480", label: "#C3C7DA", halo: "#1A1F33",
    fog: { color: "#5A4684", "high-color": "#2E2858", "space-color": "#1A1F33", "horizon-blend": 0.06, "star-intensity": 0.35 },
  },
  day: {
    style: "mapbox://styles/mapbox/light-v11",
    land: "#FBF7F0", water: "#C9D8DE", line: "#CDBFA9", label: "#555B73", halo: "#FBF7F0",
    fog: { color: "#F3D9BE", "high-color": "#E9DCCB", "space-color": "#EEE7DB", "horizon-blend": 0.05, "star-intensity": 0 },
  },
};

const LABELS = ["country-label", "settlement-major-label", "settlement-minor-label", "state-label", "natural-point-label"];

const watchTheme = (onChange) => {
  const seen = new MutationObserver(onChange);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => seen.disconnect();
};
const readTheme = () => (document.documentElement.classList.contains("light") ? "day" : "night");

function paint(map, look) {
  for (const { id, type } of map.getStyle().layers) {
    if (type === "background") map.setPaintProperty(id, "background-color", look.land);
    else if (id === "water") map.setPaintProperty(id, "fill-color", look.water);
    else if (id.startsWith("admin")) map.setPaintProperty(id, "line-color", look.line);
    else if (type === "fill") map.setPaintProperty(id, "fill-opacity", 0.25);
    else if (type === "symbol") {
      map.setPaintProperty(id, "text-color", look.label);
      map.setPaintProperty(id, "text-halo-color", look.halo);
    }
  }
}

const ease = (t) => 1 - (1 - t) ** 3;
const RING = { done: "border-teal", next: "border-amber", post: "border-sky" };

function Pin({ stop, on, onPick, i }) {
  return (
    <Marker longitude={stop.lng} latitude={stop.lat} occludedOpacity={0} style={{ zIndex: on ? 3 : 2 }}>
      <button
        type="button"
        aria-label={`${stop.name}, ${stop.country}`}
        aria-pressed={on}
        onClick={(e) => {
          e.stopPropagation();
          onPick(stop);
        }}
        style={{ animationDelay: `${i * 70}ms` }}
        className="pf-drop group/pin relative flex h-14 w-14 items-center justify-center"
      >
        {on && <span aria-hidden="true" className="pf-ripple absolute inset-0 rounded-full border-2 border-accent" />}
        <img src={stop.photo} alt="" draggable="false" className={`pf-wobble h-11 w-11 rounded-full border-[3px] object-cover shadow-float transition-transform duration-300 group-hover/pin:scale-125 group-active/pin:scale-95 ${RING[stop.kind]} ${on ? "scale-125" : ""}`} />
        <span className={`pointer-events-none absolute top-[58px] whitespace-nowrap rounded-full bg-[#1A1F33]/90 px-2.5 py-1 text-[13px] font-semibold text-[#FFFFFF] transition ${on ? "opacity-100" : "opacity-0 group-hover/pin:opacity-100 group-focus-visible/pin:opacity-100"}`}>
          {stop.name}
        </span>
      </button>
    </Marker>
  );
}

// Places the person hasn't been to: small dots that open a "plan it" card
function IdeaDot({ idea, on, onPick }) {
  return (
    <Marker longitude={idea.lng} latitude={idea.lat} occludedOpacity={0} style={{ zIndex: on ? 3 : 1 }}>
      <button type="button" aria-label={`Explore ${idea.name}, ${idea.country}`} aria-pressed={on} onClick={(e) => { e.stopPropagation(); onPick(idea); }} className="group/dot relative flex h-11 w-11 items-center justify-center">
        <span className={`block rounded-full bg-accent transition-all duration-300 group-hover/dot:h-5 group-hover/dot:w-5 ${on ? "h-5 w-5" : "h-2.5 w-2.5 opacity-80"}`} />
        <span className={`pointer-events-none absolute top-9 whitespace-nowrap rounded-full bg-[#1A1F33]/90 px-2.5 py-1 text-[13px] font-semibold text-[#FFFFFF] transition ${on ? "opacity-100" : "opacity-0 group-hover/dot:opacity-100"}`}>{idea.name}</span>
      </button>
    </Marker>
  );
}

function PlaceCard({ stop, own, onStep, at, total, onClose, onShowPosts }) {
  const { trip, posts = [] } = stop;
  const line = trip
    ? `${dayMonth(trip.starts)} to ${dayMonth(trip.ends)}, ${yearOf(trip.ends)}`
    : stop.kind === "post"
      ? "Posted from here"
      : stop.hook || "Somewhere new";
  const arrow = "inline-flex h-11 w-11 items-center justify-center rounded-full text-text-2 hover:bg-raised hover:text-text transition";
  return (
    <section aria-label={stop.name} aria-live="polite" className="pf-card absolute inset-x-4 bottom-12 z-10 flex overflow-hidden rounded-[24px] bg-surface/95 shadow-float backdrop-blur sm:inset-x-auto sm:bottom-auto sm:right-[max(32px,calc((100vw-1280px)/2+32px))] sm:top-20 sm:block sm:w-[300px]">
      <div className="relative w-28 shrink-0 overflow-hidden bg-raised sm:h-44 sm:w-full">
        <SmartImage key={stop.id} src={stop.photo} query={`${stop.name} ${stop.country}`.trim()} alt="" size={700} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <button type="button" aria-label="Close this place" onClick={onClose} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1F33]/80 text-[#FFFFFF]"><X size={16} aria-hidden="true" /></span>
      </button>
      <div className="min-w-0 flex-1 p-3.5 sm:p-4">
        <p className="truncate pr-9 font-display text-lg font-semibold leading-tight sm:pr-0 sm:text-xl">{stop.name}</p>
        <p className="mt-0.5 truncate text-[13px] text-text-muted">{trip ? trip.title : stop.country}</p>
        <p className="mt-0.5 text-[13px] text-text-2">{line}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-1">
          {trip ? (
            <Button variant="ghost" iconRight={ArrowRight} className="!px-3 -ml-3">{own ? "Open trip" : "See the trip"}</Button>
          ) : (
            stop.kind !== "post" && <Button className="!px-4">Plan a trip here</Button>
          )}
          {posts.length > 0 && (
            <Button variant="ghost" className={trip ? "!px-3" : "!px-3 -ml-3"} onClick={() => onShowPosts(stop)}>
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </Button>
          )}
        </div>
        {onStep && (
          <div className="-mx-2 flex items-center sm:mt-1 sm:border-t sm:border-line-soft sm:pt-1">
            <button type="button" aria-label="Previous place" onClick={() => onStep(-1)} className={arrow}><ChevronLeft size={20} aria-hidden="true" /></button>
            <span className="flex-1 text-center text-[13px] text-text-muted">{at < 0 ? "Back to the pins" : `${at + 1} of ${total}`}</span>
            <button type="button" aria-label="Next place" onClick={() => onStep(1)} className={arrow}><ChevronRight size={20} aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </section>
  );
}

const CONTROL = "inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-full bg-surface/90 px-3 text-sm font-semibold text-text shadow-float backdrop-blur hover:bg-raised active:scale-95 transition";

export default function ProfileMap({ stops, ideas, selected, onSelect, onShowPosts, own, globe, motion }) {
  const theme = useSyncExternalStore(watchTheme, readTheme);
  const look = LOOK[theme];
  const [phone] = useState(() => window.innerWidth < 640);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 640);
  const [ready, setReady] = useState(null); // the key of the map that has loaded
  const [touched, setTouched] = useState(false); // stops the idle turning for good
  const ref = useRef(null);
  const frame = useRef(0);
  const drag = useRef(null);
  const mapKey = `${theme}-${globe}`;
  const loaded = ready === mapKey;
  const home = globe
    ? { longitude: 5, latitude: 24, zoom: phone ? 1.05 : 1.95 }
    : { longitude: phone ? 8 : 12, latitude: 34, zoom: phone ? 0.1 : 1.35 };
  const base = useRef(home);
  useEffect(() => {
    base.current = home;
  });

  // Go to the chosen place, leaving room for its card
  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map || !loaded || !selected) return;
    cancelAnimationFrame(frame.current);
    map.flyTo({
      center: [selected.lng, selected.lat],
      zoom: Math.max(map.getZoom() > 6 ? 6 : map.getZoom(), phone ? 2.4 : 3.3),
      offset: phone ? [0, -70] : [-120, -10],
      duration: motion ? 1600 : 0,
      essential: true,
    });
  }, [selected, loaded, motion, phone]);

  // Until someone touches it, the globe turns slowly
  useEffect(() => {
    const map = ref.current?.getMap();
    if (!map || !loaded || !globe || !motion || touched || selected) return undefined;
    let last = performance.now();
    let id = requestAnimationFrame(function turn(now) {
      const c = map.getCenter();
      map.jumpTo({ center: [c.lng + (now - last) * 0.0035, c.lat] });
      last = now;
      id = requestAnimationFrame(turn);
    });
    return () => cancelAnimationFrame(id);
  }, [loaded, globe, motion, touched, selected]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const stopIdle = () => {
    setTouched(true);
    cancelAnimationFrame(frame.current);
  };

  // Two full turns, slowing down, then it lands on somewhere new
  const spin = () => {
    const map = ref.current?.getMap();
    if (!map) return;
    stopIdle();
    onSelect(null);
    const options = ideas.filter((i) => i.id !== selected?.id);
    const to = options[Math.floor(Math.random() * options.length)];
    if (!motion || !globe) return onSelect(to);
    const from = map.getCenter();
    const z = map.getZoom();
    const turn = ((to.lng - from.lng + 540) % 360) - 180 + 720;
    const start = performance.now();
    const step = (now) => {
      const t = ease(Math.min(1, (now - start) / 2600));
      map.jumpTo({ center: [from.lng + turn * t, from.lat + (to.lat - from.lat) * t], zoom: z + (base.current.zoom - z) * Math.min(1, t * 2) });
      if (now - start < 2600) frame.current = requestAnimationFrame(step);
      else onSelect(to);
    };
    frame.current = requestAnimationFrame(step);
  };

  const zoomBy = (d) => {
    stopIdle();
    ref.current?.getMap().easeTo({ zoom: ref.current.getMap().getZoom() + d, duration: motion ? 350 : 0, essential: true });
  };
  const seeAll = () => {
    stopIdle();
    onSelect(null);
    ref.current?.getMap().flyTo({ center: [home.longitude, home.latitude], zoom: home.zoom, duration: motion ? 1400 : 0, essential: true });
  };

  // Clicking a country, city or mountain on the map itself opens a card for it
  const pickLabel = (e) => {
    const { x, y } = e.point;
    const near = e.target.queryRenderedFeatures([[x - 28, y - 22], [x + 28, y + 22]], { layers: LABELS.filter((l) => e.target.getLayer(l)) });
    const hit = near.find((f) => f.geometry.type === "Point");
    if (!hit) return onSelect(null);
    const [lng, lat] = hit.geometry.coordinates;
    const name = hit.properties.name_en || hit.properties.name;
    const isCountry = hit.layer.id === "country-label";
    onSelect({ id: `label-${name}`, kind: "label", name, country: "", hook: isCountry ? "A whole country to pick from" : "Not on this profile yet", lat, lng });
  };

  // On touch screens a sideways drag turns the map and a vertical one still
  // scrolls the page, so the cover can't trap you.
  const onPointerDown = (e) => {
    stopIdle();
    if (!touch || e.target.closest("[data-chrome]")) return;
    drag.current = { x: e.clientX, v: 0, at: e.timeStamp };
  };
  const perPx = () => 360 / (512 * 2 ** ref.current.getMap().getZoom());
  const onPointerMove = (e) => {
    if (!drag.current || e.pointerType === "mouse") return;
    const map = ref.current.getMap();
    const dx = e.clientX - drag.current.x;
    drag.current = { x: e.clientX, v: dx / Math.max(1, e.timeStamp - drag.current.at), at: e.timeStamp };
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng - dx * perPx(), c.lat] });
  };
  const onPointerEnd = () => {
    const v = drag.current?.v || 0;
    drag.current = null;
    if (!motion || Math.abs(v) < 0.15) return;
    const map = ref.current.getMap();
    const c = map.getCenter();
    map.easeTo({ center: [c.lng - v * 420 * perPx(), c.lat], duration: 1100, easing: ease, essential: true });
  };

  const at = stops.findIndex((s) => s.id === selected?.id);
  const step = stops.length > 1 ? (d) => onSelect(stops[(Math.max(at, d > 0 ? -1 : 0) + d + stops.length) % stops.length]) : null;

  return (
    <div
      data-motion={motion ? "on" : "off"}
      className="pf-map relative h-[440px] w-full overflow-hidden bg-bg sm:h-[min(620px,72vh)] sm:min-h-[480px]"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <style>{`
        .pf-map .mapboxgl-canvas-container, .pf-map .mapboxgl-canvas { touch-action: pan-y !important; }
        .pf-map[data-motion=on] .pf-drop { animation: pf-drop .6s both cubic-bezier(.3,1.5,.5,1); }
        .pf-map[data-motion=on] .pf-drop:hover .pf-wobble { animation: pf-wobble .7s ease-out; }
        .pf-map[data-motion=on] .pf-ripple { animation: pf-ripple 1.6s infinite ease-out; }
        .pf-map[data-motion=on] .pf-card { animation: pf-card .4s .25s both ease-out; }
        @keyframes pf-drop { from { translate: 0 -34px; opacity: 0 } }
        @keyframes pf-wobble { 20% { rotate: -16deg } 45% { rotate: 12deg } 70% { rotate: -7deg } 88% { rotate: 3deg } }
        @keyframes pf-ripple { from { scale: .85; opacity: .9 } to { scale: 1.7; opacity: 0 } }
        @keyframes pf-card { from { translate: 0 14px; opacity: 0 } }
      `}</style>
      <div className="isolate h-full w-full">
      <Map
        key={mapKey}
        ref={ref}
        initialViewState={home}
        mapStyle={look.style}
        mapboxAccessToken={import.meta.env.VITE_MAPBOX_TOKEN}
        projection={{ name: globe ? "globe" : "mercator" }}
        fog={globe ? look.fog : undefined}
        minZoom={phone ? 0 : 0.8}
        maxZoom={9}
        scrollZoom={false}
        dragPan={!touch}
        dragRotate={false}
        touchPitch={false}
        doubleClickZoom
        attributionControl={false}
        logoPosition="top-left"
        onLoad={(e) => {
          paint(e.target, look);
          setReady(mapKey);
        }}
        onClick={pickLabel}
        onError={() => {}}
        style={{ width: "100%", height: "100%" }}
      >
        <AttributionControl compact position="top-left" />
        {ideas.map((i) => <IdeaDot key={i.id} idea={i} on={selected?.id === i.id} onPick={onSelect} />)}
        {stops.map((s, i) => <Pin key={s.id} stop={s} i={i} on={selected?.id === s.id} onPick={onSelect} />)}
      </Map>
      </div>

      {/* The map melts into the page instead of ending */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-bg to-transparent sm:h-40" />

      <div data-chrome className="absolute right-4 top-4 z-10 flex gap-2 sm:right-[max(32px,calc((100vw-1280px)/2+32px))]">
        <button type="button" onClick={spin} className={`${CONTROL} !px-4`}><Shuffle size={18} aria-hidden="true" />{globe ? "Spin" : "Surprise me"}</button>
        <button type="button" onClick={seeAll} aria-label="See the whole map" className={CONTROL}><Globe2 size={18} aria-hidden="true" /></button>
        <button type="button" onClick={() => zoomBy(-1)} aria-label="Zoom out" className={`${CONTROL} hidden sm:inline-flex`}><Minus size={18} aria-hidden="true" /></button>
        <button type="button" onClick={() => zoomBy(1)} aria-label="Zoom in" className={`${CONTROL} hidden sm:inline-flex`}><Plus size={18} aria-hidden="true" /></button>
      </div>

      {selected && (
        <div data-chrome>
          <PlaceCard stop={selected} own={own} onStep={step} at={at} total={stops.length} onClose={() => onSelect(null)} onShowPosts={onShowPosts} />
        </div>
      )}
    </div>
  );
}
