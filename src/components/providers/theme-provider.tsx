'use client';

import * as React from 'react';
import type { ThemePreference } from '@/types/domain';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'dark' | 'light';
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

function getSystemTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemePreference>('dark');
  const [resolvedTheme, setResolvedTheme] = React.useState<'dark' | 'light'>('dark');

  const applyTheme = React.useCallback((pref: ThemePreference) => {
    const resolved = pref === 'system' ? getSystemTheme() : pref;
    setResolvedTheme(resolved);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolved);
    }
  }, []);

  React.useEffect(() => {
    const saved =
      typeof window !== 'undefined' ? window.localStorage.getItem('pp-theme') : null;
    const initial: ThemePreference =
      saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
    setThemeState(initial);
    applyTheme(initial);

    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      if (initial === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [applyTheme]);

  const setTheme = React.useCallback(
    (next: ThemePreference) => {
      setThemeState(next);
      applyTheme(next);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('pp-theme', next);
      }
    },
    [applyTheme]
  );

  const cycleTheme = React.useCallback(() => {
    const order: ThemePreference[] = ['dark', 'light', 'system'];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]!);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
