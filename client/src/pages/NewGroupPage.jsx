import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Layout from "../components/Layout";
import BackLink from "../components/BackLink";
import { Button, Card, Field, Input, Textarea } from "../components/ui";
import { GroupPhotoPicker, KindPicker } from "../components/groups/groupParts";
import { createGroup } from "../services/groupService";
import { getTripById } from "../services/tripService";
import { errorText } from "../services/serverStatus";
import { usePullBlock } from "../utils/pullBlock";

// New group (/groups/new): name, a line about it, a photo and who can join.
// The person making it leads it. From a trip's "Plan with friends"
// (/groups/new?trip=<id>) the trip is linked to the new group straight away.

export default function NewGroupPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tripId = params.get("trip") || "";
  const [trip, setTrip] = useState(null);
  useEffect(() => {
    if (!tripId) return undefined;
    let live = true;
    getTripById(tripId)
      .then((d) => live && setTrip(d.trip || d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [tripId]);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [photo, setPhoto] = useState("");
  const [kind, setKind] = useState("private");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [noName, setNoName] = useState(false); // sent without a name: the box is coral
  usePullBlock(Boolean(name || about || photo) && !saving, { body: "The group isn't made yet. If you reload, what you've filled in will be lost." });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setNoName(true);
      requestAnimationFrame(() => document.getElementById("group-name")?.focus());
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await createGroup({ name: name.trim(), about: about.trim(), photo, kind, ...(tripId ? { tripId } : {}) });
      navigate(`/groups/${res.group.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err, "Couldn't make the group. Try again."));
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[640px] px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
        <BackLink to="/groups" label="Chats" className="inline-flex items-center gap-1.5 h-11 -ml-1 px-1 text-sm font-semibold text-text-2 hover:text-text">
          {(words) => (
            <>
              <ArrowLeft size={16} aria-hidden="true" />
              {words}
            </>
          )}
        </BackLink>
        <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[36px]">New group</h1>
        {tripId && (
          <p className="mt-2 text-text-2">
            {trip ? <><span className="font-semibold text-text">{trip.title || trip.destination}</span> will be the group's first trip.</> : "Your trip will be the group's first trip."}{" "}
            Everyone you invite can see it.
          </p>
        )}

        <Card as="form" onSubmit={submit} noValidate className="mt-6 p-5 sm:p-6 space-y-5 !overflow-visible">
          <GroupPhotoPicker group={{ name: name || "Group" }} photo={photo} onChange={setPhoto} onError={setError} />
          <Field label="Group name" id="group-name" error={noName && !name.trim() ? "Give the group a name." : ""}>
            <Input id="group-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={noName && !name.trim()} placeholder="Lisbon crew" autoComplete="off" required />
          </Field>
          <Field label="About" optional id="group-about" hint="What it's for, or where you're going.">
            <Textarea id="group-about" rows={2} maxLength={300} value={about} onChange={(e) => setAbout(e.target.value)} className="!min-h-[80px]" />
          </Field>
          <KindPicker value={kind} onChange={setKind} />
          <p className="text-[13px] text-text-muted">You'll be the leader. You can make people co-leaders later.</p>
          {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}
          <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">
            {saving ? "Making it…" : "Create group"}
          </Button>
        </Card>
      </div>
    </Layout>
  );
}
