const Trip = require("../models/Trip");
const Group = require("../models/Group");
const TripChange = require("../models/TripChange");
const TripSuggestion = require("../models/TripSuggestion");
const TripNote = require("../models/TripNote");
const User = require("../models/User");
const PackItem = require("../models/PackItem");
const TripPhoto = require("../models/TripPhoto");
const { notify } = require("../utils/groups");
const OpenAI = require("openai");
const { tripAccess, tripFor } = require("../utils/tripAccess");
const { describeChanges } = require("../utils/tripChanges");
const { logTripChange } = require("../utils/tripLog");
const { getPins } = require("./geoController");
const { sendTripPlaces } = require("./placeController");
const { sendWeather } = require("./weatherController");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Models — cheap one for low-stakes typo correction, stronger one for actual content generation.
const SMART_MODEL = "gpt-4o";

// "Travelling as" options from the planner; anything else is ignored.
const TRAVELLERS = { solo: "Solo traveller", couple: "A couple", friends: "A group of friends", family: "A family (may include kids)" };
const CHEAP_MODEL = "gpt-4o-mini";

// @desc    Generate a trip itinerary using AI
// @route   POST /api/trips/generate
// @access  Private
const generateTrip = async (req, res) => {
  try {
    const { destination, budget, duration, interests, travelStyle, travellers } = req.body;
    const travellersLine = TRAVELLERS[travellers]
      ? `
Travelling as: ${TRAVELLERS[travellers]}. Suit activities, pacing, dining and stays to who is going.`
      : "";

    if (!destination || !budget || !duration) {
      return res.status(400).json({
        message: "Destination, budget, and duration are required",
      });
    }

    const prompt = `
You are an expert travel planner. Create a detailed day-by-day travel itinerary based on the following:

Destination: ${destination}
Trip Duration: ${duration} days
Budget Level: ${budget} (options: budget, moderate, luxury)
Interests: ${interests?.join(", ") || "general sightseeing"}
Travel Style: ${travelStyle || "balanced"}${travellersLine}

Return ONLY a valid JSON object in exactly this format, no extra text, no markdown:
{
  "destination": "string",
  "duration": number,
  "budget": "string",
  "travelStyle": "string",
  "summary": "2-3 sentence overview of the trip",
  "tips": ["tip1", "tip2", "tip3"],
  "packingList": [
    { "category": "Essentials", "items": ["Passport", "Phone charger"] },
    { "category": "Clothing", "items": ["..."] },
    { "category": "Weather-specific", "items": ["..."] }
  ],
  "days": [
    {
      "day": 1,
      "theme": "short theme for the day",
      "activities": [
        { "time": "Morning", "title": "Activity name", "description": "What to do and why it's great", "place": "Statue of Liberty", "imageQuery": "Statue of Liberty" },
        { "time": "Afternoon", "title": "Activity name", "description": "What to do and why it's great", "place": "", "imageQuery": "..." },
        { "time": "Evening", "title": "Activity name", "description": "What to do and why it's great", "place": "Times Square", "imageQuery": "Times Square at night" }
      ]
    }
  ]
}

CRITICAL — number of days: The "days" array MUST contain EXACTLY ${duration} day objects, numbered "day": 1 through "day": ${duration}. Never return fewer or more days. Each day needs 3-4 activities.

For place: the specific, real-world location that can be pinned on a map (e.g. "Statue of Liberty", "Louvre Museum", "Shibuya Crossing"). Use an EMPTY string "" when the activity is NOT a specific mappable spot (e.g. "lunch at a local café", "free morning to relax", "wander the old town"). Only concrete, named landmarks/venues get a value.

For imageQuery: a 2-4 word photo-search phrase for a beautiful, recognizable view of that place (e.g. "Sensoji Temple", "Shibuya Crossing at night", "Amalfi Coast view"). Prefer scenic landmark/skyline/nature phrasing. Avoid generic words like "restaurant" or "lunch" alone.

For packingList: 3-5 categories tailored to the destination, season, and planned activities. Keep items short. Always include this field.
`;

    const response = await openai.chat.completions.create({
      model: SMART_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.45,
      response_format: { type: "json_object" },
    });

    const rawText = response.choices[0].message.content.trim();
    const itinerary = JSON.parse(rawText);

    res.status(200).json({
      message: "Trip generated successfully",
      itinerary,
    });
  } catch (error) {
    console.error("generateTrip error:", error);

    if (error instanceof SyntaxError) {
      return res
        .status(500)
        .json({ message: "AI returned invalid format, please try again" });
    }

    res.status(500).json({ message: "Server error generating trip" });
  }
};

