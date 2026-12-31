import AutoRetry from "../components/AutoRetry";
import { useEffect, useState } from "react";
import BackLink from "../components/BackLink";
import ChatKeep from "../components/groups/ChatKeep";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Ban, Flag, UserRound, Wallet } from "lucide-react";
import { Avatar, Button } from "../components/ui";
import ReportDialog from "../components/safety/ReportDialog";
import BlockDialog from "../components/safety/BlockDialog";
import { acceptChat, declineChat } from "../services/dmService";
import { useAuth } from "../contexts/useAuth";
import GroupsShell, { ScreenHeader } from "../components/groups/GroupsShell";
import JoinCard from "../components/groups/JoinCard";
import PeoplePanel from "../components/groups/PeoplePanel";
import TripsPanel from "../components/groups/TripsPanel";
import ChatPanel from "../components/groups/ChatPanel";
import CostsPanel from "../components/groups/CostsPanel";
import GroupInfo from "../components/groups/GroupInfo";
import { GroupTile } from "../components/groups/groupParts";
import { getGroup, groupByLink } from "../services/groupService";
import { errorText } from "../services/serverStatus";

// One group (/groups/:id), inside the Groups panes (GroupsShell): members get
// the chat, full screen on phones, with the group's name on top (tap it for
// Group info, ?view=info) and a Costs shortcut. From Group info,
// ?tab=trips|costs|people opens that part (with costs, ?trip=<id> picks one
// trip). Anyone else gets the join card. The invite link (/g/:code) is
// GroupLinkPage below.

const SECTIONS = { trips: "Trips", costs: "Costs", people: "People" };

// A screen with a header and something scrolling under it
function Pane({ title, back = "/groups", backLabel = "Back to groups", backOnLaptop = false, children }) {
  return (
    <>
      <ScreenHeader back={back} backLabel={backLabel} backOnLaptop={backOnLaptop} title={title} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-4 sm:px-6">
        <div className="mx-auto max-w-[720px]">{children}</div>
      </div>
    </>
  );
}

