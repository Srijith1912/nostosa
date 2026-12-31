import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Compass, Loader2, MapPin, Sparkles } from "lucide-react";
import { getSharedTrip } from "../services/tripService";
import { useAuth } from "../contexts/useAuth";
import Layout from "../components/Layout";
import BackLink from "../components/BackLink";
import MapView from "../components/MapView";
import PackingList from "../components/PackingList";
import WeatherStrip from "../components/WeatherStrip";
import DayCard from "../components/itinerary/DayCard";
import ItineraryHero from "../components/itinerary/ItineraryHero";
import ItineraryTimeline from "../components/itinerary/ItineraryTimeline";
import TravelTips from "../components/itinerary/TravelTips";
import { PlaceSheet, StillChecking } from "../components/itinerary/PlaceInfo";
import usePlaceInfo from "../components/itinerary/usePlaceInfo";
import useDayRoutes from "../components/itinerary/useDayRoutes";
import { mergePins, placeLabel } from "../utils/places";
import { Avatar, Button, Tabs } from "../components/ui";
import { formatTripDates, tripChips } from "../utils/tripOptions";

const TABS = [
  { id: "itinerary", label: "Itinerary", panelId: "shared-panel" },
  { id: "timeline", label: "Timeline", panelId: "shared-panel" },
  { id: "packing", label: "Packing list", panelId: "shared-panel" },
];

const CARD = "rounded-card bg-surface border border-line-soft";

