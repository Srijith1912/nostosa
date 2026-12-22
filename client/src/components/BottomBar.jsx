import { useEffect, useState } from "react";
import { NavLink, matchPath, useLocation } from "react-router-dom";
import { Compass, GalleryVerticalEnd, Luggage, SquarePlus, UsersRound } from "lucide-react";
import { useAuth } from "../contexts/useAuth";

// The bottom bar on phones and tablets (below lg), for signed-in people: the
// five main pages, each an icon with its name under it. Laptops keep the links
// in the navbar. While it shows, <html> has .has-bottom-bar, which sets
// --nav-bottom (index.css) so the footer and anything pinned to the bottom of
// the screen (.above-nav) sit above it. It steps aside while you type on a
// touch screen, so it doesn't ride up on the keyboard.

const TABS = [
  { to: "/", label: "Explore", end: true, icon: Compass },
  { to: "/planner", label: "Plan", icon: SquarePlus },
  { to: "/feed", label: "Feed", icon: GalleryVerticalEnd },
  { to: "/groups", label: "Groups", icon: UsersRound },
  { to: "/trips", label: "Trips", icon: Luggage },
];

// Pages that use the whole screen themselves
const FULL_SCREEN = [];

const TYPING = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]), textarea, select, [contenteditable=true]";

export default function BottomBar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [typing, setTyping] = useState(false);
  const hidden = !user || FULL_SCREEN.some((p) => matchPath(p, pathname));

  useEffect(() => {
    if (hidden) return undefined;
    const html = document.documentElement;
    html.classList.add("has-bottom-bar");
    return () => html.classList.remove("has-bottom-bar");
  }, [hidden]);

  useEffect(() => {
    if (!window.matchMedia?.("(pointer: coarse)").matches) return undefined;
    const onIn = (e) => setTyping(Boolean(e.target?.matches?.(TYPING)));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  if (hidden) return null;
  return (
    <nav
      aria-label="Main"
      className={`lg:hidden fixed inset-x-0 bottom-0 z-[39] border-t border-line-soft bg-surface pb-[env(safe-area-inset-bottom)] ${typing ? "hidden" : ""}`}
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map(({ to, label, end, icon }) => {
          const Icon = icon;
          return (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-1 text-[11px] transition ${
                  isActive ? "font-bold text-accent light:text-amber-deep" : "font-semibold text-text-muted hover:text-text"
                }`
              }
            >
              <Icon size={24} strokeWidth={2} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
          );
        })}
      </ul>
    </nav>
  );
}
