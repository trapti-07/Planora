import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  Student: '/student',
  Faculty: '/faculty',
  HOD: '/hod',
  Director: '/director',
  Admin: '/admin',
};

export function getRoleHomeRoute(role) {
  return ROLE_HOME_ROUTES[role] || '/login';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('planora_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('planora_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('planora_user', JSON.stringify(data.user));
    } catch {
      localStorage.removeItem('planora_token');
      localStorage.removeItem('planora_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('planora:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('planora:unauthorized', handleUnauthorized);
  }, []);

  const setSession = (token, userObj) => {
    localStorage.setItem('planora_token', token);
    localStorage.setItem('planora_user', JSON.stringify(userObj));
    setUser(userObj);
  };

  const logout = () => {
    localStorage.removeItem('planora_token');
    localStorage.removeItem('planora_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        setSession,
        refreshUser,
        logout,
        toasts,
        showToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
