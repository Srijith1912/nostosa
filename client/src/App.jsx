// client/src/App.jsx

import React, { Suspense, lazy, useLayoutEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import LocationSharer from './components/LocationSharer';
import { useAuth } from './contexts/useAuth';
import LoginPage from './pages/LoginPage';
import GoogleCallbackPage from './pages/GoogleCallbackPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignupPage from './pages/SignupPage';
import TripPlannerPage from './pages/TripPlannerPage';
import SavedTripsPage from './pages/SavedTripsPage';
import TripDetailPage from './pages/TripDetailPage';
import SharedTripPage from './pages/SharedTripPage';
import FeedPage from './pages/FeedPage';
import UserProfilePage from './pages/UserProfilePage';
import ExplorePage from './pages/ExplorePage';
import SettingsPage from './pages/SettingsPage';
import ContactPage from './pages/ContactPage';
import PrivacyPage from './pages/PrivacyPage';
import GroupsPage from './pages/GroupsPage';
import NewGroupPage from './pages/NewGroupPage';
import GroupPage, { GroupLinkPage } from './pages/GroupPage';
import ReportsPage from './pages/ReportsPage';
import NotificationsPage from './pages/NotificationsPage';
import { loginFor } from './utils/nextPath';
import SlowNotice from './components/SlowNotice';
import PageCrash from './components/PageCrash';

// Dev-only style guide for the redesign (/ui). Vite drops it from production builds.
const UiPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/UiPreviewPage')) : null;

const ProtectedRoute = ({ children }) => {
  const { user, isLoadingAuth } = useAuth();
  const location = useLocation();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg px-5">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-accent border-t-transparent mx-auto"></div>
          <p role="status" className="mt-4 text-text-2 text-sm">Loading…</p>
          <SlowNotice className="mt-1 min-h-[20px]" />
        </div>
      </div>
    );
  }

  if (user) return children;

  // Come back here after signing in, a shared post#anchor included
  return <Navigate to={loginFor(location)} replace />;
};

// Redirects /dashboard to the user's own profile (Dashboard merged into Profile).
const DashboardRedirect = () => {
  const { user, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/profile/${user.id}`} replace />;
};

// A new page starts at the top. Back and Forward keep the browser's own place,
// and a link to a #spot on a page goes there.
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const how = useNavigationType();
  const was = useRef(pathname);
  useLayoutEffect(() => {
    if (was.current === pathname) return; // only a new page, not ?tab= or a #spot on this one
    was.current = pathname;
    if (how !== 'POP' && !hash) window.scrollTo(0, 0);
  }, [pathname, hash, how]);
  return null;
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <LocationSharer />
        <PageCrash>
        <Routes>
          {/* Public landing — Explore */}
          <Route path="/" element={<ExplorePage />} />

          {/* Public auth */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/google" element={<GoogleCallbackPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/t/:shareId" element={<SharedTripPage />} />

          {/* Legacy aliases */}
          <Route path="/explore" element={<Navigate to="/" replace />} />
          <Route path="/dashboard" element={<DashboardRedirect />} />

          {/* Protected */}
          <Route path="/planner" element={<ProtectedRoute><TripPlannerPage /></ProtectedRoute>} />
          <Route path="/feed" element={<ProtectedRoute><FeedPage /></ProtectedRoute>} />
          <Route path="/profile/:userId" element={<ProtectedRoute><UserProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/trips" element={<ProtectedRoute><SavedTripsPage /></ProtectedRoute>} />
          <Route path="/trips/:id" element={<ProtectedRoute><TripDetailPage /></ProtectedRoute>} />
          <Route path="/groups" element={<ProtectedRoute><GroupsPage /></ProtectedRoute>} />
          <Route path="/groups/new" element={<ProtectedRoute><NewGroupPage /></ProtectedRoute>} />
          <Route path="/groups/:id" element={<ProtectedRoute><GroupPage /></ProtectedRoute>} />
          <Route path="/g/:code" element={<ProtectedRoute><GroupLinkPage /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />

          {UiPreviewPage && (
            <Route path="/ui" element={<Suspense fallback={null}><UiPreviewPage /></Suspense>} />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </PageCrash>
      </Router>
    </AuthProvider>
  );
}

export default App;
