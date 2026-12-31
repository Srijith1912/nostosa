import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, MessageCircle, Search, UserPlus } from "lucide-react";
import { Button, Input } from "../components/ui";
import GroupsShell, { ScreenHeader } from "../components/groups/GroupsShell";
import { GroupRow, GroupTile } from "../components/groups/groupParts";
import { peopleCount } from "../components/groups/groupData";
import * as groups from "../services/groupService";
import { acceptChat, declineChat } from "../services/dmService";
import { ChatTile } from "../components/groups/ChatList";
import { errorText } from "../services/serverStatus";

// Groups (/groups): your groups as a chat list (components/groups/ChatList).
// ?tab=find is Find groups (public and approval groups; private ones never
// show), ?tab=invites the invites waiting for you and the people waiting for
// your yes. Phones show one of these at a time; laptops keep the list on the
// left and show the rest beside it.

export default function GroupsPage() {
  const [params] = useSearchParams();
  const tab = ["find", "invites", "requests"].includes(params.get("tab")) ? params.get("tab") : null;
  const note = useLocation().state?.note;

  return (
    <GroupsShell list={!tab} note={tab ? undefined : note}>
      {tab === "find" ? (
        <Screen title="Find groups">
          <FindGroups />
        </Screen>
      ) : tab === "invites" ? (
        <Screen title="Invites and requests">
          <Waiting />
        </Screen>
      ) : tab === "requests" ? (
        <Screen title="Message requests">
          <MessageRequests />
        </Screen>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <MessageCircle size={36} aria-hidden="true" className="text-text-muted" />
          <p className="mt-3 font-semibold text-text">Pick a chat to open it</p>
          <p className="mt-1 max-w-xs text-sm text-text-2">A group's trips, costs and people are behind its name at the top.</p>
        </div>
      )}
    </GroupsShell>
  );
}

function Screen({ title, children }) {
  return (
    <>
      <ScreenHeader back="/groups" backLabel="Back to groups" title={title} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-4 sm:px-6">
        <div className="mx-auto max-w-[720px]">{children}</div>
      </div>
    </>
  );
}

