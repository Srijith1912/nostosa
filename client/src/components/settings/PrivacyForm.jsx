import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth";
import { Avatar, Button, SwitchTrack } from "../ui";
import { answerFollowRequest, getFollowRequests, setPrivacy } from "../../services/userService";
import { errorText } from "../../services/serverStatus";

// Settings › Privacy: the private profile switch, and the people asking to
// follow (Accept / Decline). Turning private off lets everyone waiting in.
export default function PrivacyForm() {
  const { user, patchUser } = useAuth();
  const on = Boolean(user?.isPrivate);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [people, setPeople] = useState(null); // null while loading, or "error"

  useEffect(() => {
    let live = true;
    getFollowRequests()
      .then((u) => live && setPeople(u))
      .catch(() => live && setPeople("error"));
    return () => {
      live = false;
    };
  }, []);

  const flip = async () => {
    setBusy("switch");
    setError("");
    try {
      await setPrivacy(!on);
      patchUser({ isPrivate: !on, ...(on ? { followRequestCount: 0 } : {}) });
      if (on) setPeople([]);
    } catch (err) {
      setError(errorText(err, "Couldn't change that. Try again."));
    } finally {
      setBusy("");
    }
  };

  const answer = async (p, accept) => {
    setBusy(p.id);
    setError("");
    try {
      const r = await answerFollowRequest(p.id, accept);
      setPeople((list) => list.filter((x) => x.id !== p.id));
      patchUser({ followRequestCount: r.waiting, followerCount: r.followerCount });
    } catch (err) {
      setError(errorText(err, "Couldn't answer that. Try again."));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={flip}
        disabled={busy === "switch"}
        className="sw flex min-h-[44px] w-full items-center justify-between gap-4 text-left disabled:opacity-60"
      >
        <span>
          <span className="block text-sm font-semibold text-text">Private profile</span>
          <span className="block text-[13px] text-text-muted">
            {on ? "Only followers you say yes to see your trips, posts and passport." : "Anyone can follow you and see what you share."}
          </span>
        </span>
        <SwitchTrack on={on} />
      </button>

      {(on || (Array.isArray(people) && people.length > 0)) && (
        <div id="requests" className="scroll-mt-24">
          <h3 className="text-sm font-semibold text-text">Asking to follow you</h3>
          {people === null ? (
            <p role="status" className="mt-2 text-sm text-text-muted">Loading…</p>
          ) : people === "error" ? (
            <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">Couldn't load the requests.</p>
          ) : !people.length ? (
            <p className="mt-2 text-sm text-text-muted">Nobody is waiting.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line-soft">
              {people.map((p) => (
                <li key={p.id} className="flex min-h-[60px] flex-wrap items-center gap-3 py-2">
                  <Avatar name={p.name} src={p.profilePicture} seed={p.id} size={40} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <Link to={`/profile/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
                    {p.username && <span className="block truncate text-[13px] text-text-muted">@{p.username}</span>}
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" disabled={busy === p.id} onClick={() => answer(p, true)}>Accept</Button>
                    <Button size="sm" variant="secondary" disabled={busy === p.id} onClick={() => answer(p, false)}>Decline</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}
    </div>
  );
}
