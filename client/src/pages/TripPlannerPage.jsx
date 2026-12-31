import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookmarkCheck, Loader2, MapPin, Save, Sparkles } from "lucide-react";
import {
  generateTrip,
  saveTrip,
  suggestDestination,
  updateTrip,
} from "../services/tripService";
import Layout from "../components/Layout";
import { errorText, isOffline } from "../services/serverStatus";
import { usePullBlock } from "../utils/pullBlock";
import PlannerChat from "../components/PlannerChat";
import DestinationInput from "../components/DestinationInput";
import { focusFirst } from "../utils/formCheck";
import PackingList from "../components/PackingList";
import MapView from "../components/MapView";
import WeatherStrip from "../components/WeatherStrip";
import AIPill from "../components/itinerary/AIPill";
import DayCard from "../components/itinerary/DayCard";
import ItineraryHero from "../components/itinerary/ItineraryHero";
import PlanProgress from "../components/itinerary/PlanProgress";
import ItineraryTimeline from "../components/itinerary/ItineraryTimeline";
import { BeforeYouGo, PlaceSheet, StillChecking } from "../components/itinerary/PlaceInfo";
import usePlaceInfo from "../components/itinerary/usePlaceInfo";
import useStopTips from "../components/itinerary/useStopTips";
import useDayRoutes from "../components/itinerary/useDayRoutes";
import { closedStops, mergePins, moveRequest, placeLabel } from "../utils/places";
import TravelTips from "../components/itinerary/TravelTips";
import TripNotes from "../components/itinerary/TripNotes";
import { Button, Chip, DatePicker, DuskScene, Field, Input, Segmented, Tabs } from "../components/ui";
import {
  BUDGET_OPTIONS,
  INTERESTS,
  PACE_OPTIONS,
  TRAVELLER_OPTIONS,
  budgetLabel,
  paceLabel,
  travellersLabel,
} from "../utils/tripOptions";
import { isRealDestination } from "../utils/geocode";
import { recentPlans, rememberPlan } from "../utils/recentPlans";

const PLAN_OFFLINE = "You're offline. Planning a trip needs a connection. Your saved trips still open from My trips.";

// endDate = startDate + (duration - 1) days
const computeEndDate = (startDate, duration) => {
  if (!startDate) return null;
  const d = new Date(startDate);
  d.setDate(d.getDate() + (Number(duration) || 1) - 1);
  return d.toISOString().slice(0, 10);
};

// Today as "2026-12-20", in local time (the calendar greys out earlier days)
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// "2026-12-20" → a local date, so the day doesn't shift with the time zone
const localDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const formatDateRange = (startDate, duration) => {
  if (!startDate) return null;
  const start = localDate(startDate);
  const end = localDate(startDate);
  end.setDate(end.getDate() + (Number(duration) || 1) - 1);
  const day = { month: "short", day: "numeric" };
  const withYear = { ...day, year: "numeric" };
  if (start.getTime() === end.getTime()) return start.toLocaleDateString(undefined, withYear);
  return `${start.toLocaleDateString(undefined, day)} – ${end.toLocaleDateString(undefined, withYear)}`;
};

const SKIP_DISCARD_KEY = "nostosa:skipDiscardWarning";
// Notes typed before the trip is saved survive a page reload
const NOTES_DRAFT_KEY = "nostosa:planner-notes";
// The Planner's packing list is kept under this key until the trip is saved
const PREVIEW_PACKING = "preview";
const PACKING_KEYS = ["packing", "packing-custom", "packing-removed"];

const DESTINATION_INPUT =
  "w-full h-[52px] rounded-field bg-bg border border-line text-text text-base pl-11 pr-4 " +
  "placeholder:text-text-muted transition focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  "aria-[invalid=true]:border-coral aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-coral/25";

// "Did you mean" options are actions, styled like an unselected filter chip
const SUGGESTION_CHIP =
  "inline-flex items-center min-h-[44px] px-4 py-2 rounded-full border border-line bg-surface text-sm font-semibold text-text-2 hover:text-text hover:bg-raised transition";

const GROUP_LABEL = "block mb-2 text-[13px] font-semibold text-text-2";

