import { useEffect, useId, useState } from "react";
import { AtSign, Check, Copy, RefreshCw, Share2 } from "lucide-react";
import { Avatar, Button, Dialog } from "../ui";
import * as groups from "../../services/groupService";
import { searchUsers } from "../../services/userService";
import { errorText } from "../../services/serverStatus";

// Invite to a group: find people by @username (or name), or send the invite
// link. Invited people see it in their bell and join only if they accept.
export default function InviteDialog({ group, canLead, onClose, onChange }) {
  const titleId = useId();
  const [q, setQ] = useState("");
  const [found, setFound] = useState({ for: "", users: [] });
  const [sent, setSent] = useState(() => new Set());
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  const query = q.trim().replace(/^@/, "");
  useEffect(() => {
    if (query.length < 2) return undefined;
    let live = true;
    const t = setTimeout(() => {
      searchUsers(query)
        .then((users) => live && setFound({ for: query, users }))
        .catch(() => live && setFound({ for: query, users: [] }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  const memberIds = new Set(group.members.map((m) => String(m.id)));
  const invitedIds = new Set([...group.invites.map((i) => String(i.user.id)), ...sent]);
  const results = query.length >= 2 && found.for === query ? found.users : [];

  const sendInvite = async (u) => {
    setBusy(u.id);
    setMsg({ type: "", text: "" });
    try {
      const res = await groups.invite(group.id, u.id);
      setSent((s) => new Set([...s, String(u.id)]));
      setMsg({ type: "ok", text: res.message === "Invite sent." ? `Invite sent to ${u.name}.` : res.message });
      onChange(res);
    } catch (err) {
      setMsg({ type: "error", text: errorText(err, "Couldn't send the invite.") });
    } finally {
      setBusy("");
    }
  };

  const link = groups.inviteUrl(group.inviteCode);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setMsg({ type: "error", text: "Couldn't copy. Select the link and copy it." });
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: group.name, text: `Join ${group.name} on Nostosa`, url: link });
    } catch {
      /* closed the share sheet */
    }
  };
  const renew = async () => {
    setBusy("link");
    try {
      onChange(await groups.newInviteLink(group.id));
      setMsg({ type: "ok", text: "New link made. The old one doesn't work any more." });
    } catch (err) {
      setMsg({ type: "error", text: errorText(err, "Couldn't make a new link.") });
    } finally {
      setBusy("");
    }
  };

  const linkNote =
    group.kind === "public"
      ? "Anyone who opens the link can join straight away."
      : "People who open the link wait for the leader or a co-leader to let them in.";

  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <div className="p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Invite to {group.name}</h2>

        <label htmlFor="invite-search" className="mt-5 block mb-1.5 text-[13px] font-semibold text-text-2">By username</label>
        <div className="relative">
          <AtSign size={16} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            id="invite-search"
            data-autofocus
            type="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="username or name"
            className="w-full h-12 rounded-field border border-line bg-bg pl-10 pr-4 text-[15px] text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <ul aria-label="People found" className="mt-2">
          {results.map((u) => {
            const id = String(u.id);
            const state = memberIds.has(id) ? "member" : invitedIds.has(id) ? "invited" : null;
            return (
              <li key={id} className="flex items-center gap-3 min-h-[56px] border-b border-line last:border-0">
                <Avatar name={u.name} src={u.profilePicture} seed={id} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.name}</span>
                  <span className="block truncate text-[13px] text-text-muted">@{u.username}</span>
                </span>
                {state === "member" ? (
                  <span className="text-[13px] text-text-muted">In the group</span>
                ) : state === "invited" ? (
                  <span className="inline-flex items-center gap-1 text-[13px] text-text-muted"><Check size={14} aria-hidden="true" />Invited</span>
                ) : (
                  <Button variant="light" className="!h-9 !px-4" disabled={busy === id} onClick={() => sendInvite(u)} aria-label={`Invite ${u.name}`}>
                    Invite
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {query.length >= 2 && found.for === query && !results.length && (
          <p className="mt-2 text-sm text-text-2">Nobody by that name yet.</p>
        )}
        <p className="mt-2 text-[13px] text-text-muted">They get an invite in their bell and join only if they accept.</p>

        <div className="my-5 h-px bg-line" />

        <p className="mb-1.5 text-[13px] font-semibold text-text-2">Or send the invite link</p>
        <div className="flex items-center gap-2 h-12 rounded-field border border-line bg-bg pl-4 pr-1.5">
          <span className="min-w-0 flex-1 truncate text-sm text-text-2">{link.replace(/^https?:\/\//, "")}</span>
          <Button className="!h-9 !px-4" icon={copied ? Check : Copy} onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {typeof navigator !== "undefined" && navigator.share && (
            <Button variant="secondary" icon={Share2} className="!h-10" onClick={share}>Share…</Button>
          )}
          {canLead && (
            <Button variant="secondary" icon={RefreshCw} className="!h-10" disabled={busy === "link"} onClick={renew}>Make a new link</Button>
          )}
        </div>
        <p className="mt-2 text-[13px] text-text-muted leading-snug">
          {linkNote}
          {canLead ? " A new link stops the old one working." : ""}
        </p>
        {msg.text && (
          <p role={msg.type === "error" ? "alert" : "status"} className={`mt-3 text-sm ${msg.type === "error" ? "text-coral-soft light:text-coral-deep" : "text-teal-soft light:text-teal-deep"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </Dialog>
  );
}
