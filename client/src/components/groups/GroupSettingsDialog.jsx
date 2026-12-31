import { useId, useState } from "react";
import { Button, Dialog, Field, Input, Textarea } from "../ui";
import { EditModePicker, GroupPhotoPicker, KindPicker } from "./groupParts";
import { updateGroup } from "../../services/groupService";
import { errorText } from "../../services/serverStatus";

// Group settings, for the leader and co-leaders: name, about, photo, who can
// join, who changes the trips. Making a group public lets everyone waiting in.
export default function GroupSettingsDialog({ group, onClose, onChange }) {
  const titleId = useId();
  const [name, setName] = useState(group.name);
  const [about, setAbout] = useState(group.about || "");
  const [photo, setPhoto] = useState(group.photo || "");
  const [kind, setKind] = useState(group.kind);
  const [editMode, setEditMode] = useState(group.editMode || "anyone");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const waiting = group.requests?.length || 0;

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the group a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      onChange(await updateGroup(group.id, { name: name.trim(), about: about.trim(), photo, kind, editMode }));
      onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't save. Try again."));
      setSaving(false);
    }
  };

  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <form onSubmit={save} noValidate className="p-6 space-y-5">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold">Group settings</h2>
        <GroupPhotoPicker group={group} photo={photo} onChange={setPhoto} onError={setError} />
        <Field label="Group name" id="settings-name">
          <Input id="settings-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="About" optional id="settings-about">
          <Textarea id="settings-about" rows={2} maxLength={300} value={about} onChange={(e) => setAbout(e.target.value)} className="!min-h-[80px]" />
        </Field>
        <KindPicker value={kind} onChange={setKind} name="settings-kind" />
        {kind === "public" && group.kind !== "public" && waiting > 0 && (
          <p className="text-[13px] text-text-2">
            {waiting === 1 ? "The person waiting to join gets in" : `The ${waiting} people waiting to join get in`} when you save.
          </p>
        )}
        <EditModePicker value={editMode} onChange={setEditMode} name="settings-edit" />
        {error && <p role="alert" className="text-sm text-coral-soft light:text-coral-deep">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
