import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Compass, Download, LogIn, LogOut, Mail, Map as MapIcon, Menu, Moon, Plus, Settings, Share2, Shield, Sun, User, Users, UsersRound, X,
} from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import Avatar from "./ui/Avatar";
import Dialog from "./ui/Dialog";
import Wordmark from "./ui/Wordmark";
import useTheme from "./ui/useTheme";
import InstallApp from "./settings/InstallApp";
import Bell from "./notifications/Bell";
import { askToInstall, installState, watchInstall } from "../utils/pwa";

// Navbar (docs/DESIGN_SYSTEM.md §4).
// variant="app":    solid page ground with a soft bottom border (most pages).
// variant="public": transparent with white text, laid over the dusk hero
//                   (Explore, auth pages). The page must start with a hero.
//
// Right side: Get the app (until it's installed) · theme (in the menu on
// phones) · the bell (signed in) · your picture, which opens your profile · ☰, the menu with
// everything else (pages on phones, settings, share, contact, privacy, log out).

const LINKS = [
  { to: "/", label: "Explore", end: true, icon: Compass },
  { to: "/planner", label: "Plan a trip", auth: true, icon: Plus },
  { to: "/feed", label: "Community", auth: true, icon: Users },
  { to: "/groups", label: "Groups", auth: true, icon: UsersRound },
  { to: "/trips", label: "My trips", auth: true, icon: MapIcon },
];

// Signed-out visitors go through login and come back to where they were heading.
const hrefFor = (link, user) =>
  link.auth && !user ? `/login?next=${encodeURIComponent(link.to)}` : link.to;

const SHARE = {
  title: "Nostosa",
  text: "Plan trips with AI and keep them with a map and a packing list.",
};

