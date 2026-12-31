import AutoRetry from "../components/AutoRetry";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Wallet } from "lucide-react";
import { Button } from "../components/ui";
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
      <Link to="/groups" aria-label="Back to groups" title="Back to groups" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text lg:hidden">
        <ArrowLeft size={22} aria-hidden="true" />
      </Link>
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
