import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import AuthLayout, { FormError } from "../components/AuthLayout";
import { Button } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { GOOGLE_NEXT_KEY, safeNext } from "../utils/nextPath";

const PROBLEMS = {
  check: "Google sign-in didn't finish. Please try again.",
  failed: "We couldn't sign you in with Google. Try again, or log in with your email.",
  off: "Google sign-in isn't available right now. Log in with your email instead.",
};

// A code works once, so a second run of the effect (React does that in
// development) waits for the first swap instead of making its own.
const swaps = new Map();

// Where Google's full-page sign-in comes back to (/auth/google?code=… or
// ?error=…). Swaps the one-time code for a login, then goes on to the page
// that asked for it (see GoogleSignInButton).
export default function GoogleCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { finishGoogleSignIn } = useAuth();
  const finish = useRef(finishGoogleSignIn);
  useEffect(() => {
    finish.current = finishGoogleSignIn;
  });

  const code = params.get("code");
  const [error, setError] = useState(code ? "" : PROBLEMS[params.get("error")] || PROBLEMS.failed);

  useEffect(() => {
    if (!code) return undefined;
    let active = true;
    if (!swaps.has(code)) swaps.set(code, finish.current(code));
    swaps.get(code).then((result) => {
      if (!active) return;
      if (!result.success) {
        setError(result.error || PROBLEMS.failed);
        return;
      }
      let next = "/";
      try {
        next = safeNext(sessionStorage.getItem(GOOGLE_NEXT_KEY));
        sessionStorage.removeItem(GOOGLE_NEXT_KEY);
      } catch {
        // storage off: home it is
      }
      navigate(next, { replace: true });
    });
    return () => {
      active = false;
    };
  }, [code, navigate]);

  return (
    <AuthLayout title={error ? "Sign-in didn't work" : "Signing you in"} subtitle={error ? null : "Back from Google. One moment…"}>
      {error ? (
        <>
          <FormError>{error}</FormError>
          <Button as={Link} to="/login" icon={ArrowLeft} className="w-full">
            Back to log in
          </Button>
        </>
      ) : (
        <p role="status" className="flex items-center gap-3 text-text-2">
          <Loader2 size={20} aria-hidden="true" className="animate-spin" />
          Finishing Google sign-in…
        </p>
      )}
    </AuthLayout>
  );
}
