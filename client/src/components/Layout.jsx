import Navbar from "./Navbar";
import Footer from "./Footer";

// Page shell: navbar, content, footer.
// navVariant="public" lays a transparent navbar over the page's hero (Explore,
// auth pages); the default "app" navbar sits above the content.
export default function Layout({ children, hideNav = false, navVariant = "app" }) {
  return (
    <div className="relative min-h-screen flex flex-col bg-bg text-text text-left">
      {!hideNav && <Navbar variant={navVariant} />}
      <main className="flex-1 flex flex-col">{children}</main>
      <Footer />
    </div>
  );
}