// @desc    Suggest real destinations from a possibly-typo'd input.
// @route   POST /api/trips/suggest-destination
// @access  Private
// Uses gpt-4o-mini as a "did you mean" oracle. Cheap (~50–150 output tokens).
const suggestDestination = async (req, res) => {
  try {
    const { input } = req.body;
    if (!input || !input.trim()) {
      return res.status(400).json({ message: "Input is required" });
    }

    const prompt = `The user typed "${input}" as a travel destination. Help validate it.

Reply ONLY with this JSON:
{
  "isRealPlace": boolean,
  "canonical": "string or null — the canonical 'City, Country' if input is real, otherwise null",
  "suggestions": ["City, Country", "City, Country", ...]
}

Rules:
- If the input is a clearly correctly-spelled, well-known travel destination (e.g. "paris", "tokyo", "barcelona", "rome", "bali", "london"), set isRealPlace=true, put the canonical 'City, Country' in canonical, and leave suggestions as []. Do NOT suggest alternatives in this case.
- Only populate suggestions when the input has a clear misspelling or typo (off by 1-3 letters from a famous place — e.g. "tokio" → "Tokyo, Japan"; "barcalona" → "Barcelona, Spain"; "prauge" → "Prague, Czechia"). The misspelled version should NOT itself be a different famous destination.
- Be conservative: if there's any reasonable chance the user typed exactly what they meant, do NOT suggest alternatives.
- If the input is gibberish or not a place, set isRealPlace=false and provide up to 4 best guesses.`;

    const response = await openai.chat.completions.create({
      model: CHEAP_MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      response_format: { type: "json_object" },
      max_tokens: 200,
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    res.status(200).json(parsed);
  } catch (error) {
    console.error("suggestDestination error:", error);
    res
      .status(500)
      .json({ message: "Failed to validate destination", suggestions: [] });
  }
};

// The AI sometimes sends back a changed plan without the parts it didn't
// touch (the packing list most often, which then vanished from the trip).
// Whatever it left out or emptied comes back from the plan it was given.
const KEPT = ["packingList", "tips", "summary", "destination", "budget", "travelStyle"];
function keepWhatWasLeftOut(updated, before) {
  if (!updated || typeof updated !== "object" || Array.isArray(updated)) return null;
  if (!before || typeof before !== "object") return updated;
  const out = { ...updated };
  for (const key of KEPT) {
    const now = out[key];
    const gone = now === undefined || now === null || now === "" || (Array.isArray(now) && now.length === 0);
    const had = before[key];
    if (gone && had !== undefined && had !== null && !(Array.isArray(had) && had.length === 0)) out[key] = had;
  }
  return out;
}

// A packing list from the AI: [{ category, items: [text] }], tidied and capped
function cleanPackingList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && typeof c.category === "string" && Array.isArray(c.items))
    .slice(0, 6)
    .map((c) => ({
      category: c.category.trim().slice(0, 40),
      items: [...new Set(c.items.filter((i) => typeof i === "string").map((i) => i.trim().slice(0, 80)).filter(Boolean))].slice(0, 12),
    }))
    .filter((c) => c.category && c.items.length);
}

// @desc    Make a packing list for a saved trip that has none (older trips,
//          or one the AI chat dropped it from). Editors only.
// @route   POST /api/trips/:id/packing-list
const makePackingList = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    const access = await tripAccess(trip, req.user.id);
    if (!access) return res.status(403).json({ message: "Not authorized" });
    if (!access.canEdit) return res.status(403).json({ message: "Only the people who can edit this trip can make its packing list." });
    const plan = trip.generatedItinerary || {};
    if (cleanPackingList(plan.packingList).length) {
      return res.status(409).json({ message: "This trip already has a packing list.", trip: await withOwnNotes(tripFor(trip, access), req.user.id) });
    }
    const days = (plan.days || []).slice(0, 21).map((d, i) => `Day ${i + 1}: ${d.theme || ""} (${(d.activities || []).map((a) => a.title).filter(Boolean).slice(0, 6).join(", ")})`);
    const when = trip.startDate ? new Date(trip.startDate).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "dates not set";
    const response = await openai.chat.completions.create({
      model: CHEAP_MODEL,
      temperature: 0.4,
      max_tokens: 900,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You write packing lists for trips. Reply ONLY in JSON: { "packingList": [{ "category": "Clothing", "items": ["Light rain jacket", "..."] }] }.
3-5 categories tailored to the destination, the season and the planned activities, 4-10 short items each. No explanations.`,
        },
        {
          role: "user",
          content: [
            `Destination: ${trip.destination}`,
            `Length: ${trip.duration} days, ${when}`,
            `Budget: ${trip.budget}; pace: ${trip.travelStyle || "balanced"}`,
            trip.travellers ? `Travelling as: ${TRAVELLERS[trip.travellers] || trip.travellers}` : "",
            trip.interests?.length ? `Interests: ${trip.interests.join(", ")}` : "",
            days.length ? `Plan:\n${days.join("\n")}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
    });
    const packingList = cleanPackingList(JSON.parse(response.choices[0].message.content).packingList);
    if (!packingList.length) return res.status(502).json({ message: "The AI didn't come back with a list. Try again." });
    trip.generatedItinerary = { ...plan, packingList };
    trip.markModified("generatedItinerary");
    trip.version = (trip.version || 0) + 1;
    trip.editedBy = req.user.id;
    const saved = await trip.save();
    await logTripChange(saved, req.user.id, ["Made a packing list"]);
    res.json({ trip: await withOwnNotes(tripFor(saved, access), req.user.id) });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Trip not found" });
    console.error("makePackingList error:", error.message);
    res.status(500).json({ message: error instanceof SyntaxError ? "The AI's answer was garbled. Try again." : "Couldn't make the packing list." });
  }
};

