import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Flag, LogOut, Luggage, Navigation, Settings, UserPlus, UsersRound, Wallet } from "lucide-react";
import ReportDialog from "../safety/ReportDialog";
import SmartImage from "../SmartImage";
import { Avatar } from "../ui";
import { ScreenHeader } from "./GroupsShell";
import GroupSettingsDialog from "./GroupSettingsDialog";
import InviteDialog from "./InviteDialog";
import { LeaveDialog } from "./PeoplePanel";
import { GroupTile } from "./groupParts";
import { KINDS, peopleCount } from "./groupData";
import * as groups from "../../services/groupService";
import { errorText } from "../../services/serverStatus";
import { money } from "../../utils/money";
import { formatTripDates } from "../../utils/tripOptions";

// Group info (/groups/:id?view=info), behind the chat's name: the group, four
// round buttons (Trips, Costs, People, Invite), then the trips, where the
// money stands for you, who's in it, sharing your location (later) and
// leaving. The leader and co-leaders get the settings gear.

const leads = (role) => role === "leader" || role === "coleader";
const sameId = (a, b) => String(a) === String(b);
const firstName = (name = "") => name.split(" ")[0] || "Someone";
const ROLE_LINE = { leader: "you lead it", coleader: "you're a co-leader" };

function Quick({ to, onClick, icon, label, count }) {
  const Icon = icon;
  const inside = (
    <>
      <span className="grid h-12 w-12 place-items-center rounded-full border border-line bg-surface text-amber-soft light:text-amber-deep">
        <Icon size={22} aria-hidden="true" />
      </span>
      <span>
        {label}
        {count != null && <span className="ml-1 font-medium text-text-muted">{count}</span>}
      </span>
    </>
  );
  const look = "flex flex-1 flex-col items-center gap-1.5 rounded-2xl py-2.5 text-[13px] font-semibold text-text transition hover:bg-surface";
  return to ? (
    <Link to={to} className={look}>
      {inside}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={look}>
      {inside}
    </button>
  );
}

function Row({ to, left, main, sub, right, tone = "text-text", onClick, disabled = false }) {
  const inside = (
    <>
      {left}
      <span className="min-w-0 flex-1 leading-tight">
        <span className={`block truncate text-[15px] font-semibold ${tone}`}>{main}</span>
        {sub && <span className="mt-0.5 block truncate text-xs text-text-muted">{sub}</span>}
      </span>
      {right === undefined ? <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-text-muted" /> : right}
    </>
  );
  const look = `flex min-h-[56px] w-full items-center gap-3 px-4 py-1.5 text-left ${disabled ? "" : "transition hover:bg-surface"}`;
  if (to) return <Link to={to} className={look}>{inside}</Link>;
  if (onClick || disabled) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} aria-disabled={disabled || undefined} className={`${look} disabled:cursor-default`}>
        {inside}
      </button>
    );
  }
  return <div className={look}>{inside}</div>;
}

const Heading = ({ children }) => <h3 className="mb-1 px-4 text-[13px] font-bold tracking-[0.02em] text-text-muted">{children}</h3>;
const Icon = ({ icon, className = "text-text-2" }) => {
  const I = icon;
  return (
    <span className={`grid h-11 w-11 shrink-0 place-items-center ${className}`}>
      <I size={22} aria-hidden="true" />
    </span>
  );
};

// Where the money stands for you, in the group's first currency with costs
function costLine(data, me) {
  if (!data) return { main: "Loading the costs…", sub: "", tone: "text-text-2" };
  if (data === "error") return { main: "Costs", sub: "Couldn't load them here. Open Costs to try again.", tone: "text-text" };
  if (!data.balances.length) return { main: "Nothing spent yet", sub: "Add what you spend together", tone: "text-text" };
  const b = data.balances[0];
  const mine = b.people.find((p) => sameId(p.id, me))?.net || 0;
  const nameOf = (u) => firstName(data.people[u]?.name);
  const owesMe = b.settle.filter((s) => sameId(s.to, me)).map((s) => nameOf(s.from));
  const iOwe = b.settle.filter((s) => sameId(s.from, me)).map((s) => nameOf(s.to));
  const who = owesMe.length ? `${owesMe.join(", ")} ${owesMe.length === 1 ? "owes" : "owe"} you` : iOwe.length ? `You owe ${iOwe.join(", ")}` : "";
  const more = data.balances.length > 1 ? ` · and ${data.balances.length - 1} more currency` : "";
  const sub = [who, `${money(b.total, b.currency)} spent in all`].filter(Boolean).join(" · ") + more;
  if (mine > 0) return { main: `You're owed ${money(mine, b.currency)}`, sub, tone: "text-lime light:text-lime-deep" };
  if (mine < 0) return { main: `You owe ${money(-mine, b.currency)}`, sub, tone: "text-coral-soft light:text-coral-deep" };
  return { main: "You're all square", sub, tone: "text-text" };
}

