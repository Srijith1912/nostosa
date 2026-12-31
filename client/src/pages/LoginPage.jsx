import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import AuthLayout, { FormError, PasswordInput } from "../components/AuthLayout";
import GoogleSignInButton from "../components/GoogleSignInButton";
import SlowNotice from "../components/SlowNotice";
import { Button, Field, Input } from "../components/ui";
import { focusFirst } from "../utils/formCheck";
import { looksLikeEmail } from "../utils/useEmailCheck";
import { safeNext } from "../utils/nextPath";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState("");

  const { login, error, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  // After a send: what's missing or wrong, per box (shown in coral)
  const [tried, setTried] = useState(false);
  const [refused, setRefused] = useState(false); // the server said no to this email and password
  const problems = {
    email: !email.trim() ? "Enter your email." : !looksLikeEmail(email) ? "That doesn't look like an email." : "",
    password: !password ? "Enter your password." : "",
  };
  const shown = (id) => (tried ? problems[id] : "");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTried(true);
    setRefused(false);
    if (focusFirst(problems)) return;
    setLocalError("");
    const result = await login(email, password);
    if (result.success) navigate(next);
    else setRefused(result.status === 400 || result.status === 401);
  };

  return (
    <AuthLayout
      title="Log in"
      subtitle="Pick up where you left off."
      panelTitle="Welcome back, traveller."
      panelText="Your trips, your Dream passport and the community are where you left them."
    >
      <FormError>{localError || error}</FormError>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Email" id="email" error={shown("email")}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setRefused(false);
            }}
            aria-invalid={Boolean(shown("email")) || refused}
            placeholder="you@example.com"
            disabled={isLoading}
          />
        </Field>
        <Field label="Password" id="password" error={shown("password")}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setRefused(false);
            }}
            aria-invalid={Boolean(shown("password")) || refused}
            disabled={isLoading}
          />
          <div className="flex justify-end">
            <Link
              to={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ""}`}
              className="-mr-3 inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-semibold text-amber-soft transition hover:bg-raised light:text-amber-deep"
            >
              Forgot password?
            </Link>
          </div>
        </Field>
        <Button type="submit" size="lg" disabled={isLoading} className="mt-2 w-full">
          {isLoading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {isLoading ? "Logging in…" : "Log in"}
        </Button>
        {isLoading && <SlowNotice className="text-center" />}
      </form>

      <GoogleSignInButton nextPath={next} />

      <p className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-text-2">
        New to Nostosa?
        <Button as={Link} variant="secondary" to={`/signup${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="!h-10 !px-4">
          Create an account
        </Button>
      </p>
    </AuthLayout>
  );
}