export default function Navbar({ variant = "app" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const install = useSyncExternalStore(watchInstall, installState, () => "other");
  const isPublic = variant === "public";

  // The menu remembers the page it was opened on, so it closes by itself when
  // the route changes (no effect needed).
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === location.pathname;
  const closeMenu = () => setMenuPath(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const [installing, setInstalling] = useState(false); // the install steps dialog
  const [shared, setShared] = useState(""); // "Link copied" after Share without a share sheet

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuPath(null);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setMenuPath(null);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  // The browser's own install dialog where there is one; otherwise the steps
  const getApp = async () => {
    closeMenu();
    if (install === "ready") await askToInstall();
    else setInstalling(true);
  };

  const share = async () => {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ ...SHARE, url });
        closeMenu();
      } catch {
        /* closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("Link copied");
    } catch {
      setShared(url);
    }
    setTimeout(() => setShared(""), 3000);
  };

  const onOwnProfile = user && location.pathname === `/profile/${user.id}`;
  const canInstall = install !== "installed";

  // ---- styles per variant ----
  const header = isPublic
    ? "absolute inset-x-0 top-0 z-40 bg-transparent"
    : "sticky top-0 z-40 bg-bg border-b border-line-soft";
  const linkIdle = isPublic ? "text-white/85 hover:text-white" : "text-text-2 hover:text-text";
  const linkActive = isPublic ? "text-white" : "text-text";
  const iconBtn = isPublic
    ? "text-white border-white/30 hover:bg-white/10"
    : "text-text-2 border-line hover:bg-raised hover:text-text";

  const navLinkClass = ({ isActive }) =>
    `relative inline-flex items-center h-11 px-3 rounded-full text-[15px] font-medium whitespace-nowrap transition ${
      isActive
        ? `${linkActive} after:absolute after:left-3 after:right-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-accent`
        : linkIdle
    }`;

  return (
    <header className={header}>
      <div className="max-w-page mx-auto px-5 sm:px-8">
        <div className="h-[72px] flex items-center justify-between gap-3">
          <Wordmark tone={isPublic ? "white" : "auto"} className="min-h-[44px] shrink-0" />

          {/* Desktop links */}
          <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
            {LINKS.map((l) =>
              l.auth && !user ? (
                // Points at /login, so it must never look "active" there.
                <Link key={l.to} to={hrefFor(l, user)} className={navLinkClass({ isActive: false })}>
                  {l.label}
                </Link>
              ) : (
                <NavLink key={l.to} to={l.to} end={l.end} className={navLinkClass}>
                  {l.label}
                </NavLink>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2">
            {canInstall && (
              <button
                type="button"
                onClick={getApp}
                aria-label="Get the app"
                title="Install Nostosa on this device"
                className={`${user ? "inline-flex" : "hidden lg:inline-flex"} h-11 min-w-[44px] items-center justify-center gap-2 rounded-full border px-0 lg:px-4 text-[15px] font-semibold transition ${iconBtn}`}
              >
                <Download size={18} aria-hidden="true" />
                <span className="hidden lg:inline">Get the app</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Switch to Night theme" : "Switch to Daybreak theme"}
              title={theme === "light" ? "Night theme" : "Daybreak theme"}
              className={`hidden sm:inline-flex w-11 h-11 items-center justify-center rounded-full border transition ${iconBtn}`}
            >
              {theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
            </button>

            {user && <Bell className={iconBtn} />}

            {!user ? (
              <>
                <Link
                  to="/login"
                  className={`hidden sm:inline-flex items-center h-11 px-4 rounded-full text-[15px] font-semibold transition ${linkIdle}`}
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className={`inline-flex items-center h-11 px-5 rounded-full text-[15px] font-bold transition ${
                    isPublic
                      ? "bg-[#F4EFE6] text-[#1A1F33] hover:bg-white"
                      : "bg-accent text-accent-on hover:brightness-105"
                  }`}
                >
                  Sign up
                </Link>
              </>
            ) : (
              <Link
                to={`/profile/${user.id}`}
                aria-label="Your profile"
                aria-current={onOwnProfile ? "page" : undefined}
                title="Your profile"
                className="w-11 h-11 inline-flex items-center justify-center rounded-full transition hover:opacity-90"
              >
                <Avatar name={user.name} src={user.profilePicture} seed={user.id} size={30} ring={onOwnProfile ? "blossom" : false} />
              </Link>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuPath(menuOpen ? null : location.pathname)}
                aria-label={menuOpen ? "Close menu" : "Menu"}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                className={`w-11 h-11 inline-flex items-center justify-center rounded-full border transition ${iconBtn}`}
              >
                {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              </button>

              {menuOpen && (
                <nav
                  id={menuId}
                  aria-label="Menu"
                  className="absolute right-0 top-full mt-2 w-[min(18rem,calc(100vw-2.5rem))] max-h-[calc(100dvh-96px)] overflow-y-auto py-2 bg-surface border border-line rounded-card shadow-float text-left"
                >
                  {user && (
                    <div className="px-4 py-3 border-b border-line">
                      <p className="text-sm font-semibold text-text truncate">{user.name}</p>
                      <p className="text-[13px] text-text-muted truncate">{user.email}</p>
                    </div>
                  )}

                  {/* The pages, on phones (the bar shows them on larger screens) */}
                  <div className="lg:hidden py-1 border-b border-line">
                    {LINKS.map((l) => (
                      <Item key={l.to} to={hrefFor(l, user)} icon={l.icon} end={l.end} plain={l.auth && !user}>
                        {l.label}
                      </Item>
                    ))}
                  </div>

                  <div className="py-1">
                    {user ? (
                      <>
                        <Item to={`/profile/${user.id}`} icon={User}>My profile</Item>
                        <Item to="/settings" icon={Settings}>Settings</Item>
                      </>
                    ) : (
                      <Item to="/login" icon={LogIn} plain>Log in</Item>
                    )}
                    <Item as="button" icon={theme === "light" ? Moon : Sun} onClick={toggleTheme} className="sm:hidden">
                      {theme === "light" ? "Night theme" : "Daybreak theme"}
                    </Item>
                    {canInstall && (
                      <Item as="button" icon={Download} onClick={getApp}>Get the app</Item>
                    )}
                    <Item as="button" icon={Share2} onClick={share}>
                      <span role="status">{shared || "Share Nostosa"}</span>
                    </Item>
                  </div>

                  <div className="py-1 border-t border-line">
                    <Item to="/contact" icon={Mail}>Contact</Item>
                    <Item to="/privacy" icon={Shield}>Privacy</Item>
                  </div>

                  {user && (
                    <div className="pt-1 border-t border-line">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 h-11 text-sm font-semibold text-coral-soft light:text-coral-deep hover:bg-raised"
                      >
                        <LogOut size={16} aria-hidden="true" />
                        Log out
                      </button>
                    </div>
                  )}
                </nav>
              )}
            </div>
          </div>
        </div>
      </div>

      {installing && (
        <InstallDialog onClose={() => setInstalling(false)} />
      )}
    </header>
  );
}

function InstallDialog({ onClose }) {
  const titleId = useId();
  return (
    <Dialog labelledBy={titleId} onClose={onClose} className="max-w-md">
      <div className="p-6">
        <h2 id={titleId} className="pr-10 font-display text-xl font-semibold text-text">
          Get the Nostosa app
        </h2>
        <p className="mt-1 mb-4 text-sm text-text-2">
          Put Nostosa on your home screen. It opens like an app, and trips you've loaded open without a connection.
        </p>
        <InstallApp />
      </div>
    </Dialog>
  );
}

// One line in the menu: a link (NavLink, so the current page is marked) or a button
function Item({ as, to, end, plain = false, icon, onClick, className = "", children }) {
  const Icon = icon;
  const look = (active) =>
    `w-full flex items-center gap-3 px-4 h-11 text-sm transition ${
      active ? "bg-raised text-text font-semibold" : "text-text-2 hover:bg-raised hover:text-text"
    } ${className}`;
  const inner = (
    <>
      <Icon size={16} aria-hidden="true" className="shrink-0" />
      {children}
    </>
  );
  if (as === "button") {
    return (
      <button type="button" onClick={onClick} className={look(false)}>
        {inner}
      </button>
    );
  }
  if (plain) {
    return (
      <Link to={to} className={look(false)}>
        {inner}
      </Link>
    );
  }
  return (
    <NavLink to={to} end={end} className={({ isActive }) => look(isActive)}>
      {inner}
    </NavLink>
  );
}
