import { Link, useNavigate } from "react-router-dom";

// True when this tab has an earlier page of the app to go back to (React
// Router counts its own entries in history.state.idx)
const canGoBack = () => (window.history.state?.idx ?? 0) > 0;

// A back arrow or link that returns to the page you came from (Group info,
// someone's profile, a chat…), like the browser's Back. With nowhere to go
// back to (a link opened in a new tab), it goes to `to` instead. `label` is
// what it says then; going back it says `backLabel`. `children` replaces the
// words entirely (an icon-only header button).
export default function BackLink({ to, label, backLabel = "Back", className = "", children, ...rest }) {
  const navigate = useNavigate();
  const back = canGoBack();
  return (
    <Link
      to={to}
      onClick={(e) => {
        if (!canGoBack() || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(-1);
      }}
      className={className}
      {...rest}
    >
      {typeof children === "function" ? children(back ? backLabel : label) : children}
    </Link>
  );
}
