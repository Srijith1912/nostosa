import { useState } from "react";
import { Button, Dialog, boxClasses } from "../ui";
import PostFields from "./PostFields";
import usePostDraft from "./usePostDraft";

// The owner's edit form: the composer's fields, filled in.
// onSave(updates) saves and throws if that fails.
export default function EditPostDialog({ post, onClose, onSave }) {
  const draft = usePostDraft(post);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!draft.ready || saving) return;
    setSaving(true);
    setError("");
    const { tripId, ...updates } = draft.values();
    // Only send the trip when it changed. A trip whose sharing is off isn't in
    // the post we were given, and shouldn't be dropped by fixing a typo.
    if (tripId !== (post.trip?._id || null)) updates.tripId = tripId;
    try {
      await onSave(updates);
      onClose();
    } catch {
      setError("Couldn't save your changes. Try again.");
      setSaving(false);
    }
  };

  return (
    <Dialog label="Edit post" onClose={onClose} className={`max-w-xl p-5 sm:p-6 ${boxClasses(draft.color)}`}>
      <h2 className="mb-5 pr-12 font-display text-xl font-semibold text-text">Edit post</h2>
      <PostFields
        draft={draft}
        placeholder="What's the story?"
        onSubmit={save}
        autoFocus
        actions={
          <Button onClick={save} disabled={!draft.ready || saving}>
            {saving ? "Saving…" : draft.uploading ? "Uploading…" : "Save changes"}
          </Button>
        }
      />
      {error && (
        <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">
          {error}
        </p>
      )}
    </Dialog>
  );
}