// A trip someone shared by link (/t/:shareId): read-only and public. The map
// and weather load through the share routes, so visitors needn't sign in.
// Ticks and items in the packing list stay in the visitor's own browser.
export default function SharedTripPage() {
  const { shareId } = useParams();
  const { user } = useAuth();
  const [loaded, setLoaded] = useState({ shareId: null, trip: null });
  const loading = loaded.shareId !== shareId;
  const trip = loading ? null : loaded.trip;
  const [view, setView] = useState("itinerary");
  // Place info comes through the share route, like the map and weather
  const { places, loading: placesLoading } = usePlaceInfo({ shareId, key: shareId });
  const [openStop, setOpenStop] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const mapBox = useRef(null);
  const [pins, setPins] = useState(null);
  const routePins = useMemo(() => pins && mergePins(pins, places), [pins, places]);
  const { routes, loading: walksLoading } = useDayRoutes(trip?.generatedItinerary?.days, routePins);
  const showOnMap = (stop) => {
    setOpenStop(null);
    setMapFocus({ label: placeLabel(stop.activity), lat: stop.info.lat, lng: stop.info.lng, n: Date.now() });
    setTimeout(() => mapBox.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  useEffect(() => {
    let active = true;
    getSharedTrip(shareId)
      .then((data) => active && setLoaded({ shareId, trip: data.trip }))
      .catch(() => active && setLoaded({ shareId, trip: null }));
    return () => {
      active = false;
    };
  }, [shareId]);

  const planHref = user ? "/planner" : "/signup?next=/planner";

  if (loading || !trip) {
    return (
      <Layout>
        <div className="max-w-page mx-auto w-full px-4 sm:px-8 py-16">
          {loading ? (
            <div role="status" className="flex items-center justify-center gap-3 text-text-muted">
              <Loader2 size={22} aria-hidden="true" className="animate-spin" />
              Loading the trip…
            </div>
          ) : (
            <div className={`${CARD} px-6 py-12 text-center`}>
              <Compass size={32} aria-hidden="true" className="mx-auto text-amber-soft light:text-amber-deep" />
              <h1 className="mt-3 font-display text-2xl font-semibold text-text">This trip isn't shared any more</h1>
              <p className="mt-1 text-sm text-text-muted max-w-[46ch] mx-auto">
                Its owner may have turned the link off or deleted the trip. Ask them for a new link, or plan your own.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button as={Link} to={planHref} icon={Sparkles}>
                  Plan a trip
                </Button>
                <Button as={Link} to="/" variant="secondary">
                  Explore
                </Button>
              </div>
            </div>
          )}
        </div>
      </Layout>
    );
  }

  const itinerary = trip.generatedItinerary || {};
  const days = itinerary.days || [];
  const dayCount = days.length || trip.duration || 1;
  const placeName = trip.destination.split(",")[0].trim();
  const owner = trip.owner;

  return (
    <Layout>
      <div className="max-w-page mx-auto w-full px-4 sm:px-8 pt-6 sm:pt-8 pb-20">
        <BackLink
          to={owner ? `/profile/${owner.id}` : "/"}
          label={owner ? `${owner.name.split(" ")[0]}'s profile` : "Explore"}
          className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-text-2 hover:text-text"
        >
          {(words) => (
            <>
              <ArrowLeft size={16} aria-hidden="true" />
              {words}
            </>
          )}
        </BackLink>
        {owner && (
          <p className="mt-2 flex items-center gap-2.5 text-sm text-text-2">
            <Avatar name={owner.name} src={owner.profilePicture} seed={owner.id} size={30} />
            <span>
              Shared by <span className="font-semibold text-text">{owner.name}</span>
            </span>
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 space-y-6">
            <ItineraryHero
              destination={trip.destination}
              title={trip.title || `${dayCount} days in ${placeName}`}
              dates={formatTripDates(trip.startDate, dayCount)}
              chips={[`${dayCount} ${dayCount === 1 ? "day" : "days"}`, ...tripChips(trip)]}
              summary={itinerary.summary}
            />

            <div>
              <Tabs tabs={TABS} value={view} onChange={setView} label="Trip views" />
              <div role="tabpanel" id="shared-panel" aria-labelledby={`tab-${view}`} className="pt-6">
                {view === "itinerary" && (
                  <div className="space-y-4">
                    <StillChecking places={placesLoading} walks={walksLoading} />
                    {days.map((day, i) => (
                      <DayCard
                        key={day.day ?? i}
                        day={day}
                        index={i}
                        destination={trip.destination}
                        defaultExpanded={i < 2}
                        places={places}
                        startDate={trip.startDate}
                        onOpenPlace={setOpenStop}
                        route={routes[i]}
                        checking={placesLoading}
                      />
                    ))}
                  </div>
                )}
                {view === "timeline" && <ItineraryTimeline days={days} />}
                {view === "packing" && (
                  <PackingList packingList={itinerary.packingList || []} storageKey={`shared-${shareId}`} />
                )}
              </div>
            </div>
          </div>

          <aside aria-label="Trip extras" className="min-w-0 space-y-5">
            <div className={`${CARD} p-4 sm:p-5`}>
              <p className="font-display text-lg font-semibold text-text">Plan your own</p>
              <p className="mt-1 text-sm text-text-2">
                Nostosa drafts a day-by-day trip like this one in under a minute, and you can refine it by chatting.
              </p>
              <Button as={Link} to={planHref} icon={Sparkles} iconRight={ArrowRight} className="mt-4 w-full">
                {user ? "Plan a trip" : "Start planning, free"}
              </Button>
            </div>

            {days.length > 0 && (
              <section ref={mapBox} className={`${CARD} overflow-hidden`}>
                <h2 className="flex items-center gap-2 px-5 pt-4 pb-3 font-display text-lg font-semibold text-text">
                  <MapPin size={18} aria-hidden="true" className="text-coral" />
                  Map
                </h2>
                <MapView
                  destination={trip.destination}
                  itinerary={days}
                  height={300}
                  shareId={shareId}
                  focus={mapFocus}
                  onPins={setPins}
                  routes={routes}
                  places={places}
                />
              </section>
            )}

            <WeatherStrip city={trip.destination} startDate={trip.startDate} days={trip.duration} shareId={shareId} />
            <TravelTips tips={itinerary.tips || itinerary.travelTips || []} />
          </aside>
        </div>
      </div>
      {openStop && <PlaceSheet stop={openStop} onClose={() => setOpenStop(null)} onShowOnMap={showOnMap} />}
    </Layout>
  );
}
