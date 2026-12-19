import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Avatar, Button, Card, boxClasses } from "../ui";
import PostFields from "./PostFields";
import usePostDraft from "./usePostDraft";

// The box at the top of the feed. It's always open: Photo, Place and Trip are
// one click away, and Reset (shown once there's something to clear) empties it,
// with an Undo in case it was a slip.
// onCreate(values) posts it and throws if that fails; the text is kept then.
// start: a trip and place to begin with ("Post a photo" on My trips)
export default function Composer({ user, placeholder, onCreate, start }) {
  const draft = usePostDraft(undefined, start);
  const [round, setRound] = useState(0); // remounts the fields, closing their panels
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!draft.ready || posting) return;
    setPosting(true);
    setError("");
    try {
      await onCreate(draft.values());
      draft.clear();
      setRound((n) => n + 1);
    } catch {
      setError("Couldn't post that. Try again.");
    } finally {
      setPosting(false);
    }
  };

  const reset = () => {
    draft.reset();
    setError("");
    setRound((n) => n + 1);
  };

  return (
    <Card as="section" aria-label="Write a post" className={`p-4 !overflow-visible transition ${boxClasses(draft.color)}`}>
      <PostFields
        key={round}
        draft={draft}
        placeholder={placeholder}
        onSubmit={submit}
        avatar={<Avatar name={user?.name} src={user?.profilePicture} seed={user?.id} size={44} className="hidden sm:flex" />}
        actions={
          <>
            {!draft.empty && (
              <Button variant="ghost" icon={RotateCcw} onClick={reset} className="!px-3" disabled={posting}>
                Reset
              </Button>
            )}
            <Button onClick={submit} disabled={!draft.ready || posting} className="!px-4 sm:!px-5">
              {posting ? "Posting…" : draft.uploading ? "Uploading…" : "Post"}
            </Button>
          </>
        }
      />
      {draft.cleared && (
        <p role="status" className="mt-1 text-sm text-text-muted">
          Cleared.{" "}
          <button type="button" onClick={draft.undo} className="min-h-[44px] px-1 font-semibold text-amber-soft light:text-amber-deep underline underline-offset-4">
            Undo
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">
          {error}
        </p>
      )}
    </Card>
  );
}