// A stop's key in trip.stopTips: its day (from 0) and its title
const tipKey = (day, title) => `${day}|${String(title || "").trim().toLowerCase()}`;
const MAX_TIPS = 300; // kept per trip; old ones (from titles since changed) drop off first

// Tips sent with a new trip (made by the Planner before saving): only for
// stops in its plan, each once, cut to the usual lengths.
function cleanStopTips(list, days) {
  if (!Array.isArray(list) || !Array.isArray(days)) return [];
  const keys = new Set(
    days.flatMap((d, day) => (Array.isArray(d?.activities) ? d.activities : []).filter((a) => String(a?.title || "").trim()).map((a) => tipKey(day, a.title))),
  );
  const seen = new Set();
  return list
    .slice(0, MAX_TIPS)
    .map((t) => ({
      key: typeof t?.key === "string" ? t.key : "",
      tip: typeof t?.tip === "string" ? t.tip.trim().slice(0, 140) : "",
      ask: typeof t?.ask === "string" ? t.ask.trim().slice(0, 100) : "",
    }))
    .filter((t) => t.tip && keys.has(t.key) && !seen.has(t.key) && seen.add(t.key));
}

// The stops asked for that are really in the plan, each once, at most 40 a
// time: Map key → { day, activity }. skip: keys that already have a line.
function stopsWanted(stops, days, skip = new Set()) {
  const wanted = new Map();
  for (const s of Array.isArray(stops) ? stops.slice(0, 80) : []) {
    const day = Number(s?.day);
    const title = typeof s?.title === "string" ? s.title.trim().slice(0, 160) : "";
    if (!Number.isInteger(day) || !title || !days[day]) continue;
    const activity = (days[day].activities || []).find((a) => String(a?.title || "").trim() === title);
    const key = tipKey(day, title);
    if (activity && !skip.has(key) && !wanted.has(key)) wanted.set(key, { day, activity });
    if (wanted.size >= 40) break;
  }
  return wanted;
}

