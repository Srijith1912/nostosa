import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../ui";
import EditPostDialog from "./EditPostDialog";

// The ⋮ menu on your own posts, with the popups it opens. Shows only the
// actions that are passed: onEdit(id, updates), onArchive(id), onDelete(id).
export default function OwnerMenu({ post, onEdit, onArchive, onDelete, className = "" }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    // First in line for Escape, so it closes the menu and not a popup around it
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const item = (label, Icon, action, look = "text-text") =>
    action && (
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          action();
        }}
        className={`w-full min-h-[44px] flex items-center gap-3 px-4 text-sm font-medium hover:bg-raised ${look}`}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </button>
    );

  if (!onEdit && !onArchive && !onDelete) return null;
  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        aria-label="Post options"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-11 h-11 rounded-full inline-flex items-center justify-center text-text-muted hover:bg-raised hover:text-text transition"
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-44 rounded-field border border-line bg-surface py-1.5 shadow-float">
          {item("Edit", Pencil, onEdit && (() => setEditing(true)))}
          {item(post.isArchived ? "Unarchive" : "Archive", post.isArchived ? ArchiveRestore : Archive, onArchive && (() => onArchive(post._id)))}
          {item("Delete", Trash2, onDelete && (() => setConfirming(true)), "text-coral-soft light:text-coral-deep")}
        </div>
      )}
      {editing && <EditPostDialog post={post} onClose={() => setEditing(false)} onSave={(updates) => onEdit(post._id, updates)} />}
      {confirming && (
        <ConfirmDialog
          title="Delete this post?"
          body="Its comments go with it, and it can't be undone. To just hide it, archive it instead."
          confirmLabel="Delete post"
          onConfirm={() => onDelete(post._id)}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
