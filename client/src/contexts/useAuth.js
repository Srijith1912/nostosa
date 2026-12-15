import { createContext, useContext } from 'react';

// Kept apart from AuthProvider so AuthContext.jsx only exports a component,
// which is what React Fast Refresh needs.
export const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