// The AI's lines for those stops → [{ key, tip, ask }]
async function askStopTips(destination, days, wanted) {
  const list = [...wanted.values()].map(({ day, activity }, n) =>
    `${n + 1}. Day ${day + 1} (${days[day].theme || ""}): ${activity.title}${activity.description ? ` (${String(activity.description).slice(0, 220)})` : ""}`);
  const response = await openai.chat.completions.create({
    model: SMART_MODEL,
    temperature: 0.5,
    max_tokens: 1800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You add one short line to stops on a travel itinerary. Reply ONLY in JSON: { "tips": [{ "n": 1, "tip": "...", "ask": "..." }] }, one entry per stop, in order.
tip: one sentence under 90 characters a traveller would be glad to know: a local custom, a food or etiquette tip, a fact about the area, or a practical heads-up (cash, dress, booking, timing). Tie it to the stop and the destination. Vary them; never repeat one.
Never name a specific restaurant, shop, bar or business, and give no prices, opening hours or phone numbers. Only say what is widely true; if unsure, give a general tip.
ask: only for a meal, coffee, drinks, shopping, a market or free time, a short question the traveller could ask an AI travel assistant, under 60 characters, e.g. "Good places for dinner near Trastevere?". Otherwise "".`,
      },
      { role: "user", content: `Destination: ${destination}\nStops:\n${list.join("\n")}` },
    ],
  });
  const answer = JSON.parse(response.choices[0].message.content);
  const keys = [...wanted.keys()];
  return (Array.isArray(answer.tips) ? answer.tips : [])
    .map((t, i) => {
      const n = Number.isInteger(t?.n) && t.n >= 1 && t.n <= keys.length ? t.n - 1 : i;
      const tip = typeof t?.tip === "string" ? t.tip.trim().slice(0, 140) : "";
      const ask = typeof t?.ask === "string" ? t.ask.trim().slice(0, 100) : "";
      return keys[n] && tip ? { key: keys[n], tip, ask } : null;
    })
    .filter(Boolean)
    .filter((t, i, all) => all.findIndex((x) => x.key === t.key) === i);
}

// @desc    One line for each stop that has no place info: a tip or a fact,
//          and for a meal or free time a question to ask the AI. Made once
//          per stop and kept on the trip.
// @route   POST /api/trips/:id/stop-tips  { stops: [{ day, title }] }
// @access  Private (anyone who can open the trip)
const makeStopTips = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id).select("userId group destination generatedItinerary stopTips");
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    const access = await tripAccess(trip, req.user.id);
    if (!access) return res.status(403).json({ message: "Not authorized" });
    const days = trip.generatedItinerary?.days || [];
    const wanted = stopsWanted(req.body?.stops, days, new Set((trip.stopTips || []).map((t) => t.key)));
    if (!wanted.size) return res.json({ stopTips: trip.stopTips || [] });

    const fresh = await askStopTips(trip.destination, days, wanted);
    if (!fresh.length) return res.status(502).json({ message: "The AI didn't come back with tips." });
    const saved = await Trip.findByIdAndUpdate(
      trip._id,
      { $push: { stopTips: { $each: fresh, $slice: -MAX_TIPS } } },
      { new: true, projection: { stopTips: 1 } },
    ).lean();
    // Two people opening the trip at once can both add a stop's line: keep the first
    const seen = new Set();
    res.json({ stopTips: (saved?.stopTips || fresh).filter((t) => !seen.has(t.key) && seen.add(t.key)) });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Trip not found" });
    console.error("makeStopTips error:", error.message);
    res.status(500).json({ message: "Couldn't make the tips." });
  }
};

// @desc    The same lines for a plan that isn't saved yet (the Planner). Not
//          kept here: saving the trip sends them along (saveTrip's stopTips).
// @route   POST /api/trips/stop-tips/preview  { destination, days, stops: [{ day, title }] }
// @access  Private
const previewStopTips = async (req, res) => {
  try {
    const destination = typeof req.body?.destination === "string" ? req.body.destination.trim().slice(0, 120) : "";
    if (!destination || !Array.isArray(req.body?.days)) return res.status(400).json({ message: "A destination and a plan are needed." });
    const days = req.body.days.slice(0, 30).map((d) => ({
      theme: typeof d?.theme === "string" ? d.theme.slice(0, 80) : "",
      activities: (Array.isArray(d?.activities) ? d.activities.slice(0, 15) : []).map((a) => ({
        title: typeof a?.title === "string" ? a.title.slice(0, 160) : "",
        description: typeof a?.description === "string" ? a.description.slice(0, 220) : "",
      })),
    }));
    const wanted = stopsWanted(req.body.stops, days);
    if (!wanted.size) return res.json({ stopTips: [] });
    const fresh = await askStopTips(destination, days, wanted);
    if (!fresh.length) return res.status(502).json({ message: "The AI didn't come back with tips." });
    res.json({ stopTips: fresh });
  } catch (error) {
    console.error("previewStopTips error:", error.message);
    res.status(500).json({ message: "Couldn't make the tips." });
  }
};

// @desc    Conversational refinement of an existing (or about-to-be-built) itinerary.
// @route   POST /api/trips/refine
// @access  Private
// Body: { itinerary?, history: [{role, content}], userMessage, context? }
// Returns: { reply, updatedItinerary?, suggestedDestination? }
const refineItinerary = async (req, res) => {
  try {
    const { itinerary, history = [], userMessage, context } = req.body;

    if (!userMessage || !userMessage.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    const systemPrompt = itinerary
      ? `You are a friendly AI travel-planning assistant helping the user refine their itinerary.
The user's CURRENT itinerary is:
${JSON.stringify(itinerary, null, 2)}

Reply ONLY in JSON like this:
{
  "reply": "your conversational answer, 1-3 short sentences. If you changed something, briefly say what.",
  "updatedItinerary": null OR the FULL new itinerary object,
  "suggestedDestination": null OR a "City, Country" string,
  "quickReplies": ["short option 1", "short option 2", ...] (2-4 items, optional),
  "imageQueries": ["Eiffel Tower", "Tokyo skyline"] (0-3 short photo-search phrases for places/activities mentioned in your reply, optional)
}

CRITICAL RULES on updatedItinerary:
- WHENEVER the user asks for ANY change to the itinerary — add an activity, remove one, swap days, change pace, replace a meal, add a stop, change theme, "more X", "less Y", "make day N about Z", "add some hidden gems", reorder, retheme, etc. — you MUST return the COMPLETE updated itinerary in "updatedItinerary".
- The returned itinerary must keep the SAME structure: { destination, duration, budget, travelStyle, summary, tips, packingList: [{category, items}], days: [{day, theme, activities: [{time, title, description, place, imageQuery}]}] }. Include EVERY field, even ones you didn't change (keep packingList and each activity's place/imageQuery). Do not omit days or activities, and keep the same number of days unless the user explicitly asks to change trip length.
- Set "updatedItinerary" to null ONLY when the user is asking a question or chatting (e.g. "what's the best time to visit?", "tell me about the food").
- If the user wants to switch the trip to a different city entirely, also fill "suggestedDestination" with the canonical "City, Country".

quickReplies: 2-4 short next-step prompts the user might tap (e.g. "Add a food tour", "Make day 2 lighter", "Suggest a hidden gem"). Tailor them to what was just discussed. Omit or set to [] if nothing useful comes to mind.

imageQueries: 0-3 short, photo-search-friendly phrases for the most visual places/activities you mentioned (e.g. "Eiffel Tower at sunset", "Sensoji temple"). Use specific landmark or scene names, 2-4 words each. Omit or set to [] if nothing visual was discussed.

Be concise, warm, and proactive.`
      : `You are a friendly AI travel-planning assistant helping the user pick or describe a destination before generating an itinerary.
${context ? `Context the user has filled so far: ${JSON.stringify(context)}\n` : ""}
Reply ONLY in JSON like this:
{
  "reply": "your conversational answer, 1-3 short sentences",
  "updatedItinerary": null,
  "suggestedDestination": null OR a "City, Country" string,
  "quickReplies": ["short option 1", "short option 2", ...] (2-4 items, optional),
  "imageQueries": ["Eiffel Tower"] (0-3 short photo-search phrases for places mentioned, optional)
}

If the user describes the kind of trip they want or asks for ideas, suggest 1 concrete destination in "suggestedDestination". Always set "updatedItinerary" to null since no itinerary exists yet.

quickReplies: 2-4 short next-step prompts (e.g. "Sure, plan it", "Somewhere else", "Tell me more"). Tailor to context.

imageQueries: 0-3 short, photo-search-friendly phrases for places mentioned (e.g. "Santorini cliffs", "Reykjavik northern lights"). 2-4 words each.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...history.slice(-10),
      { role: "user", content: userMessage },
    ];

    const response = await openai.chat.completions.create({
      model: SMART_MODEL,
      messages,
      temperature: 0.4,
      response_format: { type: "json_object" },
      max_tokens: 3000,
    });

    const parsed = JSON.parse(response.choices[0].message.content);

    res.status(200).json({
      reply: parsed.reply || "",
      updatedItinerary: keepWhatWasLeftOut(parsed.updatedItinerary, itinerary),
      suggestedDestination: parsed.suggestedDestination || null,
      quickReplies: Array.isArray(parsed.quickReplies) ? parsed.quickReplies.slice(0, 4) : [],
      imageQueries: Array.isArray(parsed.imageQueries) ? parsed.imageQueries.slice(0, 3) : [],
    });
  } catch (error) {
    console.error("refineItinerary error:", error);
    if (error instanceof SyntaxError) {
      return res.status(500).json({
        message: "AI returned invalid format, please try again",
      });
    }
    res
      .status(500)
      .json({ message: "Server error during chat", error: error.message });
  }
};

