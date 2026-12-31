import { useEffect, useState } from "react";
import { AtSign } from "lucide-react";
import { useAuth } from "../../contexts/useAuth";
import { checkUsername } from "../../services/userService";
import { Button, Field, Input } from "../ui";

// Settings › Username: the @tag people find and invite you by. It says
// whether a new one is free while you type.
const RULES = /^[a-z0-9._]*$/;

export default function UsernameForm() {
  const { user, updateProfile } = useAuth();
  const current = user?.username || "";
  const [value, setValue] = useState(current);
  const [check, setCheck] = useState({ for: "", available: null, message: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const wanted = value.trim().replace(/^@/, "").toLowerCase();
  const changed = wanted !== current;
  const shapeError = !RULES.test(wanted) ? "Use only letters, numbers, dots and underscores." : "";

  useEffect(() => {
    if (!changed || shapeError || wanted.length < 3) return undefined;
    let live = true;
    const t = setTimeout(() => {
      checkUsername(wanted)
        .then((r) => live && setCheck({ for: wanted, available: r.available, message: r.message }))
        .catch(() => live && setCheck({ for: wanted, available: null, message: "" }));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [wanted, changed, shapeError]);

  const known = check.for === wanted ? check : { available: null, message: "" };
  let error = shapeError;
  if (!error && changed && wanted.length > 0 && wanted.length < 3) error = "Use at least 3 characters.";
  if (!error && changed && known.available === false) error = known.message;
  const ok = !error && changed && known.available ? `@${wanted} is free` : "";
  const hint = changed && !error && wanted.length >= 3 && check.for !== wanted ? "Checking…" : "People find and invite you by this. 3–15 letters, numbers, dots or underscores.";

  const save = async (e) => {
    e.preventDefault();
    if (!changed || error) return;
    setSaving(true);
    setMsg({ type: "", text: "" });
    const res = await updateProfile({ username: wanted });
    setSaving(false);
    if (res.success) {
      setValue(res.user.username);
      setMsg({ type: "ok", text: `You're @${res.user.username} now.` });
    } else {
      setMsg({ type: "error", text: res.error });
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <Field label="Username" id="username" error={error} hint={hint} ok={ok}>
        <Input
          id="username"
          icon={AtSign}
          value={value}
          maxLength={Math.max(16, current.length + 1)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            setValue(e.target.value);
            setMsg({ type: "", text: "" });
          }}
        />
      </Field>
      {msg.text && (
        <p role={msg.type === "error" ? "alert" : "status"} className={`text-sm font-medium ${msg.type === "error" ? "text-coral-soft light:text-coral-deep" : "text-teal-soft light:text-teal-deep"}`}>
          {msg.text}
        </p>
      )}
      <Button type="submit" disabled={!changed || Boolean(error) || saving || known.available === false}>
        {saving ? "Saving…" : "Save username"}
      </Button>
    </form>
  );
}
