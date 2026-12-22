import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Layout from "../components/Layout";
import { Button, Card, Field, Input, Textarea } from "../components/ui";
import { GroupPhotoPicker, KindPicker } from "../components/groups/groupParts";
import { createGroup } from "../services/groupService";
import { errorText } from "../services/serverStatus";
import { usePullBlock } from "../utils/pullBlock";

// New group (/groups/new): name, a line about it, a photo and who can join.
// The person making it leads it.

export default function NewGroupPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [photo, setPhoto] = useState("");
  const [kind, setKind] = useState("private");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  usePullBlock(Boolean(name || about || photo) && !saving);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the group a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await createGroup({ name: name.trim(), about: about.trim(), photo, kind });
      navigate(`/groups/${res.group.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err, "Couldn't make the group. Try again."));
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[640px] px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
        <Link to="/groups" className="inline-flex items-center gap-1.5 h-11 -ml-1 px-1 text-sm font-semibold text-text-2 hover:text-text">
          <ArrowLeft size={16} aria-hidden="true" />
          Groups
        </Link>
        <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.02em] sm:text-[36px]">New group</h1>

        <Card as="form" onSubmit={submit} noValidate className="mt-6 p-5 sm:p-6 space-y-5 !overflow-visible">
          <GroupPhotoPicker group={{ name: name || "Group" }} photo={photo} onChange={setPhoto} onError={setError} />
          <Field label="Group name" id="group-name">
            <Input id="group-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Lisbon crew" autoComplete="off" required />
          </Field>
          <Field label="About (optional)" id="group-about" hint="What it's for, or where you're going.">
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
