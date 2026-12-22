import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "../ui";
import { GroupTile } from "./groupParts";
import { KINDS, peopleCount } from "./groupData";
import { findGroups } from "../../services/groupService";

// Community's side card: a few public and approval groups you're not in yet
export default function GroupsToJoin() {
  const [list, setList] = useState(null);
  useEffect(() => {
    let live = true;
    findGroups()
      .then((all) => live && setList(all.filter((g) => !g.myStatus).slice(0, 3)))
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, []);
  if (!list || !list.length) return null;
  return (
    <Card as="section" className="p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-text">Groups to join</h2>
        <Link to="/groups?tab=find" className="text-[13px] font-semibold text-amber-soft light:text-amber-deep hover:underline">See all</Link>
      </div>
      <ul className="mt-3 space-y-3">
        {list.map((g) => (
          <li key={g.id}>
            <Link to={`/groups/${g.id}`} className="flex items-center gap-3 rounded-xl hover:opacity-90">
              <GroupTile group={g} size={40} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-text">{g.name}</span>
                <span className="block truncate text-[13px] text-text-muted">{KINDS[g.kind]?.label} · {peopleCount(g.memberCount)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
