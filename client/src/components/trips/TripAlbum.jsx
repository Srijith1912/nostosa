import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Loader2, Newspaper, Trash2, X } from "lucide-react";
import { Avatar, Button, ConfirmDialog, Dialog, Select } from "../ui";
import PinchZoom from "../PinchZoom";
import { addAlbumPhotos, getAlbum, moveAlbumPhoto, removeAlbumPhoto } from "../../services/tripExtrasService";
import { errorText } from "../../services/serverStatus";
import { cloudinaryConfigured, shrinkImage, uploadToCloudinary } from "../../utils/cloudinary";
import { photoDate, todayHere } from "../../utils/exifDate";

// A group trip's Photos tab: the album only the trip's people see, grouped by
// the trip's days, with "Not on a day" last. Photos are shrunk in the browser
// and go on the day they were taken (from the photo's own date, else today).
// Open one to see who took it, move it to another day, post it to the Feed
// (only the person who took it) or remove it (them, whoever added it, a leader).

const AT_ONCE = 20;
const first = (name = "") => name.split(" ")[0] || "Someone";

function dayDate(startDate, i) {
  if (!startDate) return null;
  const [y, m, d] = String(startDate).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d + i);
}
const short = (date) => date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

function dayName(trip, i) {
  const date = dayDate(trip.startDate, i);
  return `Day ${i + 1}${date ? ` · ${short(date)}` : ""}`;
}