// @desc    Save a generated trip to the database
// @route   POST /api/trips/save
// @access  Private
// The traveller's own free-text notes on a trip, capped like the model.
const NOTES_MAX = 5000;
const cleanNotes = (notes) => (typeof notes === "string" ? notes.slice(0, NOTES_MAX) : "");

const saveTrip = async (req, res) => {
  try {
    const {
      title,
      destination,
      budget,
      duration,
      interests,
      travelStyle,
      travellers,
      startDate,
      endDate,
      generatedItinerary,
      notes,
      stopTips,
    } = req.body;

    const trip = await Trip.create({
      userId: req.user.id,
      title: title || `Trip to ${destination}`,
      destination,
      budget,
      duration,
      interests: interests || [],
      travelStyle: travelStyle || "balanced",
      travellers: ["solo", "couple", "friends", "family"].includes(travellers) ? travellers : "",
      startDate: startDate || null,
      endDate: endDate || null,
      generatedItinerary,
      notes: cleanNotes(notes),
      // The Planner's tips, made before saving, so they aren't asked for twice
      stopTips: cleanStopTips(stopTips, generatedItinerary?.days),
    });

    res.status(201).json({ message: "Trip saved successfully", trip });
  } catch (error) {
    console.error("saveTrip error:", error);
    res.status(500).json({ message: "Server error saving trip" });
  }
};

// @desc    Your trips, and the trips linked to groups you're in. A group
//          trip someone else made comes without its maker's notes, and with
//          group: { _id, name } and mine: false. ?mine=1 gives only yours.
// @route   GET /api/trips
// @access  Private
const getTrips = async (req, res) => {
  try {
    const me = req.user.id;
    const groupIds = req.query.mine ? [] : await Group.find({ "members.user": me }).distinct("_id");
    // ?summary=1 leaves out the itineraries and notes, for pickers and counts
    const found = await Trip.find(groupIds.length ? { $or: [{ userId: me }, { group: { $in: groupIds } }] } : { userId: me })
      .select(req.query.summary ? "title destination duration startDate shareId showOnProfile shownBy group userId" : "")
      .populate({ path: "group", select: "name" })
      .populate({ path: "userId", select: "name" })
      .sort({ createdAt: -1 })
      .lean();
    const trips = found.map((t) => {
      const mine = String(t.userId?._id || t.userId) === me;
      const { userId, shownBy, ...rest } = t;
      if (!mine) delete rest.notes;
      // On someone else's trip, "on my profile" is your own switch
      if (!mine) rest.showOnProfile = (shownBy || []).some((u) => String(u) === me);
      return { ...rest, userId: userId?._id || userId, mine, madeBy: mine ? null : userId?.name || "" };
    });
    res.status(200).json({ trips });
  } catch (error) {
    console.error("getTrips error:", error);
    res.status(500).json({ message: "Server error fetching trips" });
  }
};

