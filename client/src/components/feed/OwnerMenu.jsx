import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, Ban, Flag, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../ui";
import { opensUp, rightMenu } from "../ui/menuSide";
import EditPostDialog from "./EditPostDialog";

// A post's ⋮ menu, with the popups it opens. Shows only the actions that are
// passed: on your own, onEdit(id, updates), onArchive(id), onDelete(id); on
// someone else's, onReport() and onBlock() (blockLabel names them).
export default function OwnerMenu({ post, onEdit, onArchive, onDelete, onReport, onBlock, blockLabel = "Block", className = "" }) {
  const [open, setOpen] = useState(false); // false, or { up }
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
        className={`w-full min-h-[44px] flex items-center gap-2.5 px-3.5 text-left text-[13px] font-medium hover:bg-raised ${look}`}
      >
        <Icon size={15} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
      </button>
    );

  if (!onEdit && !onArchive && !onDelete && !onReport && !onBlock) return null;
  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        aria-label="Post options"
        aria-expanded={Boolean(open)}
        onClick={(e) => setOpen((v) => (v ? false : { up: opensUp(e.currentTarget, 230) }))}
        className="w-11 h-11 rounded-full inline-flex items-center justify-center text-text-muted hover:bg-raised hover:text-text transition"
      >
        <MoreVertical size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className={`menu-grow absolute right-0 ${rightMenu(open.up)} z-30 w-60 max-w-[calc(100vw-2rem)] rounded-field border border-line bg-surface py-1.5 shadow-float`}>
          {item("Edit", Pencil, onEdit && (() => setEditing(true)))}
          {item(post.isArchived ? "Unarchive" : "Archive", post.isArchived ? ArchiveRestore : Archive, onArchive && (() => onArchive(post._id)))}
          {item("Delete", Trash2, onDelete && (() => setConfirming(true)), "text-coral-soft light:text-coral-deep")}
          {item("Report post", Flag, onReport, "text-coral-soft light:text-coral-deep")}
          {item(blockLabel, Ban, onBlock, "text-coral-soft light:text-coral-deep")}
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
