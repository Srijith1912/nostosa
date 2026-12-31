import { Component } from "react";
import { useLocation } from "react-router-dom";
import { Button, Wordmark } from "./ui";

// If a page throws while drawing, show a way out instead of a blank screen.
// Keyed by the path, so going to another page starts clean.
class Catch extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("Page crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-screen bg-bg px-5 py-16 text-text">
        <div className="mx-auto max-w-sm text-center">
          <Wordmark />
          <h1 className="mt-8 text-xl font-semibold">Something went wrong on this page</h1>
          <p className="mt-2 text-sm text-text-2">It's not you. Try again, or reload the page.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="secondary" onClick={() => this.setState({ failed: false })}>
              Try again
            </Button>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </div>
        </div>
      </div>
    );
  }
}

export default function PageCrash({ children }) {
  const { pathname } = useLocation();
  return <Catch key={pathname}>{children}</Catch>;
}