// Invites for you (Accept / No thanks) and, for leaders, groups with people
// waiting for a yes (answered on that group's People)
function Waiting() {
  const [state, setState] = useState({ loading: true, invites: [], requests: [], error: "" });
  const [busy, setBusy] = useState("");
  const navigate = useNavigate();

  const load = () =>
    groups
      .myGroups()
      .then((d) => setState({ loading: false, invites: d.invites || [], requests: d.requests || [], error: "" }))
      .catch((err) => setState((s) => ({ ...s, loading: false, error: errorText(err, "Couldn't load your invites.") })));

  useEffect(() => {
    load();
  }, []);

  const answer = async (group, accept) => {
    setBusy(group.id);
    try {
      const res = await groups.answerInvite(group.id, accept);
      window.dispatchEvent(new Event("nostosa:groups"));
      if (accept && res.outcome === "joined") {
        navigate(`/groups/${group.id}`);
        return;
      }
      await load();
    } catch (err) {
      setState((s) => ({ ...s, error: errorText(err, "Couldn't answer the invite.") }));
    } finally {
      setBusy("");
    }
  };

  if (state.loading) return <p role="status" className="text-text-2">Loading…</p>;
  const none = !state.invites.length && !state.requests.length;

  return (
    <div className="space-y-6">
      {state.error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
      {none && !state.error && <p className="text-text-2">Nothing waiting. Invites and requests to join show up here.</p>}

      {state.invites.length > 0 && (
        <section aria-labelledby="invites-h">
          <h3 id="invites-h" className="mb-2 text-sm font-bold text-text-2">Invites for you</h3>
          <div className="space-y-2">
            {state.invites.map((g) => (
              <GroupRow
                key={g.id}
                group={g}
                note={`${g.invitedBy ? `${g.invitedBy.name} invited you` : "You're invited"} · ${peopleCount(g.memberCount)}`}
                footer={
                  <span className="flex gap-2">
                    <Button className="!h-9 !px-4" disabled={busy === g.id} onClick={() => answer(g, true)}>Accept</Button>
                    <Button variant="secondary" className="!h-9 !px-4" disabled={busy === g.id} onClick={() => answer(g, false)} aria-label={`No thanks to ${g.name}`}>No thanks</Button>
                  </span>
                }
              />
            ))}
          </div>
        </section>
      )}

      {state.requests.length > 0 && (
        <section aria-labelledby="requests-h">
          <h3 id="requests-h" className="mb-2 text-sm font-bold text-text-2">Waiting for your yes</h3>
          <ul className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
            {state.requests.map((r) => (
              <li key={r.id}>
                <Link to={`/groups/${r.id}?tab=people`} className="flex min-h-[60px] items-center gap-3 px-3 py-2 transition hover:bg-raised">
                  <GroupTile group={r} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-text">{r.name}</span>
                    <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
                      <UserPlus size={14} aria-hidden="true" />
                      {r.count === 1 ? "1 person wants to join" : `${r.count} people want to join`}
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// People you don't follow who wrote to you: open it to read, Accept moves it
// into your chats (so does answering), Delete turns it down
function MessageRequests() {
  const [state, setState] = useState({ loading: true, list: [], error: "" });
  const [busy, setBusy] = useState("");
  const navigate = useNavigate();

  const load = () =>
    groups
      .myGroups()
      .then((d) => setState({ loading: false, list: d.dmRequests || [], error: "" }))
      .catch((err) => setState((s) => ({ ...s, loading: false, error: errorText(err, "Couldn't load your requests.") })));

  useEffect(() => {
    load();
  }, []);

  const answer = async (c, accept) => {
    setBusy(c.id);
    try {
      if (accept) await acceptChat(c.id);
      else await declineChat(c.id);
      window.dispatchEvent(new Event("nostosa:groups"));
      if (accept) return navigate(`/groups/${c.id}`);
      await load();
    } catch (err) {
      setState((s) => ({ ...s, error: errorText(err, "Couldn't answer it. Try again.") }));
    } finally {
      setBusy("");
    }
  };

  if (state.loading) return <p role="status" className="text-text-2">Loading…</p>;
  return (
    <div>
      <p className="text-sm text-text-2">From people you don't follow. Accept or reply to move one into your chats.</p>
      {state.error && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
      {!state.list.length && !state.error && <p className="mt-4 text-text-2">No requests right now.</p>}
      <ul className="mt-4 space-y-2">
        {state.list.map((c) => (
          <li key={c.id} className="rounded-card border border-line bg-surface p-3">
            <Link to={`/groups/${c.id}`} className="flex items-center gap-3">
              <ChatTile g={c} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-text">{c.name}</span>
                <span className="block truncate text-[13px] text-text-muted">{c.last?.text}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
            </Link>
            <span className="mt-3 flex gap-2">
              <Button className="!h-9 !px-4" disabled={busy === c.id} onClick={() => answer(c, true)}>Accept</Button>
              <Button variant="secondary" className="!h-9 !px-4" disabled={busy === c.id} onClick={() => answer(c, false)} aria-label={`Delete the request from ${c.name}`}>Delete</Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FindGroups() {
  const [q, setQ] = useState("");
  const [state, setState] = useState({ loading: true, groups: [], error: "", for: null });
  const [busy, setBusy] = useState("");
  const navigate = useNavigate();

  // A short wait after typing, so each letter isn't a search
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      groups
        .findGroups(q.trim())
        .then((list) => live && setState({ loading: false, groups: list, error: "", for: q.trim() }))
        .catch((err) => live && setState({ loading: false, groups: [], error: errorText(err, "Couldn't search groups."), for: q.trim() }));
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const join = async (g) => {
    setBusy(g.id);
    try {
      const res = await groups.joinGroup(g.id);
      if (res.outcome === "joined") {
        navigate(`/groups/${g.id}`);
        return;
      }
      setState((s) => ({ ...s, groups: s.groups.map((x) => (x.id === g.id ? { ...x, myStatus: "requested" } : x)) }));
    } catch (err) {
      setState((s) => ({ ...s, error: errorText(err, "Couldn't join that group.") }));
    } finally {
      setBusy("");
    }
  };

  const actionFor = (g) => {
    if (g.myStatus === "member") return <span className="shrink-0 text-[13px] text-text-muted">You're in</span>;
    if (g.myStatus === "requested") return <span className="shrink-0 text-[13px] text-text-muted">Asked</span>;
    if (g.myStatus === "invited") {
      return <Button as={Link} to={`/groups/${g.id}`} variant="secondary" className="!h-9 !px-4 shrink-0">Invited</Button>;
    }
    if (g.kind === "public") {
      return <Button variant="light" className="!h-9 !px-4 shrink-0" disabled={busy === g.id} onClick={() => join(g)}>Join</Button>;
    }
    return <Button variant="secondary" className="!h-9 !px-4 shrink-0" disabled={busy === g.id} onClick={() => join(g)}>Ask to join</Button>;
  };

  return (
    <div>
      <label htmlFor="group-search" className="block mb-1.5 text-[13px] text-text-muted">
        Public and approval groups. Private ones never show here.
      </label>
      <Input id="group-search" icon={Search} type="search" placeholder="Search by name or place" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {state.error && <p role="alert" className="mt-3 text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}
      <div className="mt-4 space-y-2" aria-busy={state.loading}>
        {state.loading ? (
          <p role="status" className="text-text-2">Looking…</p>
        ) : state.groups.length ? (
          state.groups.map((g) => <GroupRow key={g.id} group={g} action={actionFor(g)} />)
        ) : (
          <p role="status" className="text-text-2">{state.for ? `No groups match "${state.for}".` : "No public groups yet. Make the first one."}</p>
        )}
      </div>
    </div>
  );
}