function Thumb({ photo, onOpen }) {
  const [failed, setFailed] = useState(false);
  const who = photo.mine ? "you" : first(photo.user?.name);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Photo by ${who}. Open it`}
      className="relative block aspect-square overflow-hidden bg-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      {failed ? (
        <span className="flex h-full items-center justify-center p-2 text-center text-[12px] text-text-muted">Photo can't load</span>
      ) : (
        <img src={photo.url} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className="absolute bottom-1.5 left-1.5 rounded-full ring-2 ring-bg">
        <Avatar name={photo.user?.name} src={photo.user?.profilePicture} seed={photo.user?.id} className="!h-[22px] !w-[22px] !text-[9px]" />
      </span>
    </button>
  );
}

function PhotoViewer({ trip, list, index, onPick, onClose, onChange }) {
  const navigate = useNavigate();
  const photo = list[index];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const days = trip.generatedItinerary?.days?.length || trip.duration || 0;

  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.("input, select, textarea, [role=combobox], [role=listbox]")) return;
      if (e.key === "ArrowLeft" && index > 0) onPick(list[index - 1].id);
      if (e.key === "ArrowRight" && index < list.length - 1) onPick(list[index + 1].id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, list, onPick]);

  if (!photo) return null;
  const where = photo.day == null ? "Not on a day" : `Day ${photo.day + 1}`;
  const taken = photo.takenOn ? new Date(`${photo.takenOn}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "";

  const act = async (call, fallback) => {
    setBusy(true);
    setError("");
    try {
      onChange(await call());
      return true;
    } catch (err) {
      setError(errorText(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toFeed = () => {
    onClose();
    // Your own trip comes with its card; on someone else's, just the place
    navigate(trip.access?.isOwner ? `/feed?trip=${trip._id}` : "/feed", {
      state: { albumPhoto: photo.url, place: trip.destination },
    });
  };

  return (
    <Dialog
      label={`Photo ${index + 1} of ${list.length}`}
      onClose={onClose}
      showClose={false}
      className="max-w-2xl h-[100dvh] !max-h-none sm:h-auto sm:!max-h-[92dvh] !rounded-none sm:!rounded-[24px] !border-0 sm:!border flex flex-col overflow-y-auto"
    >
      <header className="flex h-14 shrink-0 items-center px-1.5">
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full text-text-2 hover:bg-raised hover:text-text">
          <X size={22} aria-hidden="true" />
        </button>
        <p className="flex-1 text-center text-[13px] text-text-2">
          {index + 1} of {list.length} · {where}
        </p>
        <span className="w-11" />
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[#0F1222]">
        <PinchZoom className="contents">
          <img src={photo.url} alt={`Photo by ${photo.mine ? "you" : photo.user?.name || "someone"}`} className="max-h-[60dvh] w-full object-contain" />
        </PinchZoom>
        {index > 0 && (
          <button type="button" onClick={() => onPick(list[index - 1].id)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#0F1222]/70 text-[#F4EFE6] hover:bg-[#0F1222]">
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}
        {index < list.length - 1 && (
          <button type="button" onClick={() => onPick(list[index + 1].id)} aria-label="Next photo" className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#0F1222]/70 text-[#F4EFE6] hover:bg-[#0F1222]">
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="shrink-0 space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={photo.user?.name} src={photo.user?.profilePicture} seed={photo.user?.id} size={40} />
          <div className="min-w-0 flex-1 leading-snug">
            <p className="text-sm font-semibold text-text">{photo.mine ? "You took this" : `${photo.user?.name || "Someone"} took this`}</p>
            <p className="text-[12px] text-text-muted">{[taken, photo.fromChat && "from the chat"].filter(Boolean).join(" · ") || "Date not known"}</p>
          </div>
          {photo.canMove && days > 0 && (
            <div className="w-full sm:w-[230px]">
              <label htmlFor="album-day" className="mb-1 block text-[12px] text-text-muted">Day</label>
              <Select
                id="album-day"
                value={photo.day == null ? "" : String(photo.day)}
                onChange={(e) => act(() => moveAlbumPhoto(trip._id, photo.id, e.target.value === "" ? null : Number(e.target.value)), "Couldn't move it.")}
              >
                {Array.from({ length: days }, (_, i) => (
                  <option key={i} value={String(i)}>{dayName(trip, i)}</option>
                ))}
                <option value="">Not on a day</option>
              </Select>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          {photo.mine && (
            <Button icon={Newspaper} className="flex-1" onClick={toFeed} disabled={busy}>
              Post to Feed
            </Button>
          )}
          <Button as="a" href={photo.url} target="_blank" rel="noreferrer" variant="secondary" icon={ExternalLink} className={photo.mine ? "" : "flex-1"}>
            Full size
          </Button>
          {photo.canRemove && (
            <Button variant="secondary" iconOnly icon={Trash2} aria-label="Remove from album" disabled={busy} onClick={() => setAsking(true)} className="!text-coral-soft light:!text-coral-deep" />
          )}
        </div>
        {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        {photo.mine && <p className="text-[12px] leading-relaxed text-text-muted">Post to Feed opens a new post with this photo and {trip.destination} as the place{trip.access?.isOwner ? ", and the trip card" : ""}.</p>}
      </div>

      {asking && (
        <ConfirmDialog
          title="Remove this photo?"
          body={photo.fromChat ? "It leaves the album for everyone. The chat keeps its copy." : "It leaves the album for everyone."}
          confirmLabel="Remove"
          onConfirm={async () => {
            // Then show the next one (or the one before), or close if it was the last
            const next = list[index + 1]?.id || list[index - 1]?.id;
            if (await act(() => removeAlbumPhoto(trip._id, photo.id), "Couldn't remove it.")) {
              if (next) onPick(next);
              else onClose();
            }
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </Dialog>
  );
}

export default function TripAlbum({ trip }) {
  const [state, setState] = useState({ photos: null, canAdd: false, max: 300, error: "" });
  const [whose, setWhose] = useState("all");
  const [open, setOpen] = useState(null); // the open photo's id
  const [upload, setUpload] = useState(null); // { done, total }
  const [note, setNote] = useState("");
  const fileRef = useRef(null);

  const take = (d) => setState({ photos: d.photos, canAdd: d.canAdd, max: d.max, error: "" });
  useEffect(() => {
    let live = true;
    getAlbum(trip._id)
      .then((d) => live && take(d))
      .catch((err) => live && setState((s) => ({ ...s, photos: [], error: errorText(err, "Couldn't load the album.") })));
    return () => {
      live = false;
    };
  }, [trip._id]);

  const all = useMemo(() => state.photos || [], [state.photos]);
  const mineCount = all.filter((p) => p.mine).length;
  const shownList = useMemo(() => {
    const list = whose === "mine" ? all.filter((p) => p.mine) : all;
    // In the order they're drawn: by day, "Not on a day" last
    return [...list].sort((a, b) => (a.day ?? 1e9) - (b.day ?? 1e9));
  }, [all, whose]);
  const groups = useMemo(() => {
    const map = new Map();
    shownList.forEach((p) => {
      const k = p.day ?? "none";
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(p);
    });
    return [...map.entries()];
  }, [shownList]);

  const openIndex = open ? shownList.findIndex((p) => p.id === open) : -1;
  const room = state.max - all.length;
  const addFiles = async (files) => {
    setNote("");
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const pick = list.slice(0, Math.min(AT_ONCE, room));
    if (list.length > pick.length) {
      setNote(room < list.length ? `The album has room for ${room} more.` : `Up to ${AT_ONCE} photos at a time; adding the first ${AT_ONCE}.`);
    }
    if (!pick.length) return;
    const today = todayHere();
    setUpload({ done: 0, total: pick.length });
    const sent = [];
    let failed = 0;
    for (const file of pick) {
      try {
        const takenOn = (await photoDate(file)) || today;
        const url = await uploadToCloudinary(await shrinkImage(file));
        sent.push({ url, takenOn });
      } catch {
        failed++;
      }
      setUpload((u) => ({ ...u, done: u.done + 1 }));
    }
    try {
      if (sent.length) take(await addAlbumPhotos(trip._id, sent));
      if (failed) setNote(`${failed} ${failed === 1 ? "photo" : "photos"} couldn't upload.`);
    } catch (err) {
      setNote(errorText(err, "Couldn't add the photos."));
    } finally {
      setUpload(null);
    }
  };

  if (state.photos === null) {
    return <p role="status" className="py-10 text-center text-sm text-text-muted">Loading the album…</p>;
  }

  return (
    <section aria-labelledby="album-h" className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 id="album-h" className="font-display text-lg font-semibold text-text">Album</h3>
          <p className="mt-0.5 text-[13px] text-text-muted">
            Only the group sees these. {all.length} of {state.max} photos.
          </p>
        </div>
        {state.canAdd && cloudinaryConfigured && (
          <>
            <Button icon={upload ? Loader2 : ImagePlus} disabled={Boolean(upload) || room <= 0} onClick={() => fileRef.current?.click()} className={upload ? "[&_svg]:animate-spin" : ""}>
              {upload ? `Uploading ${upload.done} of ${upload.total}` : "Add photos"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                const files = [...e.target.files];
                e.target.value = "";
                addFiles(files);
              }}
            />
          </>
        )}
      </div>
      {state.canAdd && !cloudinaryConfigured && <p className="text-sm text-text-2">Photo uploads aren't switched on here.</p>}
      {!state.canAdd && <p className="text-sm text-text-2">This trip isn't in a group any more, so no new photos can go in. The ones here stay.</p>}
      {state.error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
      <p role="status" className="text-sm text-text-2 empty:hidden">{note}</p>

      {all.length > 0 && (
        <div role="group" aria-label="Whose photos" className="flex gap-2">
          {[["all", "Everyone"], ["mine", `Mine · ${mineCount}`]].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={whose === id}
              onClick={() => setWhose(id)}
              className={`min-h-[40px] rounded-full px-4 text-[13px] font-semibold ${whose === id ? "bg-text text-bg font-bold" : "border border-line text-text-2 hover:bg-raised hover:text-text"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {all.length === 0 && !state.error && (
        <div className="rounded-card border border-dashed border-line p-6 text-center">
          <p className="font-display text-lg font-semibold">No photos yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-text-2">Add photos from the trip, or open one in the group's chat and add it from there.</p>
        </div>
      )}
      {all.length > 0 && shownList.length === 0 && <p className="text-sm text-text-2">You haven't added any photos yet.</p>}

      {groups.map(([k, items]) => (
        <section key={k} aria-label={k === "none" ? "Not on a day" : dayName(trip, k)}>
          <h4 className="mb-2 text-sm font-semibold text-text">
            {k === "none" ? "Not on a day" : dayName(trip, k)}{" "}
            <span className="font-normal text-text-muted">· {items.length} {items.length === 1 ? "photo" : "photos"}</span>
          </h4>
          {k === "none" && <p className="-mt-1 mb-2 text-[13px] text-text-muted">Taken outside the trip's days, or without a date. Open one to pick its day.</p>}
          <div className="grid grid-cols-3 gap-[3px] overflow-hidden rounded-xl sm:grid-cols-4">
            {items.map((p) => (
              <Thumb key={p.id} photo={p} onOpen={() => setOpen(p.id)} />
            ))}
          </div>
        </section>
      ))}

      {openIndex >= 0 && (
        <PhotoViewer
          trip={trip}
          list={shownList}
          index={openIndex}
          onPick={setOpen}
          onClose={() => setOpen(null)}
          onChange={take}
        />
      )}
    </section>
  );
}
