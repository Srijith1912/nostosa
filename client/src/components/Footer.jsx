import { Link } from "react-router-dom";
import Wordmark from "./ui/Wordmark";

// Footer (docs/DESIGN_SYSTEM.md §4).
export default function Footer() {
  return (
    <footer className="border-t border-line bg-bg">
      <div className="max-w-page mx-auto px-5 sm:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <Wordmark size="sm" />
          <p className="text-sm text-text-muted">Made for wanderers.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
          <FooterLink to="/contact">Contact</FooterLink>
          <FooterLink to="/privacy">Privacy</FooterLink>
          <span className="px-3 text-text-muted">
            © {new Date().getFullYear()} · Built by Srijith Mulupuri
          </span>
        </nav>
      </div>
    </footer>
  );
}

function FooterLink({ to, children }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center h-11 px-3 rounded-full text-text-2 hover:text-text hover:bg-raised transition"
    >
      {children}
    </Link>
  );
}