// @desc    Get a single trip by ID
// @route   GET /api/trips/:id
// @access  Private
const getTripById = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: "Trip not found" });
    }

    const access = await tripAccess(trip, req.user.id);
    if (!access) {
      return res
        .status(403)
        .json({ message: "Not authorized to view this trip" });
    }

    // How many album photos it has, so the Photos tab shows on a trip that has
    // left its group but still holds them
    const albumCount = await TripPhoto.countDocuments({ trip: trip._id });
    res.status(200).json({ trip: { ...(await withOwnNotes(tripFor(trip, access), req.user.id)), albumCount } });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Trip not found" });
    console.error("getTripById error:", error);
    res.status(500).json({ message: "Server error fetching trip" });
  }
};

// @desc    Delete a trip
// @route   DELETE /api/trips/:id
// @access  Private
const deleteTrip = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: "Trip not found" });
    }

    if (trip.userId.toString() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "Not authorized to delete this trip" });
    }
    // It's the maker's trip, even in a group: deleting it takes it out of the
    // group for everyone, who hear about it
    const groupId = trip.group;
    await trip.deleteOne();
    // What it gathered while it was in a group
    await TripChange.deleteMany({ trip: trip._id });
    await TripSuggestion.deleteMany({ trip: trip._id });
    await TripNote.deleteMany({ trip: trip._id });
    await PackItem.deleteMany({ trip: trip._id });
    await TripPhoto.deleteMany({ trip: trip._id });
    if (groupId) {
      const group = await Group.findByIdAndUpdate(groupId, { $pull: { linkRequests: { trip: trip._id } } }, { new: true }).select("name members.user").lean();
      if (group) {
        await notify(group.members.map((m) => m.user), "trip_deleted", {
          actor: req.user.id,
          group,
          data: { trip: String(trip._id), tripTitle: trip.title || trip.destination },
        });
      }
    }
    res.status(200).json({ message: "Trip deleted successfully" });
  } catch (error) {
    console.error("deleteTrip error:", error);
    res.status(500).json({ message: "Server error deleting trip" });
  }
};

// Someone else's group trip carries their own notes (TripNote), not the maker's
async function withOwnNotes(plain, userId) {
  if (plain.access?.isOwner) return plain;
  const note = await TripNote.findOne({ trip: plain._id, user: userId }).select("text").lean();
  return { ...plain, notes: note?.text || "" };
}

// Plan fields: the ones a group's editors change and "what changed" describes
const PLAN_FIELDS = ["title", "startDate", "generatedItinerary"];

// Reads the plan fields of a save: { title?, startDate? (Date|null), generatedItinerary? },
// or { error } for a date that isn't one
function planChanges(body) {
  const out = {};
  if (body.title !== undefined) out.title = String(body.title).slice(0, 120);
  if (body.startDate !== undefined) {
    const start = body.startDate ? new Date(`${String(body.startDate).slice(0, 10)}T00:00:00Z`) : null;
    if (start && Number.isNaN(start.getTime())) return { error: "That date isn't valid" };
    out.startDate = start;
  }
  if (body.generatedItinerary !== undefined) out.generatedItinerary = body.generatedItinerary;
  return out;
}

// Puts plan changes on a trip, keeping its length and last day in step
function applyPlan(trip, plan) {
  if (plan.title !== undefined) trip.title = plan.title;
  if (plan.startDate !== undefined) trip.startDate = plan.startDate;
  if (plan.generatedItinerary !== undefined) {
    trip.generatedItinerary = plan.generatedItinerary;
    const days = plan.generatedItinerary?.days;
    if (Array.isArray(days) && days.length > 0) trip.duration = days.length;
  }
  if (plan.startDate !== undefined || plan.generatedItinerary !== undefined) {
    trip.endDate = trip.startDate ? new Date(trip.startDate.getTime() + ((trip.duration || 1) - 1) * 86400000) : null;
  }
}

