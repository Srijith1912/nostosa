import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, SendHorizontal, Sparkles, X } from "lucide-react";
import { refineItinerary } from "../services/tripService";
import { errorText } from "../services/serverStatus";

const SUGGESTIONS_WITH_ITINERARY = [
  "Add more food experiences",
  "Make day 2 more relaxed",
  "Suggest a hidden gem",
  "Swap one activity for shopping",
];

const SUGGESTIONS_NO_ITINERARY = [
  "I want a beach trip in Asia",
  "Where should I go for hiking?",
  "Suggest a romantic getaway",
  "Best 5-day food tour?",
];

// Suggestions and quick replies are actions (they send a message), so they're
// plain buttons styled like filter chips rather than toggle Chips.
// The message box grows with its text up to this height, then scrolls.
const INPUT_MAX_HEIGHT = 128;

const REPLY_CHIP =
  "inline-flex items-center min-h-[44px] px-4 py-2 rounded-full border border-line bg-surface text-[13px] font-semibold text-text-2 text-left hover:text-text hover:bg-raised transition";

export default function PlannerChat({
  open,
  onClose,
  itinerary,
  onItineraryUpdate,
  onSuggestDestination,
  formContext,
  draft, // { id, text }: a request typed into the box for the person to send (e.g. "Ask the AI to move it")
}) {
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [draftSeen, setDraftSeen] = useState(null);
  if (draft && draft.id !== draftSeen) {
    setDraftSeen(draft.id);
    setInput(draft.text);
  }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  // Note: we deliberately do NOT auto-focus the input. Auto-focusing on the always-open
  // desktop instance forces the browser to scroll the page down to the input. Users tap
  // or click the input themselves when they want to type.

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, loading]);

  // Size the message box to its text, so a short message never shows a scrollbar
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const full = el.scrollHeight + 2; // + top and bottom border
    el.style.height = `${Math.min(full, INPUT_MAX_HEIGHT)}px`;
    el.style.overflowY = full > INPUT_MAX_HEIGHT ? "auto" : "hidden";
  }, [input]);

  const send = async (textArg) => {
    const text = (textArg ?? input).trim();
    if (!text || loading) return;

    const newHistory = [...history, { role: "user", content: text }];
    setHistory(newHistory);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const data = await refineItinerary({
        itinerary: itinerary || null,
        history: newHistory.slice(0, -1),
        userMessage: text,
        context: formContext,
      });

      const reply = data.reply || "(no response)";
      setHistory((h) => [
        ...h,
        {
          role: "assistant",
          content: reply,
          itineraryUpdated: !!data.updatedItinerary,
          quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
          imageQueries: Array.isArray(data.imageQueries) ? data.imageQueries : [],
        },
      ]);

      if (data.updatedItinerary && onItineraryUpdate) {
        onItineraryUpdate(data.updatedItinerary);
      }
      if (data.suggestedDestination && onSuggestDestination) {
        onSuggestDestination(data.suggestedDestination);
      }
    } catch (err) {
      setError(errorText(err, "Something went wrong. Try again.", "You're offline. The AI needs a connection."));
    } finally {
      setLoading(false);
    }
  };

  const suggestions = itinerary
    ? SUGGESTIONS_WITH_ITINERARY
    : SUGGESTIONS_NO_ITINERARY;

  // Quick replies attached to the most recent assistant message (only while it's last).
  const lastMsg = history[history.length - 1];
  const activeQuickReplies =
    lastMsg && lastMsg.role === "assistant" && Array.isArray(lastMsg.quickReplies)
      ? lastMsg.quickReplies
      : [];

  return (
    <>
      {/* Mobile backdrop: only shows when open and on small screens */}
      {/* data-no-pull: pulling down in the chat scrolls it, never reloads the page */}
      <div
        data-no-pull
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      <aside
        data-no-pull
        aria-label="Plan with AI"
        className={`fixed bottom-0 right-0 lg:bottom-6 lg:right-6 z-50 w-full lg:w-[400px] xl:w-[420px] h-[85vh] lg:h-[600px] lg:max-h-[calc(100vh-7rem)] bg-surface border border-line rounded-t-[24px] lg:rounded-[24px] shadow-float flex flex-col transition-all duration-300 ${
          open
            ? "translate-y-0 opacity-100"
            : "translate-y-full lg:translate-y-4 opacity-0 pointer-events-none"
        }`}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-line-soft flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-violet/[0.16] flex items-center justify-center shrink-0">
              <Sparkles size={18} aria-hidden="true" className="text-violet-soft light:text-violet-deep" />
            </span>
            <div className="min-w-0">
              <p className="font-display font-semibold text-text leading-tight">Plan with AI</p>
              <p className="text-[13px] text-text-muted leading-tight">
                {itinerary ? "Refine your itinerary" : "Get destination ideas"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-raised transition shrink-0"
            aria-label="Close chat"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          aria-live="polite"
          className="flex-1 overflow-y-auto scrollbar-thin px-4 sm:px-5 py-4 space-y-3"
        >
          {history.length === 0 && (
            <div className="space-y-4">
              <div className="max-w-[90%] bg-amber/[0.12] text-text rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed">
                {itinerary
                  ? "I can tweak your itinerary: add activities, swap days, change the pace, or answer questions about the trip. What would you like to change?"
                  : "Tell me what kind of trip you're imagining and I'll suggest a destination. Or fill in the form above and I'll help refine it."}
              </div>
              <div className="space-y-2">
                <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-text-muted">
                  Try asking
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className={REPLY_CHIP}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {history.map((msg, i) => (
            <div
              key={i}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap text-text ${
                  msg.role === "user"
                    ? "bg-raised rounded-br-md"
                    : "bg-amber/[0.12] rounded-bl-md"
                }`}
              >
                {msg.content}
              </div>
              {msg.role === "assistant" && msg.itineraryUpdated && (
                <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal/[0.16] text-teal-soft light:text-teal-deep text-[13px] font-semibold">
                  <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                  Itinerary updated
                </span>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div
                className="bg-amber/[0.12] rounded-2xl rounded-bl-md px-4 py-3.5 inline-flex gap-1"
                role="status"
                aria-label="The AI is thinking"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}

          {!loading && activeQuickReplies.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {activeQuickReplies.map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className={REPLY_CHIP}>
                  {q}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="text-coral-soft light:text-coral-deep text-[13px] text-center">{error}</p>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="border-t border-line-soft p-3"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={itinerary ? "Ask to change something…" : "Where should I go?"}
              aria-label="Message the AI"
              rows={1}
              className="flex-1 resize-none overflow-y-hidden min-h-[44px] rounded-field bg-bg border border-line px-4 py-2.5 text-sm text-text placeholder:text-text-muted transition focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-11 h-11 rounded-full bg-accent text-accent-on hover:brightness-105 disabled:bg-raised disabled:text-text-muted flex items-center justify-center transition shrink-0"
              aria-label="Send"
            >
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}
