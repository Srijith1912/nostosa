import React, { startTransition, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { errorText } from '../services/serverStatus';
import { AuthContext } from './useAuth';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const restoreAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          setToken(storedToken);
          const userData = await authService.getCurrentUser(storedToken);
          if (localStorage.getItem('token') === storedToken) setUser(userData);
        } catch (err) {
          // Someone may have logged in again while this was waiting
          if (localStorage.getItem('token') === storedToken) {
            // Forget the login only when the server turns it down. If the server
            // is asleep or unreachable, it still works on the next visit.
            if ([401, 403, 404].includes(err.response?.status)) localStorage.removeItem('token');
            else setError(errorText(err, "Couldn't load your account. Try again in a minute."));
            setToken(null);
            setUser(null);
          }
        }
      }
      setIsLoadingAuth(false);
    };

    restoreAuth();
  }, []);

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
      return { success: false, error: errorMessage };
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
    localStorage.removeItem('token');
    startTransition(() => {
      setToken(null);
      setUser(null);
      setError(null);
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

  const value = {
    user,
    token,
    isLoading,
    isLoadingAuth,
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
