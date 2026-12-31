import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import AuthLayout, { FormError, PasswordInput, PasswordRules } from "../components/AuthLayout";
import { Button, Field } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { evaluatePassword, passwordIsValid } from "../utils/passwordRules";
import { focusFirst } from "../utils/formCheck";

const tokenIn = (hash) => new URLSearchParams(hash.slice(1)).get("token") || "";

// Where an emailed reset link opens (/reset-password#token=…). The token is
// in the #fragment so it never reaches a server log; it's taken off the
// address as soon as the page opens. Setting the password logs this device in
// and every other one out.
export default function ResetPasswordPage() {
  const { hash, pathname } = useLocation();
  // Kept after the address is cleaned; a newer link opened here replaces it
  const [token, setToken] = useState(() => tokenIn(hash));
  if (tokenIn(hash) && tokenIn(hash) !== token) setToken(tokenIn(hash));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (hash) navigate(pathname, { replace: true });
  }, [hash, pathname, navigate]);

  const results = useMemo(() => evaluatePassword(password), [password]);
  const valid = passwordIsValid(password);
  const matches = password.length > 0 && password === confirm;
  // After a send: what's missing or wrong, per box (shown in coral)
  const [tried, setTried] = useState(false);
  const problems = {
    "new-password": !password ? "Choose a new password." : !valid ? "Tick every rule below." : "",
    "confirm-password": !confirm ? "Type it again." : !matches ? "The passwords don't match." : "",
  };
  const shown = (id) => (tried ? problems[id] : "");

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    if (focusFirst(problems)) return;
    setBusy(true);
    setError("");
    const result = await resetPassword(token, password);
    setBusy(false);
    if (result.success) navigate("/trips", { replace: true });
    else setError(result.error);
  };

  if (!token) {
    return (
      <AuthLayout title="This link isn't complete" subtitle="Open the link from the email again, or ask for a new one.">
        <Button as={Link} to="/forgot-password" className="w-full">
          Get a new link
        </Button>
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 font-semibold text-text transition hover:bg-raised">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to log in
          </Link>
        </p>
      </AuthLayout>
    );
  }

  const expired = /expired|already used/i.test(error);
  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick one you don't use anywhere else. You'll be logged out on your other devices."
      panelTitle="Welcome back, traveller."
      panelText="One new password and you're back to your trips."
    >
      <FormError>{error}</FormError>
      {expired && (
        <Button as={Link} to="/forgot-password" variant="secondary" className="mb-5 w-full">
          Get a new link
        </Button>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="New password" id="new-password" error={shown("new-password")}>
          <PasswordInput id="new-password" autoComplete="new-password" aria-describedby="new-password-rules" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(shown("new-password"))} disabled={busy} />
          <PasswordRules id="new-password-rules" results={results} />
        </Field>
        <Field
          label="New password again"
          id="confirm-password"
          error={shown("confirm-password") || (confirm.length > 0 && !matches ? "The passwords don't match." : "")}
          ok={confirm.length > 0 && matches ? "They match" : ""}
        >
          <PasswordInput id="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={Boolean(shown("confirm-password") || (confirm.length > 0 && !matches))} disabled={busy} />
        </Field>
        <Button type="submit" size="lg" disabled={busy} className="mt-2 w-full">
          {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {busy ? "Saving…" : "Save and log in"}
        </Button>
      </form>
    </AuthLayout>
  );
}
