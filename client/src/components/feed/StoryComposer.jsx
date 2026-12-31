import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, ProgressBar } from "../ui";
import { addStory } from "../../services/storyService";
import { shrinkImage, uploadToCloudinary } from "../../utils/cloudinary";
import { errorText } from "../../services/serverStatus";

// Adding a story: the photo picked, a few words if you like, then Share. It
// stays 24 hours, for the people who follow you.
export default function StoryComposer({ file, onClose, onShared }) {
  const preview = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  const share = async () => {
    setError("");
    setProgress(0);
    try {
      const url = await uploadToCloudinary(await shrinkImage(file), { onProgress: setProgress });
      await addStory(url, caption.trim());
      onShared();
    } catch (err) {
      setError(err.response ? errorText(err, "Couldn't share the story. Try again.") : err.message || "Couldn't upload the photo.");
      setProgress(null);
    }
  };
  const busy = progress !== null;

  return (
    <Dialog label="New story" onClose={busy ? () => {} : onClose} className="max-w-sm p-4">
      <h2 className="font-display text-lg font-semibold text-text">New story</h2>
      <p className="text-[13px] text-text-muted">For the people who follow you, for 24 hours.</p>
      <div className="mt-3 overflow-hidden rounded-card bg-black">
        <img src={preview} alt="Your story's photo" className="mx-auto max-h-[46dvh] w-full object-contain" />
      </div>
      <label htmlFor="story-caption" className="sr-only">A few words</label>
      <input
        id="story-caption"
        value={caption}
        maxLength={200}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="A few words (optional)"
        className="mt-3 h-11 w-full rounded-field border border-line bg-bg px-4 text-base text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
      />
      {busy && <ProgressBar value={progress} label="Uploading the photo" className="mt-3" />}
      {error && <p role="alert" className="mt-2 text-[13px] text-coral-soft light:text-coral-deep">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={share}>{busy ? "Sharing…" : "Share"}</Button>
      </div>
    </Dialog>
  );
}
