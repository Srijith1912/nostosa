import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Compass, Download, Flag, GalleryVerticalEnd, LogIn, LogOut, Luggage, Mail, Menu, MessagesSquare, Moon, Settings, Share2, Shield, SquarePlus, Sun, User, X,
} from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import Avatar from "./ui/Avatar";
import Dialog from "./ui/Dialog";
import Wordmark from "./ui/Wordmark";
import useTheme from "./ui/useTheme";
import InstallApp from "./settings/InstallApp";
import Bell from "./notifications/Bell";
import LiveLocationBar from "./LiveLocationBar";
import { askToInstall, installState, watchInstall } from "../utils/pwa";

// Navbar (docs/DESIGN_SYSTEM.md §4).
// variant="app":    solid page ground with a soft bottom border (most pages).
// variant="public": transparent with white text, laid over the dusk hero
//                   (Explore, auth pages). The page must start with a hero.
//
// Laptops: the wordmark on the left, the pages in the middle, and on the right
// Get the app (until it's installed) · theme · the bell (signed in) · your
// picture, which opens your profile · ☰, the menu with everything else.
// Phones: signed in, the pages are in the bottom bar (BottomBar.jsx) and the
// top keeps the bell, your picture and ☰, which opens as a sheet from the
// bottom; signed out, ☰ still lists the pages.

const LINKS = [
  { to: "/", label: "Explore", end: true, icon: Compass },
  { to: "/planner", label: "Plan a trip", auth: true, icon: SquarePlus },
  { to: "/feed", label: "Feed", auth: true, icon: GalleryVerticalEnd },
  { to: "/groups", label: "Chats", auth: true, icon: MessagesSquare },
  { to: "/trips", label: "My trips", auth: true, icon: Luggage },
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
      <div className="px-5 sm:px-8">
        <div className="h-[72px] flex items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          <Wordmark tone={isPublic ? "white" : "auto"} className="min-h-[44px] shrink-0 lg:justify-self-start" />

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

          <div className="flex items-center gap-2 lg:justify-self-end">
            {canInstall && (
              <button
                type="button"
                onClick={getApp}
                aria-label="Get the app"
                title="Install Nostosa on this device"
                className={`hidden lg:inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-full border px-4 text-[15px] font-semibold transition ${iconBtn}`}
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
              className={`hidden lg:inline-flex w-11 h-11 items-center justify-center rounded-full border transition ${iconBtn}`}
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
                // Phones: a dimmed page behind a sheet from the bottom
                <div aria-hidden="true" onClick={closeMenu} className="fade-in lg:hidden fixed inset-0 z-40 bg-[#060812]/60" />
              )}
              {menuOpen && (
                <nav
                  id={menuId}
                  aria-label="Menu"
                  className="sheet-in fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[24px] border-t border-line bg-surface px-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 text-left shadow-float lg:absolute lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-full lg:mt-2 lg:w-[18rem] lg:max-h-[calc(100dvh-96px)] lg:rounded-card lg:border lg:px-0 lg:py-2"
                >
                  <span aria-hidden="true" className="lg:hidden mx-auto mb-2 block h-1 w-10 rounded-full bg-line" />
                  {user && (
                    <div className="px-4 py-3 border-b border-line">
                      <p className="text-sm font-semibold text-text truncate">{user.name}</p>
                      <p className="text-[13px] text-text-muted truncate">{user.username ? `@${user.username}` : user.email}</p>
                    </div>
                  )}

                  {/* The pages, on phones for visitors (signed in, the bottom bar has them) */}
                  {!user && (
                    <div className="lg:hidden py-1 border-b border-line">
                      {LINKS.map((l) => (
                        <Item key={l.to} to={hrefFor(l, user)} icon={l.icon} end={l.end} plain={l.auth && !user}>
                          {l.label}
                        </Item>
                      ))}
                    </div>
                  )}

                  <div className="py-1">
                    {user ? (
                      <>
                        <Item to={`/profile/${user.id}`} icon={User}>My profile</Item>
                        <Item to="/settings" icon={Settings}>Settings</Item>
                        {user.isAdmin && <Item to="/admin/reports" icon={Flag}>Reports</Item>}
                      </>
                    ) : (
                      <Item to="/login" icon={LogIn} plain>Log in</Item>
                    )}
                    <Item as="button" icon={theme === "light" ? Moon : Sun} onClick={toggleTheme} className="lg:hidden">
                      {theme === "light" ? "Night theme" : "Daybreak theme"}
                    </Item>
                    {canInstall && (
                      <Item as="button" icon={Download} onClick={getApp} className="lg:hidden">Get the app</Item>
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
      {/* Phones: while this device shares its location, a bar says so */}
      {user && <LiveLocationBar />}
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
