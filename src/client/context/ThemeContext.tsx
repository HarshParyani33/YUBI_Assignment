import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface ChartPalette {
  grid: string;
  axis: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  primary: string;
  secondary: string;
  highlight: string;
  success: string;
  warning: string;
  error: string;
  series: string[];
}

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (pref: ThemePreference) => void;
  chartPalette: ChartPalette;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'vyse_theme';
const LEGACY_STORAGE_KEY = 'portfopilot_theme';

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return pref;
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    try {
      const saved =
        localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'light';
  });

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(preference)
  );

  const applyDom = useCallback((resolved: ResolvedTheme) => {
    document.documentElement.setAttribute('data-theme', resolved);
    if (resolved === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    const next = resolveTheme(preference);
    setResolvedTheme(next);
    applyDom(next);
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {}
  }, [preference, applyDom]);

  useEffect(() => {
    if (preference !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const next = mq.matches ? 'dark' : 'light';
      setResolvedTheme(next);
      applyDom(next);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference, applyDom]);

  const setTheme = useCallback((pref: ThemePreference) => {
    setPreference(pref);
  }, []);

  const chartPalette = useMemo<ChartPalette>(() => {
    if (resolvedTheme === 'dark') {
      return {
        grid: '#2B3951',
        axis: '#AAB8D0',
        tooltipBg: '#1C2637',
        tooltipBorder: '#3A4C6B',
        tooltipText: '#EAF0FC',
        primary: '#8DADEB',
        secondary: '#7188B7',
        highlight: '#A9C2F2',
        success: '#34D399',
        warning: '#FBBF24',
        error: '#F87171',
        series: ['#8DADEB', '#34D399', '#7188B7', '#FBBF24', '#60A5FA', '#94A3B8'],
      };
    }
    return {
      grid: '#DCE2EC',
      axis: '#68758A',
      tooltipBg: '#FFFFFF',
      tooltipBorder: '#C5D0E0',
      tooltipText: '#202A3A',
      primary: '#243B63',
      secondary: '#7188B7',
      highlight: '#8DADEB',
      success: '#157F4E',
      warning: '#A8640A',
      error: '#B33A3A',
      series: ['#243B63', '#157F4E', '#7188B7', '#A8640A', '#8DADEB', '#68758A'],
    };
  }, [resolvedTheme]);

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setTheme, chartPalette }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