export default function TripPlannerPage() {
  const [searchParams] = useSearchParams();

  const [formData, setFormData] = useState({
    destination: "",
    budget: "moderate",
    duration: 3,
    interests: [],
    travelStyle: "balanced",
    travellers: "",
    startDate: "",
  });

  const [itinerary, setItinerary] = useState(null);
  // The form choices the current itinerary was generated with. The hero chips
  // and Save use these, so editing the form afterwards doesn't mislabel it.
  const [planParams, setPlanParams] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [savedTripId, setSavedTripId] = useState(null);
  const [view, setView] = useState("itinerary");
  // The full name of a place picked from the destination dropdown ("Hyderabad,
  // Telangana, India"). It's known to be real, so Generate skips the checks.
  const [pickedPlace, setPickedPlace] = useState("");
  // The last trips planned or opened on this device: one tap fills the form
  const [recents, setRecents] = useState(recentPlans);
  const fillFromRecent = (p) => {
    setFormData((prev) => ({
      ...prev,
      destination: p.destination,
      duration: p.duration,
      budget: p.budget,
      travelStyle: p.travelStyle,
      travellers: p.travellers,
      interests: p.interests.filter((i) => INTERESTS.some((o) => o.value === i)),
    }));
    // It was planned before, so it's a real place: Generate skips the checks
    setPickedPlace(p.destination);
    setDestinationIssue(null);
    setError("");
  };

  // Notes: a draft in localStorage until the trip is saved, then saved to the
  // trip itself (changes after saving are saved automatically).
  const [notes, setNotes] = useState(() => localStorage.getItem(NOTES_DRAFT_KEY) || "");
  const [notesState, setNotesState] = useState("draft"); // draft | saving | saved | error
  const savedNotes = useRef("");

  // Place-validation state
  const [validating, setValidating] = useState(false);
  const [destinationIssue, setDestinationIssue] = useState(null);
  // { type: 'unknown' | 'ambiguous', suggestions: ["City, Country", ...] }
  // or { type: 'confirm', best, alternatives }

  // Chat
  const [chatOpen, setChatOpen] = useState(false);

  // Discard-confirm modal: holds the destination string to use if the user confirms.
  const [hasUnsavedItinerary, setHasUnsavedItinerary] = useState(false);
  // A reload would lose a plan that isn't saved or one being made: pull to
  // refresh asks first, and so does the browser (reload or closing the tab)
  usePullBlock(hasUnsavedItinerary || loading || validating, {
    body:
      loading || validating
        ? "Your trip is still being planned. If you reload, it stops and the plan is lost."
        : "Your trip isn't saved yet. If you reload, this plan and its progress will be lost.",
    unload: hasUnsavedItinerary || loading,
  });
  const [discardModal, setDiscardModal] = useState(null);
  // What was missing or wrong when Plan was pressed, per box (coral)
  const [missing, setMissing] = useState({});
  const [dontShowAgain, setDontShowAgain] = useState(false);

  useEffect(() => {
    const destination = searchParams.get("destination");
    const duration = searchParams.get("duration");
    const budget = searchParams.get("budget");
    // "Plan it again" on My trips also sends the old trip's other choices
    const pace = searchParams.get("pace");
    const travellers = searchParams.get("travellers");
    const interests = (searchParams.get("interests") || "").split(",").filter((i) => INTERESTS.some((o) => o.value === i));
    setFormData((prev) => ({
      ...prev,
      destination: destination || prev.destination,
      duration: duration ? Number(duration) : prev.duration,
      budget: budget || prev.budget,
      travelStyle: PACE_OPTIONS.some((o) => o.value === pace) ? pace : prev.travelStyle,
      travellers: TRAVELLER_OPTIONS.some((o) => o.value === travellers) ? travellers : prev.travellers,
      interests: interests.length ? interests : prev.interests,
    }));
  }, [searchParams]);

  // Make sure the page lands at the top — overrides any sticky-element scroll restoration
  // from the previous route (e.g. clicking through from a partially-scrolled feed).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Escape closes the discard dialog
  useEffect(() => {
    if (!discardModal) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setDiscardModal(null);
        setDontShowAgain(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [discardModal]);

  // Keep the notes draft until the trip is saved; after that, save changes to
  // the trip shortly after typing stops.
  useEffect(() => {
    if (!savedTripId) {
      if (notes) localStorage.setItem(NOTES_DRAFT_KEY, notes);
      else localStorage.removeItem(NOTES_DRAFT_KEY);
      return undefined;
    }
    if (notes === savedNotes.current) return undefined;
    const t = setTimeout(() => {
      setNotesState("saving");
      updateTrip(savedTripId, { notes })
        .then(() => {
          savedNotes.current = notes;
          setNotesState("saved");
        })
        .catch(() => setNotesState("error"));
    }, 800);
    return () => clearTimeout(t);
  }, [notes, savedTripId]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (e.target.name === "destination") setDestinationIssue(null);
  };

  const setField = (name, value) => setFormData((prev) => ({ ...prev, [name]: value }));

  const toggleInterest = (interest) => {
    setFormData((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter((i) => i !== interest)
        : [...prev.interests, interest],
    }));
  };

  const runGenerate = async (canonicalDestination) => {
    const params = {
      ...formData,
      destination: canonicalDestination || formData.destination,
    };
    setError("");
    setItinerary(null);
    setSavedMessage("");
    // Notes and the packing list belonged to the trip that was just saved
    // (both were copied to it); a new plan starts fresh
    if (savedTripId) {
      setNotes("");
      setNotesState("draft");
      PACKING_KEYS.forEach((k) => localStorage.removeItem(`nostosa:${k}:${PREVIEW_PACKING}`));
    }
    setSavedTripId(null);
    setHasUnsavedItinerary(false);
    setLoading(true);
    try {
      const data = await generateTrip(params);
      setItinerary(data.itinerary);
      setPlanParams(params);
      rememberPlan(params);
      setRecents(recentPlans());
      setView("itinerary");
      setHasUnsavedItinerary(true);
    } catch (err) {
      setError(errorText(err, "Failed to generate trip. Please try again.", PLAN_OFFLINE));
    } finally {
      setLoading(false);
    }
  };

  // Wraps runGenerate with the unsaved-discard confirmation when needed.
  const generateOrConfirm = (destinationToUse) => {
    if (
      hasUnsavedItinerary &&
      typeof window !== "undefined" &&
      localStorage.getItem(SKIP_DISCARD_KEY) !== "true"
    ) {
      setDiscardModal({ destinationToUse });
      return;
    }
    runGenerate(destinationToUse);
  };

  const confirmDiscard = () => {
    if (dontShowAgain && typeof window !== "undefined") {
      localStorage.setItem(SKIP_DISCARD_KEY, "true");
    }
    const dest = discardModal?.destinationToUse;
    setDiscardModal(null);
    setDontShowAgain(false);
    if (dest) runGenerate(dest);
  };

  const cancelDiscard = () => {
    setDiscardModal(null);
    setDontShowAgain(false);
  };

  const handleGenerate = async () => {
    const days = Number(formData.duration);
    const problems = {
      "planner-destination": !formData.destination.trim() ? "Where to? Type a place." : "",
      "planner-days": !Number.isInteger(days) || days < 1 || days > 30 ? "1 to 30 days." : "",
    };
    setMissing(problems);
    if (focusFirst(problems)) return;
    setError("");
    setDestinationIssue(null);
    // Without a connection nothing can be checked or planned: say so, rather
    // than calling the place unknown
    if (isOffline()) {
      setError(PLAN_OFFLINE);
      return;
    }

    // Picked from the dropdown: a known real place, so no need to check it
    if (pickedPlace && formData.destination === pickedPlace) {
      generateOrConfirm(pickedPlace);
      return;
    }

    setValidating(true);
    // Run Mapbox geocoding + AI "did you mean" check in parallel.
    // Mapbox catches real places fast and free; AI catches typos to OTHER real places (paros vs paris)
    // that Mapbox would happily resolve as-is.
    const [geo, aiCheck] = await Promise.all([
      isRealDestination(formData.destination),
      suggestDestination(formData.destination).catch((err) => ({
        isRealPlace: false,
        canonical: null,
        suggestions: [],
        failed: err,
      })),
    ]);
    setValidating(false);

    // The check itself got no answer (connection lost, server down): that says
    // nothing about the place
    if (!geo.valid && aiCheck.failed && !aiCheck.failed.response) {
      setError(errorText(aiCheck.failed, "", PLAN_OFFLINE));
      return;
    }

    const norm = (s) => s.toLowerCase().split(",")[0].trim();

    if (!geo.valid) {
      // Mapbox can miss a place (or be unavailable). If the AI says it's real
      // and its name matches what was typed, go ahead rather than suggesting
      // the same name back, which would loop.
      if (aiCheck.isRealPlace && aiCheck.canonical && norm(aiCheck.canonical) === norm(formData.destination)) {
        generateOrConfirm(aiCheck.canonical);
        return;
      }
      if (aiCheck.isRealPlace && aiCheck.canonical) {
        setDestinationIssue({ type: "ambiguous", suggestions: [aiCheck.canonical] });
      } else {
        setDestinationIssue({ type: "unknown", suggestions: aiCheck.suggestions || [] });
      }
      return;
    }

    const mapboxBest = geo.matches[0]?.name || formData.destination;

    // If the user's typed input matches Mapbox's top result (case-insensitive prefix),
    // they got what they asked for — skip the confirmation panel entirely.
    const userInput = formData.destination.trim().toLowerCase();
    const bestNorm = norm(mapboxBest);
    const isExactMatch =
      userInput === bestNorm ||
      userInput === mapboxBest.toLowerCase() ||
      bestNorm.startsWith(userInput) ||
      userInput.startsWith(bestNorm);

    if (isExactMatch) {
      generateOrConfirm(mapboxBest);
      return;
    }

    // Build a "did you mean" list — AI alternatives + secondary Mapbox matches.
    const aiAlternatives = (aiCheck.suggestions || []).filter(
      (s) => norm(s) !== bestNorm,
    );
    const mapboxAlternatives = geo.matches
      .slice(1, 3)
      .map((m) => m.name)
      .filter((s) => norm(s) !== bestNorm);
    const seen = new Set();
    const alternatives = [...aiAlternatives.slice(0, 2), ...mapboxAlternatives]
      .filter((s) => {
        const k = norm(s);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 3);

    if (alternatives.length > 0) {
      setDestinationIssue({
        type: "confirm",
        best: mapboxBest,
        alternatives,
      });
      return;
    }

    generateOrConfirm(mapboxBest);
  };

  const acceptSuggestion = (suggestion) => {
    setFormData((prev) => ({ ...prev, destination: suggestion }));
    setDestinationIssue(null);
  };

  const handleSave = async () => {
    if (!itinerary) return;
    const p = planParams || formData;
    setSaving(true);
    setSavedMessage("");
    try {
      const data = await saveTrip({
        title: `Trip to ${itinerary.destination}`,
        destination: itinerary.destination,
        budget: p.budget,
        duration: p.duration,
        interests: p.interests,
        travelStyle: p.travelStyle,
        travellers: p.travellers,
        startDate: p.startDate || null,
        endDate: computeEndDate(p.startDate, p.duration),
        generatedItinerary: itinerary,
        notes,
        stopTips: Object.values(stopTips),
      });
      const id = data?.trip?._id || null;
      // Carry the Planner's packing ticks and own items over to the saved trip
      if (id) {
        PACKING_KEYS.forEach((k) => {
          const v = localStorage.getItem(`nostosa:${k}:${PREVIEW_PACKING}`);
          if (v !== null) localStorage.setItem(`nostosa:${k}:${id}`, v);
        });
      }
      savedNotes.current = notes;
      localStorage.removeItem(NOTES_DRAFT_KEY);
      setNotesState("saved");
      setSavedTripId(id);
      setSavedMessage("Trip saved to your collection.");
      setHasUnsavedItinerary(false);
    } catch (err) {
      setError(errorText(err, "Failed to save trip.", "You're offline. Connect to the internet to save this trip."));
    } finally {
      setSaving(false);
    }
  };

  const formContext = useMemo(
    () => ({
      destination: formData.destination,
      duration: formData.duration,
      budget: formData.budget,
      travelStyle: formData.travelStyle,
      travellers: formData.travellers,
      interests: formData.interests,
    }),
    [formData],
  );

  const handleChatItineraryUpdate = (newItinerary) => {
    setItinerary(newItinerary);
    setSavedMessage("");
    // The refined version isn't saved yet; its notes go with the next save
    setSavedTripId(null);
    setNotesState("draft");
    setHasUnsavedItinerary(true);
  };

  const handleChatSuggestDestination = (dest) => {
    setFormData((prev) => ({ ...prev, destination: dest }));
    setDestinationIssue(null);
  };

  const busy = loading || validating;

  // ---- Result pieces ----
  const plan = planParams || formData;
  const dayCount = itinerary?.days?.length || Number(plan.duration) || 1;
  const placeName = itinerary ? itinerary.destination.split(",")[0].trim() : "";

  // Place info before the trip is saved (hours, checks, the walks), as on a
  // saved trip; asked again when the plan's places or dates change
  const preview = useMemo(() => {
    if (!itinerary?.destination) return null;
    const days = (itinerary.days || []).map((d) => ({
      activities: (d.activities || []).map((a) => ({ place: typeof a.place === "string" ? a.place : undefined, title: a.title || "" })),
    }));
    const labels = (itinerary.days || []).flatMap((d) => (d.activities || []).map(placeLabel)).filter(Boolean);
    return {
      key: `${itinerary.destination}|${plan.startDate || ""}|${labels.join("|")}`,
      plan: { destination: itinerary.destination, startDate: plan.startDate || null, days },
    };
  }, [itinerary, plan.startDate]);
  const { places, loading: placesLoading } = usePlaceInfo({ plan: preview?.plan, key: preview?.key });
  // Tips for stops with no place info, as on a saved trip; saving sends them along
  const tipPlan = useMemo(
    () =>
      itinerary?.destination
        ? {
            destination: itinerary.destination,
            days: (itinerary.days || []).map((d) => ({
              theme: d.theme || "",
              activities: (d.activities || []).map((a) => ({ title: a.title || "", description: a.description || "" })),
            })),
          }
        : null,
    [itinerary],
  );
  const { tips: stopTips, waiting: tipsWaiting } = useStopTips({ plan: tipPlan, days: itinerary?.days, places, enabled: Boolean(tipPlan) });
  const [openStop, setOpenStop] = useState(null); // { activity, info, dayIndex, iso, tip } in the place card
  const [chatDraft, setChatDraft] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const mapBox = useRef(null);
  const [pins, setPins] = useState(null);
  const routePins = useMemo(() => pins && mergePins(pins, places), [pins, places]);
  const { routes, loading: walksLoading } = useDayRoutes(itinerary?.days, routePins);
  const issues = closedStops(itinerary?.days || [], places, plan.startDate || null);
  const known = Object.values(places).filter(Boolean);
  // "Ask the AI to move it": the request is typed into the chat, ready to send
  const askAiToMove = (stop) => {
    setOpenStop(null);
    setChatDraft({ id: Date.now(), text: moveRequest(stop) });
    setChatOpen(true);
  };
  // A stop card's "Ask the AI": the question is typed into the chat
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
  const heroChips = itinerary
    ? [
        `${budgetLabel(plan.budget)} budget`,
        `${paceLabel(plan.travelStyle)} pace`,
        travellersLabel(plan.travellers),
        ...plan.interests,
      ].filter(Boolean)
    : [];

  const tabs = [
    { id: "itinerary", label: "Itinerary", panelId: "planner-panel" },
    { id: "timeline", label: "Timeline", panelId: "planner-panel" },
    { id: "packing", label: "Packing list", panelId: "planner-panel" },
    { id: "notes", label: "Notes", panelId: "planner-panel" },
  ];
  const notesStatus = {
    draft: savedTripId ? "" : "Saved with the trip when you save it.",
    saving: "Saving…",
    saved: "Saved to your trip.",
    error: "Couldn't save your notes. Keep typing to try again.",
  }[notesState];
  const activeView = tabs.some((t) => t.id === view) ? view : "itinerary";

  const saveCard = (
    <div className="rounded-card bg-surface border border-line-soft p-4 sm:p-5">
      <div className="flex flex-wrap gap-2">
        {savedTripId ? (
          <>
            <Button as={Link} to={`/trips/${savedTripId}`} iconRight={ArrowRight} className="flex-1">
              Open trip
            </Button>
            <Button as={Link} to="/trips" variant="secondary" className="flex-1">
              My trips
            </Button>
          </>
        ) : (
          <>
            <Button onClick={handleSave} disabled={saving} icon={Save} className="flex-1">
              {saving ? "Saving…" : "Save trip"}
            </Button>
            <Button as={Link} to="/trips" variant="secondary" className="flex-1">
              My trips
            </Button>
          </>
        )}
      </div>
      <p role="status" className="mt-3 text-[13px] leading-snug">
        {savedMessage ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-teal-soft light:text-teal-deep">
            <BookmarkCheck size={16} aria-hidden="true" />
            {savedMessage}
          </span>
        ) : (
          <span className="text-text-muted">
            Not saved yet. Save it to edit the plan, share it and keep it.
          </span>
        )}
      </p>
    </div>
  );

  return (
    <Layout>
      <div className="max-w-page mx-auto w-full px-4 sm:px-8 pt-8 sm:pt-10 pb-28">
        {/* Page header */}
        <header>
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold leading-tight text-text">
            Plan a trip
          </h1>
          <p className="mt-2 text-text-2 max-w-[62ch]">
            Tell us where you're headed and how you like to travel. The AI drafts a day-by-day plan you can refine by chatting.
          </p>
        </header>

        {/* Form band. Not a Card: Card clips overflow, which would cut off the destination dropdown. */}
        <form
          aria-label="Trip details"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) handleGenerate();
          }}
          className="mt-6 rounded-card bg-surface border border-line p-4 sm:p-6"
        >
          {/* Row 1: destination, days, start date, travelling as, generate */}
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.55fr)_minmax(0,1fr)_minmax(0,1.7fr)_auto] gap-3 lg:items-end">
            <Field label="Destination" id="planner-destination" error={missing["planner-destination"]} className="col-span-2 lg:col-span-1">
              <div className="relative">
                <MapPin
                  size={18}
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-coral"
                />
                <DestinationInput
                  id="planner-destination"
                  value={formData.destination}
                  onChange={(v) => {
                    setFormData((p) => ({ ...p, destination: v }));
                    if (destinationIssue) setDestinationIssue(null);
                    if (missing["planner-destination"] && v.trim()) setMissing((m) => ({ ...m, "planner-destination": "" }));
                  }}
                  invalid={Boolean(missing["planner-destination"])}
                  onSelect={(place) => setPickedPlace(place.name)}
                  placeholder="Tokyo, Paris, Bali…"
                  inputClassName={DESTINATION_INPUT}
                />
              </div>
            </Field>
            <Field label="Days" id="planner-days" error={missing["planner-days"]}>
              <Input
                id="planner-days"
                type="number"
                name="duration"
                value={formData.duration}
                onChange={(e) => {
                  handleChange(e);
                  if (missing["planner-days"]) setMissing((m) => ({ ...m, "planner-days": "" }));
                }}
                aria-invalid={Boolean(missing["planner-days"])}
                min={1}
                max={30}
              />
            </Field>
            <Field label="Start date" optional id="planner-start">
              <DatePicker
                id="planner-start"
                value={formData.startDate}
                onChange={(v) => setField("startDate", v)}
                min={todayISO()}
                placeholder="Pick a date"
                dialogLabel="Choose a start date"
              />
            </Field>
            <div className="col-span-2 lg:col-span-1">
              <span aria-hidden="true" className={`${GROUP_LABEL} !mb-1.5`}>
                Travelling as <span className="font-normal text-text-muted">(optional)</span>
              </span>
              <Segmented
                label="Travelling as (optional)"
                options={TRAVELLER_OPTIONS}
                value={formData.travellers}
                // Clicking the selected option again clears it (it's optional)
                onChange={(v) => setField("travellers", formData.travellers === v ? "" : v)}
              />
            </div>
            <Button
              type="submit"
              size="lg"
              shape="field"
              icon={busy ? Loader2 : Sparkles}
              disabled={busy}
              className={`col-span-2 lg:col-span-1 ${busy ? "[&>svg]:animate-spin" : ""}`}
            >
              {validating ? "Checking…" : loading ? "Generating…" : "Generate trip"}
            </Button>
          </div>

          {/* Right under the button, so it's seen on a phone */}
          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-coral-soft light:text-coral-deep">
              {error}
            </p>
          )}

          {/* Recent trips: tap one to fill the form with what was picked */}
          {recents.length > 0 && (
            <div className="mt-4">
              <p id="planner-recent-label" className={GROUP_LABEL}>Trips you've planned before</p>
              <div role="group" aria-labelledby="planner-recent-label" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {recents.map((p) => {
                  const on =
                    formData.destination === p.destination &&
                    Number(formData.duration) === p.duration &&
                    formData.budget === p.budget &&
                    formData.travelStyle === p.travelStyle;
                  return (
                    <button
                      key={p.destination}
                      type="button"
                      aria-pressed={on}
                      onClick={() => fillFromRecent(p)}
                      className={`min-h-[44px] shrink-0 rounded-field border px-3.5 py-2 text-left transition hover:border-accent ${on ? "border-accent bg-accent/[0.08]" : "border-line bg-bg"}`}
                    >
                      <span className="block max-w-[220px] truncate text-sm font-semibold text-text">{p.destination}</span>
                      <span className="block text-[12px] text-text-muted">
                        {p.duration} {p.duration === 1 ? "day" : "days"} · {budgetLabel(p.budget)} · {paceLabel(p.travelStyle)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 2: budget, pace, interests */}
          <div className="mt-5 pt-5 border-t border-line-soft flex flex-wrap gap-x-8 gap-y-5">
            <div role="group" aria-labelledby="planner-budget-label">
              <span id="planner-budget-label" className={GROUP_LABEL}>Budget</span>
              <div className="flex flex-wrap gap-2">
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = formData.budget === opt.value;
                  return (
                    <Chip
                      key={opt.value}
                      variant="filter"
                      selectedLook="tint"
                      color={selected ? "amber" : undefined}
                      selected={selected}
                      onClick={() => setField("budget", opt.value)}
                      title={opt.helper}
                    >
                      {opt.label}
                    </Chip>
                  );
                })}
              </div>
            </div>

            <div role="group" aria-labelledby="planner-pace-label">
              <span id="planner-pace-label" className={GROUP_LABEL}>Pace</span>
              <div className="flex flex-wrap gap-2">
                {PACE_OPTIONS.map((opt) => {
                  const selected = formData.travelStyle === opt.value;
                  return (
                    <Chip
                      key={opt.value}
                      variant="filter"
                      selectedLook="tint"
                      color={selected ? "sky" : undefined}
                      selected={selected}
                      onClick={() => setField("travelStyle", opt.value)}
                    >
                      {opt.label}
                    </Chip>
                  );
                })}
              </div>
            </div>

            <div role="group" aria-labelledby="planner-interests-label">
              <span id="planner-interests-label" className={GROUP_LABEL}>
                Interests <span className="font-normal text-text-muted">(pick any)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map(({ value, color }) => (
                  <Chip
                    key={value}
                    variant="filter"
                    selectedLook="tint"
                    color={color}
                    selected={formData.interests.includes(value)}
                    onClick={() => toggleInterest(value)}
                  >
                    {value}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          {/* Destination validation feedback */}
          {destinationIssue && destinationIssue.type === "confirm" && (
            <div className="mt-5 rounded-field bg-raised/60 border border-line p-4">
              <p className="text-sm text-text">
                Best match: <strong className="font-semibold">{destinationIssue.best}</strong>
              </p>
              <p className="mt-3 mb-2 text-[13px] text-text-muted">Or did you mean…</p>
              <div className="flex flex-wrap items-center gap-2">
                {destinationIssue.alternatives.map((s) => (
                  <button key={s} type="button" onClick={() => acceptSuggestion(s)} className={SUGGESTION_CHIP}>
                    {s}
                  </button>
                ))}
                <Button
                  icon={Sparkles}
                  className="sm:ml-auto"
                  onClick={() => {
                    const dest = destinationIssue.best;
                    setDestinationIssue(null);
                    generateOrConfirm(dest);
                  }}
                >
                  Generate for {destinationIssue.best.split(",")[0]}
                </Button>
              </div>
            </div>
          )}

          {destinationIssue && destinationIssue.type !== "confirm" && (
            <div role="alert" className="mt-5 rounded-field bg-coral/[0.12] border border-coral/40 p-4">
              <p className="text-sm font-semibold text-coral-soft light:text-coral-deep">
                Hmm, I couldn't find "{formData.destination}".
              </p>
              {destinationIssue.suggestions?.length > 0 ? (
                <>
                  <p className="mt-1 mb-2 text-[13px] text-text-2">Did you mean…</p>
                  <div className="flex flex-wrap gap-2">
                    {destinationIssue.suggestions.map((s) => (
                      <button key={s} type="button" onClick={() => acceptSuggestion(s)} className={SUGGESTION_CHIP}>
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-2">
                  Try a real city or country name, or
                  <Button variant="secondary" size="sm" icon={Sparkles} onClick={() => setChatOpen(true)}>
                    Ask the AI
                  </Button>
                </p>
              )}
            </div>
          )}

        </form>

        {/* Empty state */}
        {!itinerary && !loading && (
          <div className="mt-8 rounded-card border border-line overflow-hidden">
            <div className="relative h-40 sm:h-56 lg:h-64">
              <DuskScene />
            </div>
            <div className="bg-bg px-6 pt-2 pb-10 text-center">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-text">
                Your itinerary will appear here
              </h2>
              <p className="mt-2 text-sm text-text-2 max-w-[52ch] mx-auto">
                Fill in the form above, or{" "}
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="font-semibold text-amber-soft light:text-amber-deep underline-offset-2 hover:underline"
                >
                  ask the AI
                </button>{" "}
                to brainstorm a destination first.
              </p>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && <PlanProgress />}

        {/* Result */}
        {itinerary && !loading && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start">
            <div className="min-w-0 space-y-6">
              <ItineraryHero
                destination={itinerary.destination}
                title={`${dayCount} ${dayCount === 1 ? "day" : "days"} in ${placeName}`}
                dates={formatDateRange(plan.startDate, dayCount)}
                chips={heroChips}
                summary={itinerary.summary}
              />

              <div className="lg:hidden">{saveCard}</div>

              <div>
                <Tabs tabs={tabs} value={activeView} onChange={setView} label="Itinerary views" />
                <div
                  role="tabpanel"
                  id="planner-panel"
                  aria-labelledby={`tab-${activeView}`}
                  className="pt-6"
                >
                  {activeView === "itinerary" && (
                    <div className="space-y-4">
                      <StillChecking places={placesLoading} walks={walksLoading} tips={tipsWaiting.size > 0} />
                      <BeforeYouGo
                        issues={issues}
                        checked={known.filter((p) => p.status === "verified").length}
                        total={known.length}
                        onOpen={setOpenStop}
                        onAskAi={askAiToMove}
                      />
                      {itinerary.days?.map((day, i) => (
                        <DayCard
                          key={day.day ?? i}
                          day={day}
                          index={i}
                          destination={itinerary.destination}
                          defaultExpanded={i < 2}
                          places={places}
                          startDate={plan.startDate || null}
                          onOpenPlace={setOpenStop}
                          route={routes[i]}
                          tips={stopTips}
                          checking={placesLoading}
                          tipsWaiting={tipsWaiting}
                        />
                      ))}
                    </div>
                  )}
                  {activeView === "timeline" && <ItineraryTimeline days={itinerary.days || []} />}
                  {activeView === "packing" && (
                    <PackingList packingList={itinerary.packingList || []} storageKey={PREVIEW_PACKING} />
                  )}
                  {activeView === "notes" && (
                    <TripNotes value={notes} onChange={setNotes} status={notesStatus} />
                  )}
                </div>
              </div>
            </div>

            <aside aria-label="Trip extras" className="min-w-0 space-y-5">
              <div className="hidden lg:block">{saveCard}</div>

              <section ref={mapBox} className="rounded-card bg-surface border border-line-soft overflow-hidden">
                <h3 className="flex items-center gap-2 px-5 pt-4 pb-3 font-display text-lg font-semibold text-text">
                  <MapPin size={18} aria-hidden="true" className="text-coral" />
                  Map
                </h3>
                <MapView
                  destination={itinerary.destination}
                  itinerary={itinerary.days || []}
                  height={300}
                  focus={mapFocus}
                  onPins={setPins}
                  routes={routes}
                  places={places}
                />
              </section>

              <WeatherStrip city={itinerary.destination} startDate={plan.startDate} days={dayCount} />
              <TravelTips tips={itinerary.tips || []} />
            </aside>
          </div>
        )}
      </div>

      {/* AI chat: a single floating popup at all viewport sizes */}
      <PlannerChat
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        itinerary={itinerary}
        onItineraryUpdate={handleChatItineraryUpdate}
        onSuggestDestination={handleChatSuggestDestination}
        formContext={formContext}
        draft={chatDraft}
      />
      {openStop && (
        <PlaceSheet stop={openStop} onClose={() => setOpenStop(null)} onShowOnMap={showOnMap} onAskAi={askAiToMove} onAsk={askAi} />
      )}

      {/* Discard-unsaved-itinerary dialog */}
      {discardModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          onClick={cancelDiscard}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-title"
            className="bg-surface border border-line rounded-[24px] shadow-float max-w-sm w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="discard-title" className="font-display font-semibold text-xl text-text mb-2">
              Replace your current itinerary?
            </h3>
            <p className="text-sm text-text-2 mb-4">
              You have an unsaved itinerary. Generating a new one will replace it. Save it first if you want to keep it.
            </p>

            <label className="flex items-center gap-3 min-h-[44px] text-sm text-text-2 mb-4 cursor-pointer">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="w-[18px] h-[18px] accent-amber"
              />
              Don't ask me again
            </label>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={cancelDiscard} autoFocus>
                Cancel
              </Button>
              <Button onClick={confirmDiscard}>Replace itinerary</Button>
            </div>
          </div>
        </div>
      )}

      {!chatOpen && (
        <AIPill onClick={() => setChatOpen(true)}>
          {itinerary ? "Refine with AI" : "Ask the AI"}
        </AIPill>
      )}
    </Layout>
  );
}
