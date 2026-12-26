import Navbar from "./Navbar";
import Footer from "./Footer";
import { OfflineBanner } from "./OfflineNotice";
import PullToRefresh from "./PullToRefresh";
import BottomBar from "./BottomBar";

// Page shell: navbar, content, footer, and the bottom bar on phones (pad-nav
// keeps the footer clear of it).
// navVariant="public" lays a transparent navbar over the page's hero (Explore,
// auth pages); the default "app" navbar sits above the content.
// phoneFull: the page takes the whole screen below lg (a group's chat): no
// navbar and no bottom bar there; laptops keep the navbar.
// noFooter: the page fills the window itself (the Groups panes).
export default function Layout({ children, hideNav = false, navVariant = "app", phoneFull = false, noFooter = false }) {
  return (
    <div className={`relative min-h-screen flex flex-col bg-bg text-text text-left ${phoneFull ? "" : "pad-nav"}`}>
      {!hideNav && (phoneFull ? <div className="hidden lg:block sticky top-0 z-40"><Navbar variant={navVariant} /></div> : <Navbar variant={navVariant} />)}
      {/* Over a hero the navbar floats, so the offline line sits at the bottom */}
      <OfflineBanner floating={hideNav || phoneFull || navVariant === "public"} />
      <PullToRefresh dusk={!hideNav && navVariant === "public"} />
      <main className="page-in flex-1 flex flex-col">{children}</main>
      {!noFooter && <Footer />}
      {!hideNav && !phoneFull && <BottomBar />}
    </div>
  );
}
