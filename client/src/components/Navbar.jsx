import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, Moon, Settings, Sun, User, X } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import Avatar from "./ui/Avatar";
import Wordmark from "./ui/Wordmark";
import useTheme from "./ui/useTheme";

// Navbar (docs/DESIGN_SYSTEM.md §4).
// variant="app":    solid page ground with a soft bottom border (most pages).
// variant="public": transparent with white text, laid over the dusk hero
//                   (Explore, auth pages). The page must start with a hero.

const LINKS = [
  { to: "/", label: "Explore", end: true },
  { to: "/planner", label: "Plan a trip", auth: true },
  { to: "/feed", label: "Community", auth: true },
  { to: "/trips", label: "My trips", auth: true },
];

// Signed-out visitors go through login and come back to where they were heading.
const hrefFor = (link, user) =>
  link.auth && !user ? `/login?next=${encodeURIComponent(link.to)}` : link.to;

export default function Navbar({ variant = "app" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const isPublic = variant === "public";

  // Menus remember the page they were opened on, so they close by themselves
  // when the route changes (no effect needed).
  const [menuPath, setMenuPath] = useState(null);
  const [mobilePath, setMobilePath] = useState(null);
  const menuOpen = menuPath === location.pathname;
  const mobileOpen = mobilePath === location.pathname;
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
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
    setMenuPath(null);
    navigate("/");
  };

  const onOwnProfile = user && location.pathname === `/profile/${user.id}`;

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
    `relative inline-flex items-center h-11 px-3 rounded-full text-[15px] font-medium transition ${
      isActive
        ? `${linkActive} after:absolute after:left-3 after:right-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-accent`
        : linkIdle
    }`;

  return (
    <header className={header}>
      <div className="max-w-page mx-auto px-5 sm:px-8">
        <div className="h-[72px] flex items-center justify-between gap-4">
          <Wordmark tone={isPublic ? "white" : "auto"} className="min-h-[44px]" />

          {/* Desktop links */}
          <nav aria-label="Main" className="hidden md:flex items-center gap-1">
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
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Switch to Night theme" : "Switch to Daybreak theme"}
              title={theme === "light" ? "Night theme" : "Daybreak theme"}
              className={`w-11 h-11 inline-flex items-center justify-center rounded-full border transition ${iconBtn}`}
            >
              {theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
            </button>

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
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuPath(menuOpen ? null : location.pathname)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-full transition hover:opacity-90"
                >
                  <Avatar
                    name={user.name}
                    src={user.profilePicture}
                    seed={user.id}
                    size={30}
                    ring={onOwnProfile ? "blossom" : false}
                  />
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 mt-2 w-64 py-2 bg-surface border border-line rounded-card shadow-float"
                  >
                    <div className="px-4 py-3 border-b border-line">
                      <p className="text-sm font-semibold text-text truncate">{user.name}</p>
                      <p className="text-[13px] text-text-muted truncate">{user.email}</p>
                    </div>
                    <MenuLink to={`/profile/${user.id}`} icon={User}>My profile</MenuLink>
                    <MenuLink to="/settings" icon={Settings}>Settings</MenuLink>
                    <div className="my-1 border-t border-line" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 h-11 text-sm font-semibold text-coral-soft light:text-coral-deep hover:bg-raised"
                    >
                      <LogOut size={16} aria-hidden="true" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobilePath(mobileOpen ? null : location.pathname)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              className={`md:hidden w-11 h-11 inline-flex items-center justify-center rounded-full border transition ${iconBtn}`}
            >
              {mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-nav"
            aria-label="Main"
            className="md:hidden mb-4 p-2 flex flex-col bg-surface border border-line rounded-card shadow-float"
          >
            {LINKS.map((l) => (
              <MobileLink key={l.to} to={hrefFor(l, user)} end={l.end} plain={l.auth && !user}>
                {l.label}
              </MobileLink>
            ))}
            {user ? (
              <>
                <MobileLink to={`/profile/${user.id}`}>My profile</MobileLink>
                <MobileLink to="/settings">Settings</MobileLink>
              </>
            ) : (
              <MobileLink to="/login">Log in</MobileLink>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}

function MenuLink({ to, icon, children }) {
  const Icon = icon;
  return (
    <Link role="menuitem" to={to} className="flex items-center gap-3 px-4 h-11 text-sm text-text-2 hover:bg-raised hover:text-text">
      <Icon size={16} aria-hidden="true" />
      {children}
    </Link>
  );
}

function MobileLink({ to, end, plain = false, children }) {
  const cls = ({ isActive }) =>
    `flex items-center h-11 px-4 rounded-field text-[15px] font-medium transition ${
      isActive ? "bg-raised text-text" : "text-text-2 hover:bg-raised hover:text-text"
    }`;
  if (plain) {
    return (
      <Link to={to} className={cls({ isActive: false })}>
        {children}
      </Link>
    );
  }
  return (
    <NavLink to={to} end={end} className={cls}>
      {children}
    </NavLink>
  );
}
