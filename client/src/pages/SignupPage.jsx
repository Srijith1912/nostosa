import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import AuthLayout, { FormError, PasswordInput, PasswordRules } from "../components/AuthLayout";
import GoogleSignInButton from "../components/GoogleSignInButton";
import SlowNotice from "../components/SlowNotice";
import { Button, Field, Input } from "../components/ui";
import { evaluatePassword, passwordIsValid } from "../utils/passwordRules";
import { safeNext } from "../utils/nextPath";
import useEmailCheck from "../utils/useEmailCheck";

export default function SignupPage() {
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const emailCheck = useEmailCheck(email);

  const { register, error, isLoading } = useAuth();
  const navigate = useNavigate();

  const ruleResults = useMemo(() => evaluatePassword(password), [password]);
  const allRulesPassed = passwordIsValid(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password || !confirmPassword) {
      setValidationError("Fill in every field.");
      return;
    }
    if (!emailCheck.valid) {
      setValidationError("Check the email: it doesn't look right yet.");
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
      points={["Day-by-day plans you can change", "A map, weather and a packing list for every trip", "A Dream passport and a community of travellers"]}
    >
      <FormError>{validationError || error}</FormError>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Name" id="name">
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" disabled={isLoading} />
        </Field>
        <Field label="Email" id="email" error={emailCheck.error} hint={emailCheck.hint} ok={emailCheck.ok}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} {...emailCheck.box} placeholder="you@example.com" disabled={isLoading} />
        </Field>
        <Field label="Password" id="password">
          <PasswordInput id="password" autoComplete="new-password" aria-describedby="password-rules" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} />
          <PasswordRules id="password-rules" results={ruleResults} />
        </Field>
        <Field
          label="Confirm password"
          id="confirmPassword"
          error={confirmPassword.length > 0 && !passwordsMatch ? "The passwords don't match." : ""}
          ok={confirmPassword.length > 0 && passwordsMatch ? "They match" : ""}
        >
          <PasswordInput id="confirmPassword" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={isLoading} />
        </Field>
        <Button type="submit" size="lg" disabled={isLoading || !allRulesPassed || !passwordsMatch} className="mt-2 w-full">
          {isLoading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {isLoading ? "Creating your account…" : "Create account"}
        </Button>
        {isLoading && <SlowNotice className="text-center" />}
      </form>

      <GoogleSignInButton nextPath={next} />

      <p className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-text-2">
        Already have an account?
        <Button as={Link} variant="secondary" to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="!h-10 !px-4">
          Log in
        </Button>
      </p>
    </AuthLayout>
  );
}
