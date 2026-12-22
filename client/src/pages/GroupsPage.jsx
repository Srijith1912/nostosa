import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, Users } from "lucide-react";
import Layout from "../components/Layout";
import { Button, Input, Tabs } from "../components/ui";
import { GroupRow } from "../components/groups/groupParts";
import { peopleCount } from "../components/groups/groupData";
import * as groups from "../services/groupService";
import { errorText } from "../services/serverStatus";

// Groups (/groups): yours, invites waiting for you, and Find groups (public
// and approval groups only; private ones never show). ?tab=find opens Find.

const TABS = [
  { id: "mine", label: "Your groups", panelId: "groups-mine" },
  { id: "find", label: "Find groups", panelId: "groups-find" },
];

export default function GroupsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "find" ? "find" : "mine";
  const setTab = (t) => setParams(t === "find" ? { tab: "find" } : {}, { replace: true });
  const note = useLocation().state?.note;

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-[34px] font-bold leading-tight tracking-[-0.02em] sm:text-[42px]">Groups</h1>
            <p className="mt-1 text-text-2">Travel together: the people, the chat and the trips, all in one place.</p>
          </div>
          <Button as={Link} to="/groups/new" icon={Plus}>New group</Button>
        </div>
        {note && <p role="status" className="mt-4 rounded-field bg-raised px-4 py-3 text-sm text-text-2">{note}</p>}
        <Tabs tabs={TABS} value={tab} onChange={setTab} variant="pill" label="Groups" className="mt-6" />
        <div role="tabpanel" id={`groups-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-5">
          {tab === "mine" ? <MyGroups onFind={() => setTab("find")} /> : <FindGroups />}
        </div>
      </div>
    </Layout>
  );
}

function MyGroups({ onFind }) {
  const [state, setState] = useState({ loading: true, groups: [], invites: [], error: "" });
  const [busy, setBusy] = useState("");
  const navigate = useNavigate();

  const load = () =>
    groups
      .myGroups()
      .then((d) => setState({ loading: false, groups: d.groups || [], invites: d.invites || [], error: "" }))
      .catch((err) => setState((s) => ({ ...s, loading: false, error: errorText(err, "Couldn't load your groups.") })));

  useEffect(() => {
    load();
  }, []);

  const answer = async (group, accept) => {
    setBusy(group.id);
    try {
      const res = await groups.answerInvite(group.id, accept);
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

  if (state.loading) return <p role="status" className="text-text-2">Loading your groups…</p>;

  return (
    <div className="space-y-6">
      {state.error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{state.error}</p>}

      {state.invites.length > 0 && (
        <section aria-labelledby="invites-h">
          <h2 id="invites-h" className="mb-2 text-sm font-bold text-text-2">Invites for you</h2>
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

      {state.groups.length ? (
        <div className="space-y-2">
          {state.groups.map((g) => (
            <GroupRow key={g.id} group={g} />
          ))}
        </div>
      ) : (
        !state.error && (
          <div className="rounded-card border border-dashed border-line p-8 text-center">
            <Users size={28} aria-hidden="true" className="mx-auto text-text-muted" />
            <p className="mt-3 font-semibold">No groups yet</p>
            <p className="mt-1 text-sm text-text-2">Make one for the people you travel with, or find one to join.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button as={Link} to="/groups/new" icon={Plus}>New group</Button>
              <Button variant="secondary" onClick={onFind} icon={Search}>Find groups</Button>
            </div>
          </div>
        )
      )}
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
