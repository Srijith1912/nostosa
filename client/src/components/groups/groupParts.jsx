import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Crown, ShieldCheck } from "lucide-react";
import { cloudinaryConfigured, uploadToCloudinary } from "../../utils/cloudinary";
import { colorForSeed, labelClasses } from "../ui/labels";
import { KINDS, peopleCount } from "./groupData";

// Small pieces the Groups pages share: the kind chip, the group's tile, a row
// for lists, the kind picker and the photo picker.

export function KindChip({ kind, className = "" }) {
  const k = KINDS[kind] || KINDS.private;
  const Icon = k.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${labelClasses(k.color).tint} ${className}`}>
      <Icon size={12} strokeWidth={2.25} aria-hidden="true" />
      {k.label}
    </span>
  );
}

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "G";

const TILE = {
  40: "w-10 h-10 rounded-xl text-sm",
  48: "w-12 h-12 rounded-[14px] text-base",
  64: "w-16 h-16 rounded-[18px] text-xl",
  88: "w-[88px] h-[88px] rounded-3xl text-[28px]",
};

// The group's photo, or its initials on a colour picked from its id
export function GroupTile({ group, size = 48, className = "" }) {
  const box = TILE[size] || TILE[48];
  const [failed, setFailed] = useState(null);
  if (group.photo && group.photo !== failed) {
    return (
      <img
        src={group.photo}
        alt=""
        onError={() => setFailed(group.photo)}
        className={`${box} object-cover bg-raised shrink-0 ${className}`}
      />
    );
  }
  return (
    <span aria-hidden="true" className={`${box} ${labelClasses(colorForSeed(String(group.id || group.name))).solid} font-display font-bold flex items-center justify-center shrink-0 select-none ${className}`}>
      {initials(group.name)}
    </span>
  );
}

// One group in a list. `action` goes on the right (a Join button, say);
// `footer` goes on a line of its own underneath.
export function GroupRow({ group, action, note, footer }) {
  const row = (
    <div className="flex items-center gap-3">
      <Link to={`/groups/${group.id}`} className="flex items-center gap-3 min-w-0 flex-1 rounded-xl">
        <GroupTile group={group} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-semibold text-[15px] text-text">{group.name}</span>
            {group.myRole === "leader" && (
              <Crown size={15} strokeWidth={2.25} className="shrink-0 text-amber-soft light:text-amber-deep" role="img" aria-label="You lead it" />
            )}
            {group.myRole === "coleader" && (
              <ShieldCheck size={15} strokeWidth={2.25} className="shrink-0 text-violet-soft light:text-violet-deep" role="img" aria-label="You're a co-leader" />
            )}
          </span>
          <span className="mt-1 flex items-center gap-2 min-w-0 text-[13px] text-text-muted">
            <KindChip kind={group.kind} className="shrink-0" />
            <span className="truncate">{note || `${peopleCount(group.memberCount)}${group.about ? ` · ${group.about}` : ""}`}</span>
          </span>
        </span>
      </Link>
      {action}
    </div>
  );
  return (
    <div className="p-3 rounded-[16px] bg-surface border border-line">
      {row}
      {footer && <div className="mt-3 pl-[60px]">{footer}</div>}
    </div>
  );
}

// The three kinds as radio cards (New group, Group settings)
export function KindPicker({ value, onChange, name = "group-kind" }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[13px] font-semibold text-text-2">Who can join</legend>
      {Object.entries(KINDS).map(([kind, k]) => {
        const Icon = k.icon;
        const on = value === kind;
        return (
          <label
            key={kind}
            className={`flex gap-3 p-3 rounded-field border cursor-pointer transition ${
              on ? "border-accent bg-raised" : "border-line bg-surface hover:bg-raised"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={kind}
              checked={on}
              onChange={() => onChange(kind)}
              className="mt-1 h-[18px] w-[18px] shrink-0 accent-[rgb(var(--accent))]"
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-sm text-text">
                <Icon size={15} aria-hidden="true" className={labelClasses(k.color).text} />
                {k.label}
              </span>
              <span className="block mt-0.5 text-[13px] text-text-2 leading-snug">{k.text}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

// Who changes the group's trips (the trip's maker always can)
const EDIT_MODES = [
  ["anyone", "Anyone", "Members suggest changes; a leader or co-leader accepts each one before the others see it."],
  ["leaders", "Leaders only", "The leader and co-leaders edit. Everyone else looks."],
];

export function EditModePicker({ value, onChange, name = "group-edit" }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[13px] font-semibold text-text-2">Who changes the trips</legend>
      {EDIT_MODES.map(([mode, label, text]) => {
        const on = value === mode;
        return (
          <label
            key={mode}
            className={`flex gap-3 p-3 rounded-field border cursor-pointer transition ${
              on ? "border-accent bg-raised" : "border-line bg-surface hover:bg-raised"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={mode}
              checked={on}
              onChange={() => onChange(mode)}
              className="mt-1 h-[18px] w-[18px] shrink-0 accent-[rgb(var(--accent))]"
            />
            <span>
              <span className="block font-semibold text-sm text-text">{label}</span>
              <span className="block mt-0.5 text-[13px] text-text-2 leading-snug">{text}</span>
            </span>
          </label>
        );
      })}
      <p className="text-[13px] text-text-muted">Whoever made a trip can always edit it.</p>
    </fieldset>
  );
}

// Picks a group photo: uploads to Cloudinary where that's set up
export function GroupPhotoPicker({ group, photo, onChange, onError }) {
  const [busy, setBusy] = useState(false);
  const inputId = `group-photo-${group.id || "new"}`;
  if (!cloudinaryConfigured) {
    return <GroupTile group={{ ...group, photo }} size={64} />;
  }
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadToCloudinary(file));
    } catch (err) {
      onError?.(err.message || "Couldn't upload that photo.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-3">
      {photo ? (
        <GroupTile group={{ ...group, photo }} size={64} />
      ) : (
        <span aria-hidden="true" className="w-16 h-16 rounded-[18px] border border-dashed border-line bg-surface flex items-center justify-center text-text-muted shrink-0">
          <Camera size={22} />
        </span>
      )}
      <div className="flex flex-col items-start gap-1">
        <label htmlFor={inputId} className="inline-flex items-center h-9 px-4 rounded-full border border-line text-sm font-semibold text-text hover:bg-raised cursor-pointer focus-within:ring-2 focus-within:ring-accent">
          {busy ? "Uploading…" : photo ? "Change photo" : "Add a photo"}
          <input id={inputId} type="file" accept="image/*" onChange={pick} disabled={busy} className="sr-only" />
        </label>
        {photo && !busy && (
          <button type="button" onClick={() => onChange("")} className="text-[13px] text-text-muted hover:text-text px-1">
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}
