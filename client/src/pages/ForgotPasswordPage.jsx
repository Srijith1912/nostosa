import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import AuthLayout, { FormError } from "../components/AuthLayout";
import SlowNotice from "../components/SlowNotice";
import { Button, Field, Input } from "../components/ui";
import * as authService from "../services/authService";
import { errorText } from "../services/serverStatus";

// An outlined pill, not underlined words (the user's Dec 30 ask)
const backLink = "inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 font-semibold text-text transition hover:bg-raised";

// Asks for a password reset link by email (server: forgotPassword). The answer
// doesn't say whether the email has an account.
export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [bad, setBad] = useState(""); // what's wrong with the email box, after a send

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setBad(email.trim() ? "That doesn't look like an email." : "Enter the email you log in with.");
      requestAnimationFrame(() => document.getElementById("email")?.focus());
      return;
    }
    setBad("");
    setBusy(true);
    setError("");
    try {
      const result = await authService.forgotPassword(email.trim());
      setSent(result.message);
    } catch (err) {
      setError(errorText(err, "Couldn't send the link"));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" panelTitle="Nearly there." panelText="Open the link in the email to choose a new password.">
        <div role="status" className="flex gap-3 rounded-field bg-teal/[0.14] px-4 py-3 text-sm text-text">
          <MailCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-teal-soft light:text-teal-deep" />
          <p>{sent}</p>
        </div>
        <p className="mt-4 text-sm text-text-2">Nothing after a few minutes? Check your spam folder, or try again.</p>
        <div className="mt-6 flex flex-col gap-2 text-sm sm:flex-row sm:justify-between">
          <button type="button" onClick={() => setSent("")} className={backLink}>
            Try again
          </button>
          <Link to="/login" className={backLink}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to log in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="We'll email you a link to choose a new one."
      panelTitle="It happens to every traveller."
      panelText="Your trips and posts are safe. A new password takes a minute."
    >
      <FormError>{error}</FormError>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email" id="email" error={bad}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(bad)} placeholder="you@example.com" disabled={busy} />
        </Field>
        <Button type="submit" size="lg" disabled={busy} className="mt-2 w-full">
          {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {busy ? "Sending…" : "Email me a link"}
        </Button>
        {busy && <SlowNotice className="text-center" />}
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className={backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
