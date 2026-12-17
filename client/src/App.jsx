// client/src/App.jsx

import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/useAuth';
import LoginPage from './pages/LoginPage';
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

// Dev-only style guide for the redesign (/ui). Vite drops it from production builds.
const UiPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/UiPreviewPage')) : null;
// Dev-only Profile mockups (/mock/profile/pick, /a, /b, /c), removed once a layout is built.
const ProfileMockPage = import.meta.env.DEV ? lazy(() => import('./pages/mock/ProfileMockPage')) : null;
const ProfileV2Mock = import.meta.env.DEV ? lazy(() => import('./pages/mock/ProfileV2Mock')) : null;

const ProtectedRoute = ({ children }) => {
  const { user, isLoadingAuth } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-forest-500 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-ink-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) return children;

  return <Navigate to="/login" replace />;
};

// Redirects /dashboard to the user's own profile (Dashboard merged into Profile).
const DashboardRedirect = () => {
  const { user, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/profile/${user.id}`} replace />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public landing — Explore */}
          <Route path="/" element={<ExplorePage />} />

          {/* Public auth */}
          <Route path="/login" element={<LoginPage />} />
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

          {UiPreviewPage && (
            <Route path="/ui" element={<Suspense fallback={null}><UiPreviewPage /></Suspense>} />
          )}
          {ProfileV2Mock && (
            <Route path="/mock/profile/v2" element={<Suspense fallback={null}><ProfileV2Mock /></Suspense>} />
          )}
          {ProfileMockPage && (
            <Route path="/mock/profile/:layout?" element={<Suspense fallback={null}><ProfileMockPage /></Suspense>} />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
