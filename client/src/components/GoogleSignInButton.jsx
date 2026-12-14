import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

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

// Google Identity Services is set up once per page load; each mounted button
// routes the sign-in result to its own handler through this.
let initialized = false;
let activeHandler = null;

// "Continue with Google" via Google Identity Services. Google draws the button
// in a frame and only allows its own looks, so it follows our theme with the
// closest official one: the dark button in Night, the white outline in
// Daybreak. Renders nothing until VITE_GOOGLE_CLIENT_ID is configured.
export default function GoogleSignInButton({ nextPath = '/', onError }) {
  const divRef = useRef(null);
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'dark');
  const [ready, setReady] = useState(() => Boolean(window.google?.accounts?.id));
  const handlerRef = useRef(null);

  // The latest props for the sign-in callback, without redrawing the button
  useEffect(() => {
    handlerRef.current = async (response) => {
      const result = await loginWithGoogle(response.credential);
      if (result.success) navigate(nextPath);
      else onError?.(result.error || 'Google sign-in failed');
    };
  });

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
    activeHandler = (response) => handlerRef.current?.(response);
    if (!initialized) {
      gsi.initialize({ client_id: CLIENT_ID, callback: (response) => activeHandler?.(response) });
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
        <span className="text-xs text-text-muted uppercase tracking-wider">or</span>
        <div className="flex-1 h-px bg-line" />
      </div>
      <div ref={divRef} className="flex justify-center min-h-[44px]" />
    </div>
  );
}
