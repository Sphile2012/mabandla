import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import { prince } from '@/api/princeClient';

const AuthContext = createContext();

const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState({});
  const lastActivity = useRef(Date.now());

  useEffect(() => {
    checkAppState();
    return setupActivityTracker();
  }, []);

  const setupActivityTracker = () => {
    const updateActivity = () => { lastActivity.current = Date.now(); };

    // Track user activity
    window.addEventListener('mousemove', updateActivity);
    window.addEventListener('keydown', updateActivity);
    window.addEventListener('click', updateActivity);
    window.addEventListener('scroll', updateActivity);

    return () => {
      window.removeEventListener('mousemove', updateActivity);
      window.removeEventListener('keydown', updateActivity);
      window.removeEventListener('click', updateActivity);
      window.removeEventListener('scroll', updateActivity);
    };
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    const checkSession = setInterval(() => {
      const now = Date.now();
      if (now - lastActivity.current > SESSION_TIMEOUT) {
        logout();
      }
    }, 60000); // Check every minute

    return () => clearInterval(checkSession);
  }, [isAuthenticated]);

  const checkAppState = async () => {
    try {
      setIsLoadingAuth(true);
      setAuthError(null);

      const currentUser = await prince.auth.me();
      setUser(currentUser);
      setIsAuthenticated(Boolean(currentUser));
      if (currentUser) lastActivity.current = Date.now();
      return currentUser;
    } catch (error) {
      setUser(null);
      setIsAuthenticated(false);
      setAuthError(error.status === 401 ? null : error);
      return null;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const setAuthenticatedUser = (currentUser) => {
    setUser(currentUser || null);
    setIsAuthenticated(Boolean(currentUser));
    setAuthError(null);
    if (currentUser) lastActivity.current = Date.now();
  };

  const logout = (redirectUrl = window.location.href) => {
    setAuthenticatedUser(null);
    lastActivity.current = 0;
    prince.auth.logout(redirectUrl);
  };

  const navigateToLogin = () => {
    prince.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      setAuthenticatedUser,
      logout,
      navigateToLogin,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
