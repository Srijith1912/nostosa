// Where to go after signing in or up: the page that asked for it, from ?next=.
// Only a path on this site counts ("/feed#abc"), never "//elsewhere.com" or a
// full address, so a crafted link can't send someone to another site.
export function safeNext(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

// Where Google sign-in should go afterwards, kept in this tab during the
// full-page trip to Google (GoogleSignInButton → GoogleCallbackPage)
export const GOOGLE_NEXT_KEY = "nostosa:googleNext";

// The login address for a page that needs an account, remembering that page
export function loginFor({ pathname, search, hash }) {
  const here = `${pathname}${search}${hash}`;
  return here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`;
}