export default function GroupInfo({ group, me, onChange }) {
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [costs, setCosts] = useState(null);
  const [error, setError] = useState("");
  const base = `/groups/${group.id}`;
  const canLead = leads(group.myRole);
  const trips = group.trips || [];
  const others = group.members.filter((m) => !sameId(m.id, me));
  const self = group.members.find((m) => sameId(m.id, me));
  const stack = [self, ...others].filter(Boolean).slice(0, 3);
  const names = [`You${group.myRole === "leader" ? " (leader)" : ""}`, ...others.slice(0, 3).map((m) => firstName(m.name))];
  const peopleText = names.join(", ") + (others.length > 3 ? ` and ${others.length - 3} more` : "");

  useEffect(() => {
    let live = true;
    groups
      .listCosts(group.id)
      .then((d) => live && setCosts(d))
      .catch(() => live && setCosts("error"));
    return () => {
      live = false;
    };
  }, [group.id]);

  const leave = async () => {
    setError("");
    try {
      onChange(await groups.leaveGroup(group.id));
    } catch (err) {
      setError(errorText(err, "Couldn't leave. Try again."));
    }
  };

  const cost = costLine(costs, me);
  const kind = KINDS[group.kind] || KINDS.private;

  return (
    <>
      <ScreenHeader back={base} backLabel="Back to the chat" backOnLaptop title="Group info">
        {canLead && (
          <button
            type="button"
            aria-label="Group settings"
            title="Group settings"
            onClick={() => setEditing(true)}
            className="grid h-11 w-11 place-items-center rounded-full text-text-2 transition hover:bg-raised hover:text-text"
          >
            <Settings size={21} aria-hidden="true" />
          </button>
        )}
      </ScreenHeader>

      <div className="min-h-0 flex-1 overflow-y-auto pb-8">
        <div className="mx-auto max-w-xl">
          <div className="flex flex-col items-center px-6 pb-3 pt-5 text-center">
            <GroupTile group={group} size={88} />
            <p className="mt-3 font-display text-2xl font-bold leading-tight text-text break-words">{group.name}</p>
            <p className="mt-1 text-[13px] text-text-muted">
              {[kind.label, peopleCount(group.memberCount), ROLE_LINE[group.myRole]].filter(Boolean).join(" · ")}
            </p>
            {group.about && <p className="mt-2 text-sm leading-relaxed text-text-2">{group.about}</p>}
          </div>

          <nav aria-label="Group sections" className="flex gap-1 border-b border-line-soft px-3 pb-3">
            <Quick to={`${base}?tab=trips`} icon={Luggage} label="Trips" count={trips.length} />
            <Quick to={`${base}?tab=costs`} icon={Wallet} label="Costs" />
            <Quick to={`${base}?tab=people`} icon={UsersRound} label="People" count={group.memberCount} />
            <Quick onClick={() => setInviting(true)} icon={UserPlus} label="Invite" />
          </nav>

          {error && <p role="alert" className="px-4 pt-3 text-sm text-coral-soft light:text-coral-deep">{error}</p>}

          <section aria-labelledby="info-trips" className="pt-4">
            <Heading>
              <span id="info-trips">TRIPS</span>
            </Heading>
            {trips.length ? (
              <ul>
                {trips.map((t) => (
                  <li key={t.id}>
                    <Row
                      to={`/trips/${t.id}`}
                      left={
                        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[10px] bg-raised">
                          <SmartImage query={t.imageQuery || t.destination} alt="" size={200} className="absolute inset-0 h-full w-full object-cover" />
                        </span>
                      }
                      main={t.title}
                      sub={[t.madeBy && (sameId(t.madeBy.id, me) ? "Yours" : `${firstName(t.madeBy.name)}'s`), formatTripDates(t.startDate, t.duration) || `${t.duration} ${Number(t.duration) === 1 ? "day" : "days"}`].filter(Boolean).join(" · ")}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Row to={`${base}?tab=trips`} left={<Icon icon={Luggage} />} main="Add a trip" sub="Plan it together, with the costs on it" />
            )}
          </section>

          <section aria-labelledby="info-costs" className="pt-3">
            <Heading>
              <span id="info-costs">COSTS</span>
            </Heading>
            <Row to={`${base}?tab=costs`} left={<Icon icon={Wallet} className="text-lime light:text-lime-deep" />} main={cost.main} sub={cost.sub} tone={cost.tone} />
          </section>

          <section aria-labelledby="info-people" className="pt-3">
            <Heading>
              <span id="info-people">PEOPLE</span>
            </Heading>
            <Row
              to={`${base}?tab=people`}
              left={
                <span className="flex shrink-0" aria-hidden="true">
                  {stack.map((m, i) => (
                    <span key={m.id} className={`flex rounded-full ${i ? "-ml-2 ring-2 ring-bg" : ""}`}>
                      <Avatar name={m.name} src={m.profilePicture} seed={m.id} size={i ? 30 : 34} />
                    </span>
                  ))}
                </span>
              }
              main={<span className="text-sm font-normal text-text-2">{peopleText}</span>}
            />
          </section>

          <section aria-label="More" className="mt-3 border-t border-line-soft pt-2">
            <Row
              disabled
              left={<Icon icon={Navigation} className="text-text-muted" />}
              main="Share my location"
              sub="Later: only with this group, off until you turn it on"
              tone="text-text-muted"
              right={<span className="shrink-0 text-xs font-semibold text-text-muted">Later</span>}
            />
            <Row
              onClick={() => setLeaving(true)}
              left={<Icon icon={LogOut} className="text-coral-soft light:text-coral-deep" />}
              main="Leave the group"
              tone="text-coral-soft light:text-coral-deep"
              right={null}
            />
            {group.myRole !== "leader" && (
              <Row
                onClick={() => setReporting(true)}
                left={<Icon icon={Flag} className="text-text-muted" />}
                main={reported ? "Reported. Thanks for telling us." : "Report the group"}
                tone="text-text-2"
                right={null}
              />
            )}
          </section>
        </div>
      </div>

      {editing && <GroupSettingsDialog group={group} onClose={() => setEditing(false)} onChange={onChange} />}
      {inviting && <InviteDialog group={group} canLead={canLead} onClose={() => setInviting(false)} onChange={onChange} />}
      {reporting && (
        <ReportDialog target={{ kind: "group", id: group.id }} who={group.name} onSent={() => setReported(true)} onClose={() => setReporting(false)} />
      )}
      {leaving && <LeaveDialog group={group} me={me} onClose={() => setLeaving(false)} onLeave={leave} />}
    </>
  );
}
