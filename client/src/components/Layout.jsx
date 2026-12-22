import Navbar from "./Navbar";
import Footer from "./Footer";
import { OfflineBanner } from "./OfflineNotice";
import PullToRefresh from "./PullToRefresh";
import BottomBar from "./BottomBar";

// Page shell: navbar, content, footer, and the bottom bar on phones (pad-nav
// keeps the footer clear of it).
// navVariant="public" lays a transparent navbar over the page's hero (Explore,
// auth pages); the default "app" navbar sits above the content.
export default function Layout({ children, hideNav = false, navVariant = "app" }) {
  return (
    <div className="relative min-h-screen flex flex-col bg-bg text-text text-left pad-nav">
      {!hideNav && <Navbar variant={navVariant} />}
      {/* Over a hero the navbar floats, so the offline line sits at the bottom */}
      <OfflineBanner floating={hideNav || navVariant === "public"} />
      <PullToRefresh dusk={!hideNav && navVariant === "public"} />
      <main className="flex-1 flex flex-col">{children}</main>
      <Footer />
      {!hideNav && <BottomBar />}
    </div>
  );
}
