import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Archive, ArchiveRestore, Eraser, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../ui";
import { archiveChat, clearChat } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";

// Your own housekeeping for a chat, in Group info and a direct chat's info:
// Archive (out of Chats until someone writes again) and, for a group, Clear
// chat (the messages so far go for you alone) or, for a direct chat, Delete
// chat (the same, and it leaves your list until a new message comes).
export default function ChatKeep({ chat }) {
  const navigate = useNavigate();
  const direct = chat.kind === "direct";
  const [archived, setArchived] = useState(Boolean(chat.archived));
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => window.dispatchEvent(new Event("nostosa:groups"));

  const toggleArchive = async () => {
    setBusy(true);
    try {
      await archiveChat(chat.id, !archived);
      refresh();
      if (!archived) {
        navigate("/groups", { state: { note: `${direct ? "Chat" : chat.name} archived. It comes back to your chats when someone writes.` } });
      } else {
        setArchived(false);
        setSaid("Back in your chats.");
      }
    } catch (err) {
      setSaid(errorText(err, "Couldn't change that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    try {
      await clearChat(chat.id);
      refresh();
      if (direct) navigate("/groups", { replace: true, state: { note: "Chat deleted. It comes back if they write again, with only the new messages." } });
      else navigate(`/groups/${chat.id}`, { replace: true });
    } catch (err) {
      setSaid(errorText(err, "Couldn't do that. Try again."));
      setBusy(false);
    }
  };

  const row =
    "flex min-h-[56px] w-full items-center gap-3 px-4 py-1.5 text-left text-[15px] font-semibold transition hover:bg-surface disabled:cursor-default disabled:opacity-60";
  const icon = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-raised";
  return (
    <div className="text-left">
      {said && (
        <p role="status" className="mx-4 my-1 text-[13px] text-text-2">
          {said}
        </p>
      )}
      <button type="button" onClick={toggleArchive} disabled={busy} className={`${row} text-text`}>
        <span className={`${icon} text-text-2`} aria-hidden="true">
          {archived ? <ArchiveRestore size={19} /> : <Archive size={19} />}
        </span>
        {archived ? "Unarchive chat" : "Archive chat"}
      </button>
      <button type="button" onClick={() => setAsking(true)} disabled={busy} className={`${row} text-coral-soft light:text-coral-deep`}>
        <span className={`${icon} text-coral-soft light:text-coral-deep`} aria-hidden="true">
          {direct ? <Trash2 size={19} /> : <Eraser size={19} />}
        </span>
        {direct ? "Delete chat" : "Clear chat"}
      </button>
      {asking && (
        <ConfirmDialog
          title={direct ? "Delete this chat?" : "Clear the chat?"}
          body={
            direct
              ? `The chat and its messages go from your chats. Only for you: ${chat.name} keeps theirs. If they write again, it comes back with just the new messages.`
              : "The messages so far go for you alone. Everyone else in the group keeps them, and new messages show as usual."
          }
          confirmLabel={direct ? "Delete chat" : "Clear chat"}
          onConfirm={clear}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
