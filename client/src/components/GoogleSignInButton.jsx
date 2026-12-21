import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { GOOGLE_NEXT_KEY } from '../utils/nextPath';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GSI_SRC = 'https://accounts.google.com/gsi/client';

// The page theme, kept in step with the class on <html> (the navbar toggle
// changes it), so the button can follow Night / Daybreak.
const subscribeTheme = (onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};
const readTheme = () => (document.documentElement.classList.contains('light') ? 'light' : 'dark');

// Google Identity Services is set up once per page load.
let initialized = false;

// "Continue with Google" via Google Identity Services, as a full-page sign-in
// (ux_mode "redirect"): no popup, so an ad blocker can't stop it. Google posts
// the result to /api/auth/google/redirect on this site (client/vercel.json
// passes it to the server), and the server sends the browser to /auth/google
// with a one-time code (GoogleCallbackPage). Where to go next is kept in this
// tab meanwhile. That address must be listed under "Authorized redirect URIs"
// for the OAuth client in Google Cloud, for the live site and localhost:5173.
//
// Google draws the button in a frame and only allows its own looks, so it
// follows our theme with the closest official one: the dark button in Night,
// the white outline in Daybreak. Renders nothing until VITE_GOOGLE_CLIENT_ID
// is configured.
export default function GoogleSignInButton({ nextPath = '/' }) {
  const divRef = useRef(null);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'dark');
  const [ready, setReady] = useState(() => Boolean(window.google?.accounts?.id));

  // Remember where to go after Google sends the browser back
  useEffect(() => {
    try {
      sessionStorage.setItem(GOOGLE_NEXT_KEY, nextPath);
    } catch {
      // storage off: the callback goes home instead
    }
  }, [nextPath]);

  // Load Google's script once
  useEffect(() => {
    if (!CLIENT_ID || ready) return undefined;
    let script = document.getElementById('google-gsi-script');
    if (!script) {
      script = document.createElement('script');
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.id = 'google-gsi-script';
      document.body.appendChild(script);
    }
    const onLoad = () => setReady(true);
    script.addEventListener('load', onLoad);
    return () => script.removeEventListener('load', onLoad);
  }, [ready]);

  // Draw (and redraw on a theme change) the button
  useEffect(() => {
    const gsi = window.google?.accounts?.id;
    if (!CLIENT_ID || !ready || !gsi || !divRef.current) return undefined;
    if (!initialized) {
      gsi.initialize({
        client_id: CLIENT_ID,
        ux_mode: 'redirect',
        login_uri: `${window.location.origin}/api/auth/google/redirect`,
      });
      initialized = true;
    }
    divRef.current.replaceChildren();
    gsi.renderButton(divRef.current, {
      theme: theme === 'light' ? 'outline' : 'filled_black',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      logo_alignment: 'center',
      width: 320,
    });
    return undefined;
  }, [ready, theme]);

  if (!CLIENT_ID) return null;

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-px bg-line" />
        <span className="text-[13px] text-text-muted">or</span>
        <div className="flex-1 h-px bg-line" />
      </div>
      <div ref={divRef} className="flex justify-center min-h-[44px]" />
    </div>
  );
}
