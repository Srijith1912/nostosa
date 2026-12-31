import { rememberPlan } from "../utils/recentPlans";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Eye, Link2, Loader2, MapPin, PencilLine, Send, Share2, Sparkles, Trash2, UsersRound } from "lucide-react";
import { deleteTripById, getTripById, suggestChanges, updateTrip } from "../services/tripService";
import Layout from "../components/Layout";
import BackLink from "../components/BackLink";
import MapView from "../components/MapView";
import PackingList from "../components/PackingList";
import PlannerChat from "../components/PlannerChat";
import WeatherStrip from "../components/WeatherStrip";
import ItineraryEditor from "../components/ItineraryEditor";
import AIPill from "../components/itinerary/AIPill";
import DayCard from "../components/itinerary/DayCard";
import ItineraryHero from "../components/itinerary/ItineraryHero";
import ItineraryTimeline from "../components/itinerary/ItineraryTimeline";
import ShareCard from "../components/itinerary/ShareCard";
import TravelTips from "../components/itinerary/TravelTips";
import TripNotes from "../components/itinerary/TripNotes";
import TripBasics from "../components/itinerary/TripBasics";
import { BeforeYouGo, PlaceSheet, StillChecking } from "../components/itinerary/PlaceInfo";
import usePlaceInfo from "../components/itinerary/usePlaceInfo";
import useStopTips from "../components/itinerary/useStopTips";
import useDayRoutes from "../components/itinerary/useDayRoutes";
import { Button, Dialog, Tabs } from "../components/ui";
import TripGroupBar from "../components/groups/TripGroupBar";
import GroupPacking from "../components/trips/GroupPacking";
import TripAlbum from "../components/trips/TripAlbum";
import MakePackingList from "../components/trips/MakePackingList";
import { LatestBar, OfflineTrip } from "../components/offline/OfflineViews";
import useLatest from "../components/offline/useLatest";
import { usePullBlock } from "../utils/pullBlock";
import { unreachable } from "../utils/offline";
import { formatTripDates, tripChips } from "../utils/tripOptions";
import { closedStops, mergePins, moveRequest, placeLabel } from "../utils/places";

const clone = (o) => JSON.parse(JSON.stringify(o));

const TABS = [
  { id: "itinerary", label: "Itinerary", panelId: "trip-panel" },
  { id: "timeline", label: "Timeline", panelId: "trip-panel" },
  { id: "packing", label: "Packing list", panelId: "trip-panel" },
  { id: "photos", label: "Photos", panelId: "trip-panel" }, // group trips (the album)
  { id: "notes", label: "Notes", panelId: "trip-panel" },
];

const CARD = "rounded-card bg-surface border border-line-soft";

// What the person may do with the trip (the server sends it; a copy saved on
// this device before groups had none, and was always your own)
const OWN = { isOwner: true, role: "owner", canEdit: true, canSuggest: false, canDecide: true, group: null };
const accessOf = (trip) => trip?.access || OWN;

