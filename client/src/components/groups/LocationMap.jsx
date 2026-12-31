import { useEffect, useRef } from "react";
import Map, { Marker } from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Avatar } from "../ui";

// The group's shared locations on a map: each person's picture at their
// spot. Loaded only when someone is sharing (LocationShare lazy-loads it).
// Without a Mapbox token it shows nothing; the list under it still does.

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

const boundsOf = (list) => {
  const lats = list.map((l) => l.lat);
  const lngs = list.map((l) => l.lng);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
};

export default function LocationMap({ locations }) {
  const map = useRef(null);
  const key = locations.map((l) => `${l.user.id}:${l.lat.toFixed(4)},${l.lng.toFixed(4)}`).join("|");

  // Keep everyone in view as points move or people join
  useEffect(() => {
    const m = map.current;
    if (!m || !locations.length) return;
    if (locations.length === 1) m.easeTo({ center: [locations[0].lng, locations[0].lat], zoom: 14, duration: 600 });
    else m.fitBounds(boundsOf(locations), { padding: 50, maxZoom: 15, duration: 600 });
    // key stands for the points
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!MAPBOX_TOKEN) return null;
  const one = locations.length === 1;
  return (
    <div className="mt-3 h-[220px] overflow-hidden rounded-card border border-line" data-no-pull>
      <Map
        ref={map}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={one ? { longitude: locations[0].lng, latitude: locations[0].lat, zoom: 14 } : { bounds: boundsOf(locations), fitBoundsOptions: { padding: 50, maxZoom: 15 } }}
        mapStyle="mapbox://styles/mapbox/streets-v12"
        style={{ width: "100%", height: "100%" }}
      >
        {locations.map((l) => (
          <Marker key={l.user.id} longitude={l.lng} latitude={l.lat} anchor="center">
            <span className="flex rounded-full ring-[3px] ring-white shadow-float" title={l.mine ? "You" : l.user.name}>
              <Avatar name={l.user.name} src={l.user.profilePicture} seed={l.user.id} size="xs" />
            </span>
          </Marker>
        ))}
      </Map>
    </div>
  );
}