// The chat's header: back to the list (phones), the group (tap for Group
// info) with who's in it, and the Costs shortcut
function ChatHeader({ group, me }) {
  const others = group.members.filter((m) => String(m.id) !== String(me)).map((m) => m.name.split(" ")[0]);
  const who = others.length ? others.slice(0, 3).join(", ") + (others.length > 3 ? ` +${others.length - 3}` : "") : "Just you";
  return (
    <header className="flex h-[60px] shrink-0 items-center gap-1 border-b border-line-soft pl-0.5 pr-1.5 lg:pl-3">
      <BackLink to="/groups" aria-label="Back" title="Back" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text lg:hidden">
        <ArrowLeft size={22} aria-hidden="true" />
      </BackLink>
      <Link to={`/groups/${group.id}?view=info`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 pr-2">
        <GroupTile group={group} size={40} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-base font-bold text-text">{group.name}</span>
          <span className="block truncate text-xs text-text-muted">{who} · tap for trips and costs</span>
        </span>
      </Link>
      <Link to={`/groups/${group.id}?tab=costs`} aria-label="Costs" title="Costs" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text">
        <Wallet size={21} aria-hidden="true" />
      </Link>
    </header>
  );
}

// A direct chat's header: back (phones), the person (tap for their info)
function DirectHeader({ chat }) {
  const p = chat.other;
  return (
    <header className="flex h-[60px] shrink-0 items-center gap-1 border-b border-line-soft pl-0.5 pr-1.5 lg:pl-3">
      <BackLink to="/groups" aria-label="Back" title="Back" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text lg:hidden">
        <ArrowLeft size={22} aria-hidden="true" />
      </BackLink>
      <Link to={`/groups/${chat.id}?view=info`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 pr-2">
        <Avatar name={chat.name} src={chat.photo} seed={p?.id} size={40} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-base font-bold text-text">{chat.name}</span>
          {p?.username && <span className="block truncate text-xs text-text-muted">@{p.username}</span>}
        </span>
      </Link>
    </header>
  );
}

// Above a request's messages: Accept or Delete (for the one asked), or a
// line saying it's waiting (for the one who wrote)
function RequestBar({ chat, onAccepted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const first = chat.name.split(" ")[0];
  if (chat.request === "outgoing") {
    return <p className="shrink-0 border-b border-line-soft bg-raised/60 px-4 py-2 text-center text-[13px] text-text-2">{first} doesn't follow you, so this is in their requests until they answer.</p>;
  }
  if (chat.request !== "incoming") return null;
  const answer = async (accept) => {
    setBusy(true);
    setError("");
    try {
      if (accept) await acceptChat(chat.id);
      else await declineChat(chat.id);
      window.dispatchEvent(new Event("nostosa:groups"));
      if (accept) onAccepted();
      else navigate("/groups?tab=requests", { replace: true });
    } catch (err) {
      setError(errorText(err, "Couldn't answer it. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="shrink-0 border-b border-line-soft bg-raised/60 px-4 py-3 text-center">
      <p className="text-sm text-text-2">You don't follow {first}. Accept, or reply, to move this into your chats.</p>
      {error && <p role="alert" className="mt-1 text-[13px] text-coral-soft light:text-coral-deep">{error}</p>}
      <div className="mt-2 flex justify-center gap-2">
        <Button className="!h-9 !px-4" disabled={busy} onClick={() => answer(true)}>Accept</Button>
        <Button variant="secondary" className="!h-9 !px-4" disabled={busy} onClick={() => answer(false)}>Delete</Button>
      </div>
    </div>
  );
}

// A direct chat's info: the person, their profile, Report and Block
function DirectInfo({ chat }) {
  const [popup, setPopup] = useState(null);
  const [said, setSaid] = useState("");
  const navigate = useNavigate();
  const p = chat.other;
  return (
    <Pane title={chat.name} back={`/groups/${chat.id}`} backLabel="Back to the chat" backOnLaptop>
      <div className="flex flex-col items-center text-center">
        <Avatar name={chat.name} src={chat.photo} seed={p?.id} size="lg" />
        <p className="mt-3 font-display text-xl font-bold text-text">{chat.name}</p>
        {p?.username && <p className="text-sm text-text-muted">@{p.username}</p>}
        {said && <p role="status" className="mt-3 rounded-field bg-raised px-4 py-2 text-sm text-text-2">{said}</p>}
        {p && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button as={Link} to={`/profile/${p.id}`} variant="secondary" icon={UserRound}>Profile</Button>
            <Button variant="secondary" icon={Flag} onClick={() => setPopup("report")}>Report</Button>
            <Button variant="secondary" icon={Ban} onClick={() => setPopup("block")}>Block</Button>
          </div>
        )}
      </div>
      <div className="-mx-4 mt-6 border-t border-line-soft pt-2">
        <ChatKeep chat={chat} />
      </div>
      {popup === "report" && (
        <ReportDialog target={{ kind: "user", id: p.id }} who={p.username ? `@${p.username}` : p.name} onSent={() => setSaid("Thanks for telling us. We'll look at it.")} onClose={() => setPopup(null)} />
      )}
      {popup === "block" && (
        <BlockDialog
          person={{ id: p.id, name: p.name, username: p.username }}
          onBlocked={() => {
            window.dispatchEvent(new Event("nostosa:groups"));
            navigate("/groups", { replace: true, state: { note: `You blocked ${p.name}. The chat is hidden, and neither of you can message the other.` } });
          }}
          onClose={() => setPopup(null)}
        />
      )}
    </Pane>
  );
}

function Missing({ text }) {
  return (
    <div className="rounded-card border border-dashed border-line p-8 text-center">
      <p className="font-semibold">{text}</p>
      <p className="mt-1 text-sm text-text-2">It may have been deleted, or it's private.</p>
      <Button as={Link} to="/groups" variant="secondary" className="mt-4">Back to groups</Button>
    </div>
  );
}

// What a page does with a group call's answer: show the new group, or go back
// to the list when it's gone or you've left
function useGroupAnswers(setGroup) {
  const navigate = useNavigate();
  return (res) => {
    if (res?.deleted) navigate("/groups", { replace: true, state: { note: "The group was deleted." } });
    else if (res?.left) navigate("/groups", { replace: true });
    else if (res?.group) setGroup(res.group);
  };
}

export default function GroupPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const code = params.get("code") || "";
  const tab = SECTIONS[params.get("tab")] ? params.get("tab") : null;
  const screen = tab || (params.get("view") === "info" ? "info" : "chat");
  // Costs: ?trip=<id> shows one trip's, none shows all of them
  const costTrip = params.get("trip") || "";
  const pickCostTrip = (t) => {
    const next = new URLSearchParams(params);
    if (t) next.set("trip", t);
    else next.delete("trip");
    setParams(next, { replace: true });
  };
  const { user } = useAuth();
  const [state, setState] = useState({ for: null, group: null, error: "", missing: "" });
  const [attempt, setAttempt] = useState(0); // AutoRetry asks again
  const setGroup = (group) => setState((s) => ({ ...s, group }));
  const apply = useGroupAnswers(setGroup);

  useEffect(() => {
    let live = true;
    getGroup(id, code)
      .then((group) => live && setState({ for: id, group, error: "", missing: "" }))
      .catch((err) => {
        if (!live) return;
        if (err.response?.status === 404) setState({ for: id, group: null, error: "", missing: err.response.data?.message || "Group not found" });
        else setState({ for: id, group: null, error: errorText(err, "Couldn't load the group."), missing: "" });
      });
    return () => {
      live = false;
    };
  }, [id, code, attempt]);

  let body;
  const g = state.group;
  if (state.for !== id) {
    body = (
      <Pane title="Group">
        <p role="status" className="text-text-2">Loading the group…</p>
      </Pane>
    );
  } else if (state.missing) {
    body = (
      <Pane title="Group">
        <Missing text={state.missing === "Group not found" ? "We couldn't find that group." : state.missing} />
      </Pane>
    );
  } else if (!g) {
    body = (
      <Pane title="Group">
        <p role="alert" className="text-coral-soft light:text-coral-deep">{state.error}</p>
        <AutoRetry
          name={`group:${id}`}
          className="mt-4 !items-start"
          onRetry={() => {
            setState((s) => ({ ...s, for: null }));
            setAttempt((n) => n + 1);
          }}
        />
      </Pane>
    );
  } else if (g.kind === "direct") {
    body =
      screen === "info" ? (
        <DirectInfo chat={g} />
      ) : (
        <>
          <h1 className="sr-only">Chat with {g.name}</h1>
          <DirectHeader chat={g} />
          <RequestBar chat={g} onAccepted={() => setGroup({ ...g, request: null })} />
          <ChatPanel group={g} me={user?.id} onChange={apply} />
        </>
      );
  } else if (!g.myRole) {
    body = (
      <Pane title={g.name}>
        <JoinCard group={g} code={code} onChange={apply} />
      </Pane>
    );
  } else if (screen === "info") {
    body = <GroupInfo group={g} me={user?.id} onChange={apply} />;
  } else if (tab) {
    body = (
      <Pane title={SECTIONS[tab]} back={`/groups/${g.id}?view=info`} backLabel="Back to group info" backOnLaptop>
        {tab === "trips" ? (
          <TripsPanel group={g} onChange={apply} />
        ) : tab === "costs" ? (
          <CostsPanel group={g} me={user?.id} tripId={costTrip} onPickTrip={pickCostTrip} />
        ) : (
          <PeoplePanel group={g} me={user?.id} onChange={apply} />
        )}
      </Pane>
    );
  } else {
    body = (
      <>
        <h1 className="sr-only">{g.name}</h1>
        <ChatHeader group={g} me={user?.id} />
        <ChatPanel group={g} me={user?.id} onChange={apply} />
      </>
    );
  }

  return <GroupsShell activeId={id}>{body}</GroupsShell>;
}

// The invite link (/g/:code): members go straight to the group; others get
// the join card, with the code so a private group lets them ask
export function GroupLinkPage() {
  const { code } = useParams();
  const [state, setState] = useState({ for: null, group: null, error: "" });
  const setGroup = (group) => setState((s) => ({ ...s, group }));
  const apply = useGroupAnswers(setGroup);

  useEffect(() => {
    let live = true;
    groupByLink(code)
      .then((group) => live && setState({ for: code, group, error: "" }))
      .catch((err) => live && setState({ for: code, group: null, error: errorText(err, "Couldn't open the invite link.") }));
    return () => {
      live = false;
    };
  }, [code]);

  if (state.group?.myRole) return <Navigate to={`/groups/${state.group.id}`} replace />;
  return (
    <GroupsShell>
      <Pane title={state.group?.name || "Invite"}>
        {state.for !== code ? (
          <p role="status" className="text-text-2">Opening the invite…</p>
        ) : !state.group ? (
          <Missing text={state.error} />
        ) : (
          <JoinCard group={state.group} code={code} onChange={apply} />
        )}
      </Pane>
    </GroupsShell>
  );
}
