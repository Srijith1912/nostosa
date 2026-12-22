import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Settings } from "lucide-react";
import Layout from "../components/Layout";
import { Button, Tabs } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import JoinCard from "../components/groups/JoinCard";
import PeoplePanel from "../components/groups/PeoplePanel";
import TripsPanel from "../components/groups/TripsPanel";
import ChatPanel from "../components/groups/ChatPanel";
import CostsPanel from "../components/groups/CostsPanel";
import GroupSettingsDialog from "../components/groups/GroupSettingsDialog";
import { GroupTile, KindChip } from "../components/groups/groupParts";
import { peopleCount } from "../components/groups/groupData";
import { getGroup, groupByLink } from "../services/groupService";
import { errorText } from "../services/serverStatus";

// One group (/groups/:id): members see the group's tabs (Chat, Trips, Costs,
// People); anyone else sees the join card. ?tab=trips|costs|people picks the
// tab; with costs, ?trip=<id> picks one trip. The invite link (/g/:code) is GroupLinkPage below.

function Shell({ children }) {
  return (
    <Layout>
      <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
        <Link to="/groups" className="inline-flex items-center gap-1.5 h-11 -ml-1 px-1 text-sm font-semibold text-text-2 hover:text-text">
          <ArrowLeft size={16} aria-hidden="true" />
          Groups
        </Link>
        <div className="mt-3">{children}</div>
      </div>
    </Layout>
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
  const tab = ["trips", "costs", "people"].includes(params.get("tab")) ? params.get("tab") : "chat";
  const pickTab = (t) => {
    const next = new URLSearchParams(params);
    if (t === "chat") next.delete("tab");
    else next.set("tab", t);
    next.delete("trip");
    setParams(next, { replace: true });
  };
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
  const [editing, setEditing] = useState(false);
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
  }, [id, code]);

  if (state.for !== id) {
    return (
      <Shell>
        <p role="status" className="text-text-2">Loading the group…</p>
      </Shell>
    );
  }
  if (state.missing) {
    return (
      <Shell>
        <Missing text={state.missing === "Group not found" ? "We couldn't find that group." : state.missing} />
      </Shell>
    );
  }
  if (!state.group) {
    return (
      <Shell>
        <p role="alert" className="text-coral-soft light:text-coral-deep">{state.error}</p>
      </Shell>
    );
  }

  const g = state.group;
  if (!g.myRole) {
    return (
      <Shell>
        <JoinCard group={g} code={code} onChange={apply} />
      </Shell>
    );
  }

  const canLead = g.myRole === "leader" || g.myRole === "coleader";
  return (
    <Shell>
      <header className="flex items-start gap-4">
        <GroupTile group={g} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[26px] sm:text-[30px] font-bold leading-tight break-words">{g.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
            <KindChip kind={g.kind} />
            <span>{peopleCount(g.memberCount)}</span>
          </div>
          {g.about && <p className="mt-2 text-sm text-text-2 leading-relaxed">{g.about}</p>}
        </div>
        {canLead && (
          <Button variant="secondary" iconOnly icon={Settings} aria-label="Group settings" title="Group settings" onClick={() => setEditing(true)} />
        )}
      </header>

      <div className="mt-6">
        <Tabs
          label="Group"
          value={tab}
          onChange={pickTab}
          tabs={[
            { id: "chat", label: "Chat", panelId: "group-panel" },
            { id: "trips", label: "Trips", panelId: "group-panel", count: (g.trips || []).length },
            { id: "costs", label: "Costs", panelId: "group-panel" },
            { id: "people", label: "People", panelId: "group-panel", count: g.memberCount },
          ]}
        />
      </div>
      <div role="tabpanel" id="group-panel" aria-labelledby={`tab-${tab}`} className="mt-5">
        {tab === "chat" ? (
          <ChatPanel group={g} me={user?.id} onChange={apply} />
        ) : tab === "trips" ? (
          <TripsPanel group={g} onChange={apply} />
        ) : tab === "costs" ? (
          <CostsPanel group={g} me={user?.id} tripId={costTrip} onPickTrip={pickCostTrip} />
        ) : (
          <PeoplePanel group={g} me={user?.id} onChange={apply} />
        )}
      </div>

      {editing && <GroupSettingsDialog group={g} onClose={() => setEditing(false)} onChange={apply} />}
    </Shell>
  );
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

  if (state.for !== code) {
    return (
      <Shell>
        <p role="status" className="text-text-2">Opening the invite…</p>
      </Shell>
    );
  }
  if (!state.group) {
    return (
      <Shell>
        <Missing text={state.error} />
      </Shell>
    );
  }
  if (state.group.myRole) return <Navigate to={`/groups/${state.group.id}`} replace />;
  return (
    <Shell>
      <JoinCard group={state.group} code={code} onChange={apply} />
    </Shell>
  );
}
