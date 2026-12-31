import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Button, ConfirmDialog, Dialog } from "../ui";
import { getFollowers, getFollowing, removeFollower, toggleFollow } from "../../services/userService";

// Someone's followers (kind="followers") or the people they follow
// (kind="following"), each with a Follow button for the viewer. On your own
// followers list each person also has Remove.
// onFollowed(change): the viewer followed (1) or unfollowed (-1) somebody here
// onRemoved(): the viewer took somebody off their followers
export default function PeopleDialog({ userId, viewer, kind, title, onFollowed, onRemoved, onClose }) {
  const [people, setPeople] = useState(null); // null while loading, or "error"
  const [following, setFollowing] = useState(new Set());
  const [asking, setAsking] = useState(null); // { what: "unfollow" | "remove", person }
  const [said, setSaid] = useState("");
  const ownFollowers = kind === "followers" && userId === viewer.id;

  useEffect(() => {
    let active = true;
    const list = kind === "followers" ? getFollowers(userId) : getFollowing(userId);
    const mine = kind === "following" && userId === viewer.id ? list : getFollowing(viewer.id);
    Promise.all([list, mine])
      .then(([found, followed]) => {
        if (!active) return;
        setFollowing(new Set((followed || []).map((p) => p._id)));
        setPeople(found || []);
      })
      .catch(() => active && setPeople("error"));
    return () => {
      active = false;
    };
  }, [userId, viewer.id, kind]);

  const follow = async (id) => {
    const change = following.has(id) ? -1 : 1;
    const flip = () =>
      setFollowing((ids) => {
        const next = new Set(ids);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    flip();
    onFollowed(change);
    try {
      await toggleFollow(id);
    } catch {
      flip();
      onFollowed(-change);
    }
  };

  const remove = async (person) => {
    const before = people;
    setPeople((all) => all.filter((p) => p._id !== person._id));
    try {
      await removeFollower(person._id);
      onRemoved?.();
      setSaid(`${person.name} no longer follows you.`);
    } catch {
      setPeople(before);
      setSaid("Couldn't remove them. Try again.");
    }
  };

  return (
    <Dialog label={title} onClose={onClose} className="max-w-md p-5">
      <h2 className="pr-12 font-display text-xl font-semibold">{title}</h2>
      <p role="status" className={said ? "mt-2 text-[13px] text-text-2" : "sr-only"}>
        {said}
      </p>
      {people === null ? (
        <p role="status" className="py-8 text-sm text-text-muted">Loading…</p>
      ) : people === "error" ? (
        <p role="alert" className="py-8 text-sm text-text-2">Couldn't load this list. Close it and try again.</p>
      ) : people.length === 0 ? (
        <p className="py-8 text-sm text-text-2">Nobody here yet.</p>
      ) : (
        <ul className="mt-4 space-y-1">
          {people.map((p) => (
            <li key={p._id} className="flex items-center gap-2 py-1.5">
              <Link to={`/profile/${p._id}`} onClick={onClose} className="group/person flex min-h-[44px] min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.name} src={p.profilePicture} seed={p._id} size={44} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold underline-offset-4 group-hover/person:underline">{p._id === viewer.id ? "You" : p.name}</span>
                  {p.homeCountry && <span className="block truncate text-[13px] text-text-muted">{p.homeCountry}</span>}
                </span>
              </Link>
              {p._id !== viewer.id && (
                <Button
                  size="sm"
                  variant={following.has(p._id) ? "ghost" : "secondary"}
                  aria-pressed={following.has(p._id)}
                  aria-label={`${following.has(p._id) ? "Following" : "Follow"} ${p.name}`}
                  onClick={() => (following.has(p._id) ? setAsking({ what: "unfollow", person: p }) : follow(p._id))}
                >
                  {following.has(p._id) ? "Following" : "Follow"}
                </Button>
              )}
              {ownFollowers && (
                <Button size="sm" variant="secondary" aria-label={`Remove ${p.name} from your followers`} onClick={() => setAsking({ what: "remove", person: p })}>
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {asking?.what === "unfollow" && (
        <ConfirmDialog
          title={`Unfollow ${asking.person.name}?`}
          body="Their posts leave your Following feed. You can follow again any time."
          confirmLabel="Unfollow"
          cancelLabel="Keep following"
          onConfirm={() => follow(asking.person._id)}
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.what === "remove" && (
        <ConfirmDialog
          title={`Remove ${asking.person.name}?`}
          body="They stop following you. They aren't told, and they can follow you again."
          confirmLabel="Remove"
          onConfirm={() => remove(asking.person)}
          onClose={() => setAsking(null)}
        />
      )}
    </Dialog>
  );
}
