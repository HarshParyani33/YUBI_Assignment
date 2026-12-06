import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAccessToken } from '../services/api';
import { ThemePreference, useTheme } from './ThemeContext';

export interface AuthUser {
  userId: string;
  fullName: string;
  email: string;
  role: 'DEMO' | 'USER';
  themePreference: ThemePreference;
  savedWatchlistClientIds: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const applyUser = useCallback(
    (nextUser: AuthUser | null, token?: string | null) => {
      setUser(nextUser);
      setAccessToken(token ?? null);
      if (nextUser?.themePreference) {
        // Respect explicit local storage if user already toggled locally before login, else use account preference
        const hasLocal =
          localStorage.getItem('vyse_theme') || localStorage.getItem('portfopilot_theme');
        if (!hasLocal) setTheme(nextUser.themePreference);
      }
    },
    [setTheme]
  );

  const bootstrapSession = useCallback(async () => {
    try {
      const res = await api.getSession();
      if (res.authenticated && res.user) {
        applyUser(res.user, res.accessToken);
      } else {
        applyUser(null, null);
      }
    } catch {
      applyUser(null, null);
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      applyUser(res.user, res.accessToken);
    },
    [applyUser]
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password: string;
      confirmPassword: string;
    }) => {
      const res = await api.register(input);
      applyUser(res.user, res.accessToken);
    },
    [applyUser]
  );

  const loginDemo = useCallback(async () => {
    const res = await api.loginDemo();
    applyUser(res.user, res.accessToken);
  }, [applyUser]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      applyUser(null, null);
    }
  }, [applyUser]);

  const refreshUser = useCallback(async () => {
    const res = await api.getMe();
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, loginDemo, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
