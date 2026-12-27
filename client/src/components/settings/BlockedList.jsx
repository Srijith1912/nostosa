import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Button } from "../ui";
import { getBlocked, unblockUser } from "../../services/safetyService";
import { errorText } from "../../services/serverStatus";

// Settings › Blocked accounts: who you blocked, newest first, with Unblock.
export default function BlockedList() {
  const [people, setPeople] = useState(null); // null while loading, or "error"
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    getBlocked()
      .then((u) => live && setPeople(u))
      .catch(() => live && setPeople("error"));
    return () => {
      live = false;
    };
  }, []);

  const unblock = async (p) => {
    setBusy(p.id);
    setError("");
    try {
      await unblockUser(p.id);
      setPeople((list) => list.filter((x) => x.id !== p.id));
    } catch (err) {
      setError(errorText(err, "Couldn't unblock them. Try again."));
    } finally {
      setBusy("");
    }
  };

  if (people === null) return <p role="status" className="text-sm text-text-muted">Loading…</p>;
  if (people === "error") return <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">Couldn't load the people you blocked.</p>;
  if (!people.length) return <p className="text-sm text-text-muted">You haven't blocked anyone.</p>;
  return (
    <>
      <ul className="divide-y divide-line-soft">
        {people.map((p) => (
          <li key={p.id} className="flex min-h-[60px] items-center gap-3 py-2">
            <Avatar name={p.name} src={p.profilePicture} seed={p.id} size={40} />
            <span className="min-w-0 flex-1 leading-tight">
              <Link to={`/profile/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
              {p.username && <span className="block truncate text-[13px] text-text-muted">@{p.username}</span>}
            </span>
            <Button variant="secondary" className="!h-10" disabled={busy === p.id} onClick={() => unblock(p)}>
              {busy === p.id ? "Unblocking…" : "Unblock"}
            </Button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-coral-soft light:text-coral-deep">{error}</p>}
    </>
  );
}