// Someone saved the trip while you were editing it
function ClashDialog({ clash, onTheirs, onMine, onClose }) {
  const name = clash.changedBy?.name?.split(" ")[0] || "Someone";
  return (
    <Dialog role="alertdialog" labelledBy="clash-title" onClose={onClose} showClose={false} className="max-w-sm p-6">
      <h2 id="clash-title" className="font-display font-semibold text-xl text-text">{name} changed this trip</h2>
      <p className="mt-2 text-sm text-text-2">
        They saved it after you started editing. Look at their version first, or save yours over it.
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <Button icon={Eye} onClick={onTheirs} data-autofocus>See their version</Button>
        <Button variant="secondary" onClick={onMine}>Save mine anyway</Button>
        <Button variant="ghost" onClick={onClose}>Keep editing</Button>
      </div>
    </Dialog>
  );
}

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  // My trips links straight to a view (?view=packing) or to editing (?edit=1)
  const [params] = useSearchParams();
  const openEditor = useRef(params.get("edit") === "1");

  // Keyed by trip id: while the stored id differs, the trip is loading.
  // savedAt is set when the trip is the copy saved on this device (offline).
  const [loaded, setLoaded] = useState({ id: null, trip: null, error: "", savedAt: null });
  const loading = loaded.id !== id;
  const trip = loading ? null : loaded.trip;
  const setTrip = (next) => setLoaded((prev) => ({ ...prev, trip: next }));

  const [view, setView] = useState(() => (TABS.some((t) => t.id === params.get("view")) ? params.get("view") : "itinerary"));

  // Renaming
  const [renaming, setRenaming] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [titleError, setTitleError] = useState("");

  // Itinerary editing
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState(null);
  const [draftStart, setDraftStart] = useState(""); // the first day while editing, "" for none
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [chatOpen, setChatOpen] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Pull to refresh would lose an edit in progress or a chat
  usePullBlock(editMode || chatOpen || renaming, {
    body: editMode ? "Your changes to this trip aren't saved yet. If you reload, they'll be lost." : undefined,
    unload: editMode,
  });
  const [deleting, setDeleting] = useState(false);

  // Notes: what's typed (null = untouched) and the last text the server has
  const [notesDraft, setNotesDraft] = useState(null);
  const [notesState, setNotesState] = useState("idle");
  const savedNotes = useRef("");

  useEffect(() => {
    let active = true;
    let ask = 0;
    let done = false;
    const run = () => {
      const n = ++ask;
      getTripById(id)
        .then((data) => {
          if (!active || n !== ask) return;
          done = true;
          const t = data.trip || data;
          const savedAt = data.offline?.savedAt || null;
          savedNotes.current = t.notes || "";
          setLoaded({ id, trip: t, error: "", savedAt });
          rememberPlan(t); // for the Planner's "Trips you've planned before"
          const may = accessOf(t);
          if (openEditor.current && !savedAt && (may.canEdit || may.canSuggest)) {
            openEditor.current = false;
            setDraft(clone(t.generatedItinerary || { summary: "", days: [], tips: [] }));
            setDraftStart(t.startDate ? String(t.startDate).slice(0, 10) : "");
            setEditMode(true);
          }
        })
        .catch((err) => {
          if (!active || n !== ask) return;
          done = true;
          setLoaded({ id, trip: null, error: unreachable(err) ? "offline" : "We couldn't load this trip.", savedAt: null });
        });
    };
    run();
    // Still loading when the connection drops: show the copy now instead
    const onOffline = () => !done && run();
    window.addEventListener("offline", onOffline);
    return () => {
      active = false;
      window.removeEventListener("offline", onOffline);
    };
  }, [id]);

  // Showing the saved copy: the real trip loads in the background once there's
  // a connection, and comes in when "Show it" is tapped
  const fromDevice = Boolean(loaded.savedAt) && loaded.id === id;
  const fetchLatest = useCallback(() => getTripById(id), [id]);
  const fresh = useLatest(fromDevice, fetchLatest);
  const showLatest = () => {
    const t = fresh.latest?.trip || fresh.latest;
    savedNotes.current = t?.notes || "";
    setLoaded({ id, trip: t, error: "", savedAt: null });
    fresh.clear();
    window.scrollTo({ top: 0 });
  };

  // Save notes shortly after typing stops
  useEffect(() => {
    if (notesDraft === null || notesDraft === savedNotes.current) return undefined;
    const t = setTimeout(() => {
      setNotesState("saving");
      updateTrip(id, { notes: notesDraft })
        .then(() => {
          savedNotes.current = notesDraft;
          setNotesState("saved");
        })
        .catch(() => setNotesState("error"));
    }, 800);
    return () => clearTimeout(t);
  }, [notesDraft, id]);

  // Escape closes the delete dialog
  useEffect(() => {
    if (!confirmDelete) return undefined;
    const onKey = (e) => e.key === "Escape" && setConfirmDelete(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmDelete]);

  const itinerary = trip?.generatedItinerary;

  const formContext = useMemo(
    () =>
      trip && {
        destination: trip.destination,
        duration: trip.duration,
        budget: trip.budget,
        travelStyle: trip.travelStyle,
        travellers: trip.travellers,
        interests: trip.interests,
      },
    [trip],
  );

  // Place info for the saved plan (hours, photo, basics, sources). The key
  // changes when saved places or dates do, so it's fetched again after a save.
  const placesKey = useMemo(() => {
    const labels = (itinerary?.days || []).flatMap((d) => (d.activities || []).map(placeLabel)).filter(Boolean);
    return trip ? `${trip.startDate || ""}|${labels.join("|")}` : null;
  }, [trip, itinerary]);
  const { places, loading: placesLoading } = usePlaceInfo({ tripId: id, key: placesKey });
  const [openStop, setOpenStop] = useState(null); // { activity, info, dayIndex, iso, tip } in the place card
  // A tip line for stops with no place info (not on the copy saved offline)
  const { tips: stopTips, waiting: tipsWaiting } = useStopTips({ tripId: id, saved: trip?.stopTips, days: itinerary?.days, places, enabled: Boolean(trip) && !fromDevice });
  const [chatDraft, setChatDraft] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const mapBox = useRef(null);
  // Walking routes between each day's stops, from the map's pins
  const [pins, setPins] = useState(null);
  const routePins = useMemo(() => pins && mergePins(pins, places), [pins, places]);
  const { routes, loading: walksLoading } = useDayRoutes(itinerary?.days, routePins);

  // "Ask the AI to move it": the request is typed into the chat, ready to send
  const askAiToMove = (stop) => {
    setOpenStop(null);
    setChatDraft({ id: Date.now(), text: moveRequest(stop) });
    setChatOpen(true);
  };
  // A stop's "Ask the AI": its question typed into the chat, ready to send
  const askAi = (text) => {
    setOpenStop(null);
    setChatDraft({ id: Date.now(), text });
    setChatOpen(true);
  };
  const showOnMap = (stop) => {
    setOpenStop(null);
    setMapFocus({ label: placeLabel(stop.activity), lat: stop.info.lat, lng: stop.info.lng, n: Date.now() });
    setTimeout(() => mapBox.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  const flash = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(""), 3000);
  };

  const startRename = () => {
    setTitleInput(trip.title || trip.destination);
    setTitleError("");
    setRenaming(true);
  };

  const saveTitle = async (e) => {
    e.preventDefault();
    const title = titleInput.trim();
    if (!title) {
      setTitleError("Give the trip a name.");
      return;
    }
    setSavingTitle(true);
    try {
      const updated = await updateTrip(id, { title });
      setTrip(updated.trip || updated);
      setRenaming(false);
      flash("Trip renamed.");
    } catch (err) {
      setTitleError(err.response?.status === 403 ? err.response.data?.message : "Couldn't rename the trip. Try again.");
    } finally {
      setSavingTitle(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteTripById(id);
      navigate("/trips");
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
      flash("Couldn't delete the trip. Try again.");
    }
  };

  const startEdit = () => {
    setBaseVersion(trip.version || 0);
    setDraft(clone(itinerary || { summary: "", days: [], tips: [] }));
    setDraftStart(trip.startDate ? String(trip.startDate).slice(0, 10) : "");
    setEditMode(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditMode(false);
    setDraft(null);
  };

  // Saving: someone who may edit saves; a member of an "anyone" group sends
  // it to the leaders instead. The save names the version the edit started
  // from, so one that someone else beat is caught (the clash dialog).
  const [baseVersion, setBaseVersion] = useState(0);
  const [clash, setClash] = useState(null); // { trip, changedBy } from a refused save
  const [suggested, setSuggested] = useState(0); // bumps the group bar after a suggestion
  const saveEdit = async (over) => {
    setSaving(true);
    try {
      const changes = { generatedItinerary: draft, baseVersion: typeof over === "number" ? over : baseVersion };
      if (draftStart !== (trip.startDate ? String(trip.startDate).slice(0, 10) : "")) changes.startDate = draftStart;
      if (accessOf(trip).canSuggest) {
        await suggestChanges(id, changes);
        setSuggested((n) => n + 1);
        flash("Sent to the leaders. You'll hear when they decide.");
      } else {
        const updated = await updateTrip(id, changes);
        setTrip(updated.trip || updated);
        flash("Trip saved.");
      }
      setEditMode(false);
      setDraft(null);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.conflict) setClash(data);
      else flash(data?.message && err.response?.status < 500 ? data.message : "Couldn't save the itinerary. Try again.");
    } finally {
      setSaving(false);
    }
  };

  // AI chat updates go into the draft, in edit mode, for review before saving
  const applyAiUpdate = (newItinerary) => {
    setDraft(newItinerary);
    setEditMode(true);
  };

  if (loading || !trip) {
    return (
      <Layout>
        <div className="max-w-page mx-auto w-full px-4 sm:px-8 py-16">
          {loading ? (
            <div role="status" className="flex items-center justify-center gap-3 text-text-muted">
              <Loader2 size={22} aria-hidden="true" className="animate-spin" />
              Loading your trip…
            </div>
          ) : (
            <div className={`${CARD} px-6 py-12 text-center`}>
              <p role="alert" className="font-display text-xl font-semibold text-text">
                {loaded.error === "offline" ? "This trip isn't saved on this device" : loaded.error}
              </p>
              <p className="mt-1 text-sm text-text-muted">
                {loaded.error === "offline"
                  ? "Nostosa can't be reached. Open the trip once while you're online and it'll be here next time."
                  : "It may have been deleted, or the link is wrong."}
              </p>
              <Button as={Link} to="/trips" icon={ArrowLeft} className="mt-6">
                Back to my trips
              </Button>
            </div>
          )}
        </div>
      </Layout>
    );
  }

  // The simple offline page: text only, nothing that needs the internet
  if (fromDevice) {
    return (
      <Layout>
        <OfflineTrip trip={trip} places={places} savedAt={loaded.savedAt} />
        <LatestBar status={fresh.status} onShow={showLatest} onRetry={fresh.ask} />
      </Layout>
    );
  }

  const days = itinerary?.days || [];
  const dayCount = days.length || trip.duration || 1;
  const placeName = trip.destination.split(",")[0].trim();
  const issues = closedStops(days, places, trip.startDate);
  const known = Object.values(places).filter(Boolean);
  const notes = notesDraft ?? trip.notes ?? "";
  const notesStatus = {
    idle: !accessOf(trip).isOwner ? "Only you see these notes. They save as you type." : "Saved with your trip as you type.",
    saving: "Saving…",
    saved: "Saved to your trip.",
    error: "Couldn't save your notes. Keep typing to try again.",
  }[notesState];
  const shared = Boolean(trip.shareId);
  const access = accessOf(trip);
  const inGroup = Boolean(access.group);
  const canChange = access.canEdit || access.canSuggest;
  // Everyone has Notes: the maker's are on the trip, anyone else's are their own
  // The album is for group trips (and one that left its group with photos in it)
  const tabs = TABS.filter((t) => t.id !== "photos" || trip.group || trip.albumCount > 0);
  const shownView = tabs.some((t) => t.id === view) ? view : "itinerary";

  const actionsCard = (
    <div className={`${CARD} p-4 sm:p-5`}>
      {renaming ? (
        <form onSubmit={saveTitle}>
          <label htmlFor="trip-title" className="block mb-1.5 text-[13px] font-semibold text-text-2">
            Trip name
          </label>
          <input
            id="trip-title"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            maxLength={120}
            autoFocus
            className="w-full h-11 rounded-field bg-bg border border-line px-3 text-text focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          {titleError && (
            <p role="alert" className="mt-1.5 text-[13px] text-coral-soft light:text-coral-deep">
              {titleError}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <Button type="submit" disabled={savingTitle} icon={Check} className="flex-1">
              {savingTitle ? "Saving…" : "Save name"}
            </Button>
            <Button variant="ghost" onClick={() => setRenaming(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {canChange && (
              <Button icon={access.canEdit ? PencilLine : Send} onClick={startEdit} disabled={editMode} className="flex-1">
                {access.canEdit ? "Edit itinerary" : "Suggest changes"}
              </Button>
            )}
            {access.isOwner && (
              <Button
                variant="secondary"
                icon={Share2}
                onClick={() => setShareOpen((v) => !v)}
                aria-expanded={shareOpen}
                aria-controls="share-panel"
                className="flex-1"
              >
                Share
              </Button>
            )}
          </div>
          {!canChange && (
            <p className="text-sm text-text-2">Only the group's leaders change this trip. You can look, and copy it from My trips.</p>
          )}
          {shareOpen && (
            <div id="share-panel" className="mt-4 pt-4 border-t border-line-soft">
              <ShareCard
                tripId={trip._id}
                shareId={trip.shareId}
                title={trip.title}
                onProfile={trip.showOnProfile}
                onChange={(shareId, showOnProfile) => setTrip({ ...trip, shareId: shareId || undefined, showOnProfile })}
              />
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-1 -ml-3 empty:hidden">
            {access.canEdit && (
              <Button variant="ghost" onClick={startRename}>
                Rename
              </Button>
            )}
            {access.isOwner && !inGroup && (
              <Button variant="ghost" icon={UsersRound} as={Link} to={`/groups/new?trip=${trip._id}`}>
                Plan with friends
              </Button>
            )}
            {access.isOwner && (
              <Button
                variant="ghost"
                icon={Trash2}
                onClick={() => setConfirmDelete(true)}
                className="hover:!text-coral-soft light:hover:!text-coral-deep"
              >
                Delete
              </Button>
            )}
          </div>

        </>
      )}
      <p role="status" className="mt-2 text-[13px] leading-snug empty:hidden">
        {statusMessage ? (
          <span className="font-semibold text-teal-soft light:text-teal-deep">{statusMessage}</span>
        ) : shared && !shareOpen && access.isOwner ? (
          <span className="inline-flex items-center gap-1.5 text-text-muted">
            <Link2 size={14} aria-hidden="true" />
            Shared: anyone with the link can view.
          </span>
        ) : null}
      </p>
    </div>
  );

  return (
    <Layout>
      <div className={`max-w-page mx-auto w-full px-4 sm:px-8 pt-6 sm:pt-8 ${editMode ? "pb-32" : "pb-28"}`}>
        <BackLink
          to="/trips"
          label="My trips"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-text-2 hover:text-text"
        >
          {(words) => (
            <>
              <ArrowLeft size={16} aria-hidden="true" />
              {words}
            </>
          )}
        </BackLink>

        <div className="mt-2 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 space-y-6">
            <ItineraryHero
              destination={trip.destination}
              title={trip.title || `${dayCount} days in ${placeName}`}
              dates={formatTripDates(trip.startDate, dayCount)}
              chips={[`${dayCount} ${dayCount === 1 ? "day" : "days"}`, ...tripChips(trip)]}
              summary={editMode ? null : itinerary?.summary}
            />

            {inGroup && (
              <TripGroupBar
                tripId={trip._id}
                version={`${trip.version || 0}.${suggested}`}
                access={access}
                onTrip={(t, msg) => {
                  setTrip(t);
                  if (msg) flash(msg);
                }}
              />
            )}

            <div className="lg:hidden">{actionsCard}</div>

            {editMode ? (
              <section aria-labelledby="editing-title">
                <h2 id="editing-title" className="font-display text-2xl font-semibold text-text">
                  {access.canSuggest ? "Suggesting changes" : "Editing itinerary"}
                </h2>
                <p className="mt-1 mb-5 text-sm text-text-2 max-w-[62ch]">
                  Change the dates, the length or anything in the plan, reorder with the arrows, or ask the AI to reshape it.{" "}
                  {access.canSuggest
                    ? "A leader sees what you changed and accepts it before anyone else does."
                    : "Nothing is saved until you press Save changes."}
                </p>
                <div className="space-y-6">
                  <TripBasics
                    start={draftStart}
                    onStart={setDraftStart}
                    days={draft?.days?.length || 0}
                    lastDay={draft?.days?.[draft.days.length - 1]}
                    onDays={(n) =>
                      setDraft((d) => {
                        const list = [...(d?.days || [])].slice(0, n);
                        while (list.length < n) list.push({ day: list.length + 1, theme: "New day", activities: [] });
                        return { ...d, days: list.map((day, i) => ({ ...day, day: i + 1 })) };
                      })
                    }
                  />
                  <ItineraryEditor itinerary={draft} onChange={setDraft} />
                </div>
              </section>
            ) : (
              <div>
                <Tabs tabs={tabs} value={shownView} onChange={setView} label="Trip views" />
                <div role="tabpanel" id="trip-panel" aria-labelledby={`tab-${shownView}`} className="pt-6">
                  {shownView === "itinerary" &&
                    (days.length > 0 ? (
                      <div className="space-y-4">
                        <StillChecking places={placesLoading} walks={walksLoading} tips={tipsWaiting.size > 0} />
                        <BeforeYouGo
                          issues={issues}
                          checked={known.filter((p) => p.status === "verified").length}
                          total={known.length}
                          onOpen={setOpenStop}
                          onAskAi={askAiToMove}
                        />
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
                            tips={stopTips}
                            checking={placesLoading}
                            tipsWaiting={tipsWaiting}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className={`${CARD} px-6 py-10 text-center`}>
                        <p className="font-display text-lg font-semibold text-text">No days yet</p>
                        <p className="mt-1 text-sm text-text-muted">{canChange ? "Edit the itinerary to add some." : "The leaders haven't added any."}</p>
                      </div>
                    ))}
                  {shownView === "timeline" && <ItineraryTimeline days={days} />}
                  {shownView === "packing" && !itinerary?.packingList?.length && access.canEdit && !editMode && (
                    <MakePackingList tripId={trip._id} onMade={(t) => setTrip(t)} />
                  )}
                  {shownView === "packing" &&
                    (trip.group ? (
                      <GroupPacking packingList={itinerary?.packingList || []} tripId={trip._id} />
                    ) : (
                      <PackingList packingList={itinerary?.packingList || []} storageKey={trip._id} />
                    ))}
                  {shownView === "photos" && <TripAlbum trip={trip} />}
                  {shownView === "notes" && (
                    <TripNotes value={notes} onChange={setNotesDraft} status={notesStatus} />
                  )}
                </div>
              </div>
            )}
          </div>

          <aside aria-label="Trip extras" className="min-w-0 space-y-5">
            <div className="hidden lg:block">{actionsCard}</div>

            {days.length > 0 && (
              <section ref={mapBox} className={`${CARD} overflow-hidden`}>
                <h3 className="flex items-center gap-2 px-5 pt-4 pb-3 font-display text-lg font-semibold text-text">
                  <MapPin size={18} aria-hidden="true" className="text-coral" />
                  Map
                </h3>
                <MapView
                  destination={trip.destination}
                  itinerary={days}
                  height={300}
                  focus={mapFocus}
                  onPins={setPins}
                  routes={routes}
                  places={places}
                />
              </section>
            )}

            <WeatherStrip city={trip.destination} startDate={trip.startDate} days={trip.duration} />
            {!editMode && <TravelTips tips={itinerary?.tips || itinerary?.travelTips || []} />}
          </aside>
        </div>
      </div>

      <PlannerChat
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        itinerary={editMode ? draft : itinerary}
        onItineraryUpdate={applyAiUpdate}
        formContext={formContext}
        draft={chatDraft}
      />

      {openStop && (
        <PlaceSheet stop={openStop} onClose={() => setOpenStop(null)} onShowOnMap={showOnMap} onAskAi={askAiToMove} onAsk={canChange ? askAi : undefined} />
      )}

      {/* Save bar while editing */}
      {editMode && (
        <div className="above-nav fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line shadow-float">
          <div className="max-w-page mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-2">
            <Button variant="ghost" icon={Sparkles} onClick={() => setChatOpen(true)} className="-ml-3">
              <span className="hidden sm:inline">Refine with AI</span>
              <span className="sm:hidden">AI</span>
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={cancelEdit}>
                Cancel
              </Button>
              <Button onClick={() => saveEdit()} disabled={saving} icon={access.canSuggest ? Send : Check}>
                {saving ? (access.canSuggest ? "Sending…" : "Saving…") : access.canSuggest ? "Send to leaders" : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {!editMode && !chatOpen && !confirmDelete && canChange && <AIPill onClick={() => setChatOpen(true)}>Refine with AI</AIPill>}

      {clash && (
        <ClashDialog
          clash={clash}
          onClose={() => setClash(null)}
          onTheirs={() => {
            setTrip(clash.trip);
            setClash(null);
            setEditMode(false);
            setDraft(null);
            flash("This is their version. Edit again to change it.");
          }}
          onMine={() => {
            const v = clash.trip?.version || 0;
            setClash(null);
            setBaseVersion(v);
            saveEdit(v);
          }}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4" onClick={() => setConfirmDelete(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            aria-describedby="delete-body"
            className="bg-surface border border-line rounded-[24px] shadow-float max-w-sm w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-title" className="font-display font-semibold text-xl text-text mb-2">
              Delete this trip?
            </h3>
            <p id="delete-body" className="text-sm text-text-2 mb-5">
              "{trip.title || placeName}" will be gone for good, along with its notes
              {shared ? " and its shared link" : ""}
              {inGroup ? `. It goes from ${access.group.name} for everyone too` : ""}.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirmDelete(false)} autoFocus>
                Keep it
              </Button>
              <Button
                onClick={handleDelete}
                disabled={deleting}
                icon={Trash2}
                className="!bg-coral !text-coral-ink"
              >
                {deleting ? "Deleting…" : "Delete trip"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