// Update a trip: notes (the maker only), and the plan (whoever may edit it).
// A plan save may name baseVersion, the version it started from; if someone
// saved in between, it's refused with 409 and the trip as it is now.
const updateTrip = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: "Trip not found" });
    }

    const access = await tripAccess(trip, req.user.id);
    if (!access) {
      return res.status(403).json({ message: "Not authorized" });
    }
    const touchesPlan = PLAN_FIELDS.some((f) => req.body[f] !== undefined);
    // Notes: the maker's live on the trip; everyone else's are their own
    if (req.body.notes !== undefined && !access.isOwner) {
      await TripNote.updateOne(
        { trip: trip._id, user: req.user.id },
        { $set: { text: cleanNotes(req.body.notes) } },
        { upsert: true },
      );
      if (!PLAN_FIELDS.some((f) => req.body[f] !== undefined)) {
        return res.json({ trip: await withOwnNotes(tripFor(trip, access), req.user.id) });
      }
    }
    if (touchesPlan && !access.canEdit) {
      return res.status(403).json({
        message: access.canSuggest
          ? "In this group your changes go to a leader first. Use Suggest changes."
          : "Only the leaders of this trip's group can change it.",
      });
    }
    const plan = planChanges(req.body);
    if (plan.error) return res.status(400).json({ message: plan.error });
    if (touchesPlan && typeof req.body.baseVersion === "number" && req.body.baseVersion !== (trip.version || 0)) {
      await trip.populate({ path: "editedBy", select: "name" });
      const changedBy = trip.editedBy ? { id: trip.editedBy._id, name: trip.editedBy.name } : null;
      return res.status(409).json({
        message: `${changedBy?.name || "Someone"} changed this trip after you started editing.`,
        conflict: true,
        trip: tripFor(trip.depopulate("editedBy"), access),
        changedBy,
      });
    }
    // Only a real change counts (the editor sends the title back unchanged)
    const lines = touchesPlan ? describeChanges(trip, plan) : [];

    if (req.body.notes !== undefined && access.isOwner) {
      trip.notes = cleanNotes(req.body.notes);
    }
    if (touchesPlan) {
      applyPlan(trip, plan);
      trip.version = (trip.version || 0) + 1;
      trip.editedBy = req.user.id;
    }

    const updatedTrip = await trip.save();
    if (lines.length) await logTripChange(updatedTrip, req.user.id, lines);
    res.json({ trip: await withOwnNotes(tripFor(updatedTrip, access), req.user.id) });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Trip not found" });
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Sharing: a read-only public link ----

// What a visitor may see. Notes stay private, and so does the owner's account
// beyond their name and photo.
const SHARED_FIELDS =
  "title destination duration startDate endDate budget travelStyle travellers interests generatedItinerary userId createdAt updatedAt";
const SHARE_ID = /^[A-Za-z0-9_-]{16}$/;

const findShared = (shareId) =>
  typeof shareId === "string" && SHARE_ID.test(shareId)
    ? Trip.findOne({ shareId }).select(SHARED_FIELDS)
    : null;

// "2026-12-25" from a Date (or an ISO string), or "" when there's none
const isoDay = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

// @desc    Turn the public link on or off
// @route   PUT /api/trips/:id/share   body { enabled: boolean }
// @access  Private (owner)
const setSharing = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    if (trip.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to share this trip" });
    }
    if (req.body?.enabled) {
      trip.enableSharing();
    } else {
      trip.shareId = undefined;
      trip.showOnProfile = false; // the profile opens trips through the link
      trip.shownBy = []; // members' profiles too
    }
    await trip.save();
    res.status(200).json({ shareId: trip.shareId || null, showOnProfile: trip.showOnProfile });
  } catch (error) {
    console.error("setSharing error:", error);
    res.status(500).json({ message: "Server error updating sharing" });
  }
};

// @desc    Show a trip on your profile, or take it off. Showing it turns its
//          public link on; taking it off leaves the link alone, since it may
//          be in a post or a chat.
//          Someone in the trip's group has their own switch: it puts the trip
//          on their profile, and works only while the maker's link is on.
// @route   PUT /api/trips/:id/profile   body { show: boolean }
// @access  Private (owner, or someone in the trip's group)
const setOnProfile = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    const me = req.user.id;
    if (trip.userId.toString() !== me) {
      const access = await tripAccess(trip, me);
      if (!access) return res.status(403).json({ message: "Not authorized" });
      const show = req.body?.show === true;
      if (show && !trip.shareId) {
        const maker = await User.findById(trip.userId).select("username name").lean();
        const who = maker?.username || maker?.name || "the trip's maker";
        return res.status(409).json({ message: `Ask ${who} to turn on the trip's link first.` });
      }
      await Trip.updateOne({ _id: trip._id }, show ? { $addToSet: { shownBy: me } } : { $pull: { shownBy: me } });
      return res.status(200).json({ showOnProfile: show, shareId: trip.shareId || null });
    }
    trip.showOnProfile = req.body?.show === true;
    if (trip.showOnProfile) trip.enableSharing();
    await trip.save();
    res.status(200).json({ showOnProfile: trip.showOnProfile, shareId: trip.shareId || null });
  } catch (error) {
    console.error("setOnProfile error:", error);
    res.status(500).json({ message: "Server error updating the trip" });
  }
};

