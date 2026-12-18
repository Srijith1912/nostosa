import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, LoaderCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import AuthLayout, { FormError, PasswordInput } from "../components/AuthLayout";
import GoogleSignInButton from "../components/GoogleSignInButton";
import SlowNotice from "../components/SlowNotice";
import { Button, Field, Input } from "../components/ui";
import { evaluatePassword, passwordIsValid } from "../utils/passwordRules";
import { safeNext } from "../utils/nextPath";

export default function SignupPage() {
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const [touched, setTouched] = useState(false);

  const { register, error, isLoading } = useAuth();
  const navigate = useNavigate();

  const ruleResults = useMemo(() => evaluatePassword(password), [password]);
  const allRulesPassed = passwordIsValid(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!name || !email || !password || !confirmPassword) {
      setValidationError("Fill in every field.");
      return;
    }
    if (!allRulesPassed) {
      setValidationError("The password doesn't meet the rules below it yet.");
      return;
    }
    if (!passwordsMatch) {
      setValidationError("The two passwords don't match.");
      return;
    }
    setValidationError("");
    const result = await register(name, email, password);
    if (result.success) navigate(next);
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free, and no card needed."
      panelTitle="Plan the trip. Then go."
      panelText="Nostosa drafts a day-by-day plan in seconds, and you shape it from there."
      points={["Day-by-day plans you can change", "A map, weather and a packing list for every trip", "A Dream passport and a community of Voyagers"]}
    >
      <FormError>{validationError || error}</FormError>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Name" id="name">
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" disabled={isLoading} />
        </Field>
        <Field label="Email" id="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" disabled={isLoading} />
        </Field>
        <Field label="Password" id="password">
          <PasswordInput id="password" autoComplete="new-password" aria-describedby="password-rules" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} />
          {(touched || password.length > 0) && (
            <ul id="password-rules" aria-label="Password rules" className="mt-3 grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2">
              {ruleResults.map((rule) => (
                <li key={rule.id} className={`flex items-center gap-2 text-[13px] ${rule.passed ? "text-teal-soft light:text-teal-deep" : "text-text-muted"}`}>
                  <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${rule.passed ? "bg-teal text-teal-ink" : "border border-line"}`}>
                    {rule.passed && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                  </span>
                  {rule.label}
                  <span className="sr-only">{rule.passed ? ", done" : ", not yet"}</span>
                </li>
              ))}
            </ul>
          )}
        </Field>
        <Field
          label="Confirm password"
          id="confirmPassword"
          error={confirmPassword.length > 0 && !passwordsMatch ? "The passwords don't match." : ""}
          hint={confirmPassword.length > 0 && passwordsMatch ? "They match." : ""}
        >
          <PasswordInput id="confirmPassword" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={isLoading} />
        </Field>
        <Button type="submit" size="lg" disabled={isLoading || !allRulesPassed || !passwordsMatch} className="mt-2 w-full">
          {isLoading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {isLoading ? "Creating your account…" : "Create account"}
        </Button>
        {isLoading && <SlowNotice className="text-center" />}
      </form>

      <GoogleSignInButton nextPath={next} onError={setValidationError} />

      <p className="mt-6 text-center text-sm text-text-2">
        Already have an account?{" "}
        <Link to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex min-h-[44px] items-center font-semibold text-text underline underline-offset-4 hover:text-accent">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
