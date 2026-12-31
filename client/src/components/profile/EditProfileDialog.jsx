import { useId, useRef, useState } from "react";
import { Camera, Link2, MapPin, X } from "lucide-react";
import { Avatar, Button, Chip, Dialog, Field, Input } from "../ui";
import { INTERESTS } from "../../utils/tripOptions";
import { checkImageLink } from "../../utils/posts";
import { cloudinaryConfigured, uploadToCloudinary } from "../../utils/cloudinary";

const BIO_MAX = 160;

// onSave(values) → { success, error? }
export default function EditProfileDialog({ user, onSave, onClose }) {
  const [draft, setDraft] = useState(() => ({
    name: user.name || "",
    bio: user.bio || "",
    homeCountry: user.homeCountry || "",
    profilePicture: user.profilePicture || "",
    travelInterests: user.travelInterests || [],
  }));
  const [photo, setPhoto] = useState({ busy: "", error: "", linking: !cloudinaryConfigured });
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const file = useRef(null);
  const id = useId();

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  // A bio from before the limit keeps its length, and interests that aren't
  // offered any more can still be kept or dropped
  const bioMax = Math.max(BIO_MAX, user.bio?.length || 0);
  const old = (user.travelInterests || []).filter((v) => !INTERESTS.some((i) => i.value === v));
  const interests = [...INTERESTS, ...old.map((value) => ({ value, color: "violet" }))];
  const toggle = (v) =>
    set({ travelInterests: draft.travelInterests.includes(v) ? draft.travelInterests.filter((x) => x !== v) : [...draft.travelInterests, v] });

  const patchPhoto = (patch) => setPhoto((p) => ({ ...p, ...patch }));
  const upload = async (picked) => {
    if (!picked) return;
    patchPhoto({ busy: "Uploading…", error: "" });
    try {
      const url = await uploadToCloudinary(picked, { onProgress: (n) => patchPhoto({ busy: `Uploading… ${n}%` }) });
      set({ profilePicture: url });
      patchPhoto({ busy: "" });
    } catch (err) {
      patchPhoto({ busy: "", error: err.message || "Upload failed." });
    }
  };
  const addLink = async () => {
    if (!link.trim() || photo.busy) return;
    patchPhoto({ busy: "Checking…", error: "" });
    const found = await checkImageLink(link);
    patchPhoto({ busy: "", error: found.error || "" });
    if (found.url) {
      set({ profilePicture: found.url });
      setLink("");
    }
  };

  const ready = Boolean(draft.name.trim()) && !photo.busy && !saving;
  const save = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    setError("");
    const result = await onSave({ ...draft, name: draft.name.trim(), bio: draft.bio.trim(), homeCountry: draft.homeCountry.trim() });
    if (result.success) {
      onClose();
      return;
    }
    setError(result.error || "Couldn't save your profile. Try again.");
    setSaving(false);
  };

  const warn = "text-[13px] text-coral-soft light:text-coral-deep";
  return (
    <Dialog label="Edit profile" onClose={onClose} className="max-w-xl p-5 sm:p-6">
      <form onSubmit={save}>
        <h2 className="pr-12 font-display text-xl font-semibold">Edit profile</h2>
        <div className="mt-5 flex items-center gap-4">
          <Avatar name={draft.name || "?"} src={draft.profilePicture} seed={user.id} size="lg" />
          <div className="flex flex-wrap gap-x-1 gap-y-2">
            {cloudinaryConfigured && (
              <>
                <input
                  ref={file}
                  type="file"
                  accept="image/*"
                  aria-label="Choose a photo"
                  className="hidden"
                  onChange={(e) => {
                    upload(e.target.files[0]);
                    e.target.value = ""; // so the same file can be picked again
                  }}
                />
                <Button variant="secondary" icon={Camera} disabled={Boolean(photo.busy)} onClick={() => file.current.click()}>
                  {photo.busy || "Change photo"}
                </Button>
                {!photo.linking && (
                  <Button variant="ghost" icon={Link2} onClick={() => patchPhoto({ linking: true })}>
                    Use a link
                  </Button>
                )}
              </>
            )}
            {draft.profilePicture && (
              <Button variant="ghost" icon={X} onClick={() => set({ profilePicture: "" })}>
                Remove
              </Button>
            )}
          </div>
        </div>
        {photo.linking && (
          <div className="mt-3 flex gap-2">
            <div className="min-w-0 flex-1">
              <Input
                aria-label="Link to a photo"
                icon={Link2}
                value={link}
                placeholder="Paste a link to a photo"
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault(); // add the photo, don't save the form
                  addLink();
                }}
              />
            </div>
            <Button variant="secondary" disabled={!link.trim() || Boolean(photo.busy)} onClick={addLink}>
              Add
            </Button>
          </div>
        )}
        {photo.error && <p role="alert" className={`mt-2 ${warn}`}>{photo.error}</p>}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Name" id={`${id}n`}>
            <Input id={`${id}n`} value={draft.name} autoComplete="name" onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Home" optional id={`${id}h`}>
            <Input id={`${id}h`} icon={MapPin} iconClassName="text-coral" value={draft.homeCountry} placeholder="City, country" onChange={(e) => set({ homeCountry: e.target.value })} />
          </Field>
        </div>
        <Field label="Bio" optional id={`${id}b`} hint={`${bioMax - draft.bio.length} characters left`} className="mt-4">
          <textarea
            id={`${id}b`}
            rows={3}
            maxLength={bioMax}
            value={draft.bio}
            onChange={(e) => set({ bio: e.target.value })}
            className="w-full resize-none rounded-field border border-line bg-bg px-4 py-2.5 text-[15px] text-text focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
        </Field>
        <fieldset className="mt-4">
          <legend className="mb-2 text-[13px] font-semibold text-text-2">What you travel for</legend>
          <div className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <Chip key={i.value} variant="filter" selectedLook="tint" color={i.color} selected={draft.travelInterests.includes(i.value)} onClick={() => toggle(i.value)}>
                {i.value}
              </Chip>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className={`mt-4 ${warn}`}>{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!ready}>{saving ? "Saving…" : "Save changes"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