// @desc    A shared trip, read-only
// @route   GET /api/trips/shared/:shareId
// @access  Public
const getSharedTrip = async (req, res) => {
  try {
    const query = findShared(req.params.shareId);
    const trip = query && (await query.populate("userId", "name profilePicture").lean());
    if (!trip) return res.status(404).json({ message: "This link isn't shared any more" });
    const { userId: owner, ...rest } = trip;
    res.status(200).json({
      trip: { ...rest, owner: owner ? { id: owner._id, name: owner.name, profilePicture: owner.profilePicture } : null },
    });
  } catch (error) {
    console.error("getSharedTrip error:", error);
    res.status(500).json({ message: "Server error fetching trip" });
  }
};

// Named places in a saved itinerary, as the map pins them (see MapView)
const mappablePlaces = (itinerary) =>
  (itinerary?.days || []).flatMap((day) =>
    (day.activities || [])
      .map((a) => (typeof a.place === "string" ? a.place.trim() : a.name || a.title || ""))
      .filter(Boolean),
  );

// @desc    Map pins for a shared trip. The places come from the trip itself,
//          so a visitor can't use this to look up anything else.
// @route   GET /api/trips/shared/:shareId/pins
// @access  Public
const sharedPins = async (req, res) => {
  try {
    const query = findShared(req.params.shareId);
    const trip = query && (await query.lean());
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    req.body = { destination: trip.destination, places: mappablePlaces(trip.generatedItinerary) };
    return getPins(req, res);
  } catch (error) {
    console.error("sharedPins error:", error);
    res.status(500).json({ message: "Server error fetching map pins" });
  }
};

// @desc    Place info (hours, photo, basics, sources) for a trip's stops
// @route   GET /api/trips/:id/places
// @access  Private (the trip's owner)
const getTripPlaces = async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id).select("userId group destination startDate generatedItinerary").lean();
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    if (!(await tripAccess(trip, req.user.id))) {
      return res.status(403).json({ message: "Not authorized to view this trip" });
    }
    return sendTripPlaces(res, trip);
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Trip not found" });
    console.error("getTripPlaces error:", error);
    res.status(500).json({ message: "Server error fetching place info" });
  }
};

// @desc    Place info for a plan that isn't saved yet (the Planner), so it
//          shows hours and checks before the trip is saved. Same limits as a
//          saved trip's (which anyone can save with any plan): logged in, at
//          most 40 places, the shared OpenStreetMap queue, the same cache.
// @route   POST /api/trips/places/preview  { destination, startDate?, days: [{ activities: [{ place, title }] }] }
// @access  Private
const previewPlaces = async (req, res) => {
  try {
    const { destination, startDate, days } = req.body || {};
    if (typeof destination !== "string" || !destination.trim() || !Array.isArray(days)) {
      return res.status(400).json({ message: "Send the plan's destination and days." });
    }
    const start = typeof startDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(startDate) && !Number.isNaN(Date.parse(startDate)) ? startDate : null;
    const text = (v) => (typeof v === "string" ? v.slice(0, 160) : "");
    const plan = {
      destination: destination.slice(0, 120),
      startDate: start,
      generatedItinerary: {
        days: days.slice(0, 30).map((d) => ({
          activities: (Array.isArray(d?.activities) ? d.activities : []).slice(0, 15).map((a) => ({ place: typeof a?.place === "string" ? a.place.slice(0, 160) : undefined, title: text(a?.title) })),
        })),
      },
    };
    return sendTripPlaces(res, plan);
  } catch (error) {
    console.error("previewPlaces error:", error);
    res.status(500).json({ message: "Server error fetching place info" });
  }
};

// @desc    Place info for a shared trip's stops
// @route   GET /api/trips/shared/:shareId/places
// @access  Public
const sharedPlaces = async (req, res) => {
  try {
    const query = findShared(req.params.shareId);
    const trip = query && (await query.lean());
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    return sendTripPlaces(res, trip);
  } catch (error) {
    console.error("sharedPlaces error:", error);
    res.status(500).json({ message: "Server error fetching place info" });
  }
};

// @desc    Weather for a shared trip's destination and dates
// @route   GET /api/trips/shared/:shareId/weather
// @access  Public
const sharedWeather = async (req, res) => {
  try {
    const query = findShared(req.params.shareId);
    const trip = query && (await query.lean());
    if (!trip) return res.status(404).json({ message: "Trip not found" });
    return sendWeather(res, { city: trip.destination, start: isoDay(trip.startDate), days: trip.duration });
  } catch (error) {
    console.error("sharedWeather error:", error);
    res.status(500).json({ message: "Server error fetching weather", forecast: [] });
  }
};

module.exports = {
  setSharing,
  setOnProfile,
  getSharedTrip,
  sharedPins,
  sharedWeather,
  getTripPlaces,
  previewPlaces,
  sharedPlaces,
  generateTrip,
  saveTrip,
  getTrips,
  getTripById,
  deleteTrip,
  updateTrip,
  refineItinerary,
  suggestDestination,
  makePackingList,
  makeStopTips,
  previewStopTips,
};
