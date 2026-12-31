import React, { startTransition, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { errorText } from '../services/serverStatus';
import { AuthContext } from './useAuth';
import { forgetCopies, saveAccount, savedAccount, unreachable } from '../utils/offline';
import { isOffline } from '../services/serverStatus';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [error, setError] = useState(null);
  // True while the account shown is the copy saved on this device (no
  // connection, or the server can't be reached). Saved trips still open.
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let usingCopy = false;
    let stopped = false;
    let retry;
    const restoreAuth = async () => {
      if (stopped) return;
      clearTimeout(retry);
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          setToken(storedToken);
          // No connection: go on with the copy at once rather than wait on the network
          if (isOffline() && savedAccount()) throw { offline: true };
          const userData = await authService.getCurrentUser(storedToken);
          if (localStorage.getItem('token') === storedToken) {
            setUser(userData);
            setOffline(false);
            setError(null);
            usingCopy = false;
          }
        } catch (err) {
          // Someone may have logged in again while this was waiting
          if (localStorage.getItem('token') === storedToken) {
            const copy = (err?.offline || unreachable(err)) && savedAccount();
            if (copy) {
              // No answer, but this device knows the account: carry on with it
              setUser(copy.user);
              setOffline(true);
              usingCopy = true;
              // Online but no answer (the server is waking): ask again soon
              if (navigator.onLine) retry = setTimeout(restoreAuth, 30_000);
            } else if (!usingCopy) {
              // Forget the login only when the server turns it down. If the server
              // is asleep or unreachable, it still works on the next visit.
              if ([401, 403, 404].includes(err.response?.status)) localStorage.removeItem('token');
              else setError(errorText(err, "Couldn't load your account. Try again in a minute."));
              setToken(null);
              setUser(null);
            }
          }
        }
      }
      setIsLoadingAuth(false);
    };

    restoreAuth();
    // Back online after starting with the saved copy: check the account again
    const onOnline = () => usingCopy && restoreAuth();
    window.addEventListener('online', onOnline);
    return () => {
      stopped = true;
      clearTimeout(retry);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  // Keep a copy of the account for the next time there's no connection
  useEffect(() => {
    if (user && token && !offline) saveAccount(user);
  }, [user, token, offline]);

  const login = async (email, password) => {
    try {
      setIsLoading(true);
      setError(null);
      const { token: newToken, user: userData } = await authService.login(email, password);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return { success: true };
    } catch (err) {
      const errorMessage = errorText(err, 'Login failed');
      setError(errorMessage);
      return { success: false, error: errorMessage, status: err.response?.status };
    } finally {
      setIsLoading(false);
    }
  };

  // A new password from an emailed reset link; logs this device in
  const resetPassword = async (resetToken, password) => {
    try {
      const { token: newToken, user: userData } = await authService.resetPassword(resetToken, password);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return { success: true };
    } catch (err) {
      return { success: false, error: errorText(err, "Couldn't reset the password") };
    }
  };

  // Back from Google's full-page sign-in with a one-time code
  const finishGoogleSignIn = async (code) => {
    try {
      setIsLoading(true);
      setError(null);
      const { token: newToken, user: userData } = await authService.googleExchange(code);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return { success: true };
    } catch (err) {
      const errorMessage = errorText(err, 'Google sign-in failed');
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (credential) => {
    try {
      setIsLoading(true);
      setError(null);
      const { token: newToken, user: userData } = await authService.googleAuth(credential);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return { success: true };
    } catch (err) {
      const errorMessage = errorText(err, 'Google sign-in failed');
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name, email, password) => {
    try {
      setIsLoading(true);
      setError(null);
      const { token: newToken, user: userData } = await authService.register(name, email, password);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return { success: true };
    } catch (err) {
      const errorMessage = errorText(err, 'Registration failed');
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  // The state change runs as a transition, as React Router's moves do, so
  // "log out, then go home" lands at home in one step. Otherwise the page being
  // left sees no user first and sends you to its login page.
  const logout = () => {
    forgetCopies();
    localStorage.removeItem('token');
    startTransition(() => {
      setToken(null);
      setUser(null);
      setError(null);
      setOffline(false);
    });
  };

  const updateProfile = async (updates) => {
    try {
      const updated = await authService.updateProfile(updates);
      setUser(updated);
      return { success: true, user: updated };
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Failed to update profile';
      return { success: false, error: errorMessage };
    }
  };

  // A small change the server has already made (the privacy switch, say)
  const patchUser = (fields) => setUser((u) => (u ? { ...u, ...fields } : u));

  const value = {
    user,
    patchUser,
    token,
    isLoading,
    isLoadingAuth,
    offline,
    error,
    login,
    loginWithGoogle,
    finishGoogleSignIn,
    resetPassword,
    register,
    logout,
    updateProfile,
    isAuthenticated: !!user && !!token,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
