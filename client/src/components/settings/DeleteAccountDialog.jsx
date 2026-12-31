import { useId, useState } from "react";
import { Check } from "lucide-react";
import * as authService from "../../services/authService";
import { PasswordInput } from "../AuthLayout";
import { Button, Dialog, Field, HoldButton, Input } from "../ui";

// Clears what this browser kept for the account (packing ticks, walking
// routes and the like). The theme stays: it belongs to the browser.
const forgetThisBrowser = () => {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith("nostosa:") && key !== "nostosa:theme") keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // storage off: nothing kept
  }
};

// Settings → Delete account. Asks for the password, or for a Google-only
// account the email, then deletes everything. onDone logs out and leaves.
export default function DeleteAccountDialog({ user, onClose, onDone }) {
  const titleId = useId();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);
  const byPassword = user.hasPassword !== false;

  // The hold can start only once the password (or email) is typed
  const ready = () => {
    if (value.trim()) return true;
    setError(byPassword ? "Enter your password." : "Type your email.");
    return false;
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!ready()) return;
    setBusy(true);
    setError("");
    try {
      await authService.deleteAccount(byPassword ? { password: value } : { email: value });
      forgetThisBrowser();
      setDeleted(true);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't delete the account. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (deleted) {
    return (
      <Dialog role="alertdialog" labelledBy={titleId} onClose={onDone} showClose={false} className="max-w-md p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal/[0.16] text-teal-soft light:text-teal-deep">
          <Check size={22} aria-hidden="true" />
        </span>
        <h2 id={titleId} className="mt-4 font-display text-xl font-semibold">Your account is deleted</h2>
        <p className="mt-2 text-sm text-text-2">Your trips, posts, comments and likes are gone. Thanks for travelling with Nostosa.</p>
        <Button className="mt-6 w-full" onClick={onDone} data-autofocus>
          Done
        </Button>
      </Dialog>
    );
  }

  return (
    <Dialog role="alertdialog" labelledBy={titleId} onClose={busy ? () => {} : onClose} showClose={false} className="max-w-md p-6">
      <h2 id={titleId} className="font-display text-xl font-semibold">Delete your account?</h2>
      <p className="mt-2 text-sm text-text-2">This can&rsquo;t be undone. These go for good:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-2">
        <li>your profile and your login</li>
        <li>all your trips, and their shared links</li>
        <li>your posts, and your comments and likes on other posts</li>
        <li>who you follow and who follows you</li>
      </ul>
      <p className="mt-3 text-sm text-text-2">Want a copy first? Use &ldquo;Download my data&rdquo; before you go.</p>
      <form onSubmit={(e) => e.preventDefault()} noValidate className="mt-5 space-y-4">
        {byPassword ? (
          <Field label="Your password" id="delete-confirm">
            <PasswordInput id="delete-confirm" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} data-autofocus />
          </Field>
        ) : (
          <Field label={`Type ${user.email} to confirm`} id="delete-confirm">
            <Input id="delete-confirm" type="email" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} data-autofocus />
          </Field>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-coral-soft light:text-coral-deep">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Keep my account
          </Button>
          <HoldButton onStart={ready} onConfirm={() => submit()} disabled={busy}>
            {busy ? "Deleting…" : "Hold to delete everything"}
          </HoldButton>
        </div>
      </form>
    </Dialog>
  );
}
