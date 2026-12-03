import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { bridge } from './bridge';

export type ConsoleThemeMode = 'light' | 'dark';

const THEME_KEY = 'shalom.console.theme';

export function getInitialConsoleTheme(): ConsoleThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

export function applyConsoleTheme(theme: ConsoleThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

interface ThemeContextValue {
  theme: ConsoleThemeMode;
  setTheme: (theme: ConsoleThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ConsoleThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ConsoleThemeMode>(getInitialConsoleTheme);

  useEffect(() => {
    applyConsoleTheme(theme);
  }, [theme]);

  useEffect(() => {
    bridge?.store
      ?.get()
      .then((s) => {
        if ((s.uiTheme === 'light' || s.uiTheme === 'dark') && !localStorage.getItem(THEME_KEY)) {
          localStorage.setItem(THEME_KEY, s.uiTheme);
          applyConsoleTheme(s.uiTheme);
          setThemeState(s.uiTheme);
        }
      })
      .catch(() => {});
  }, []);

  const setTheme = useCallback((next: ConsoleThemeMode) => {
    localStorage.setItem(THEME_KEY, next);
    applyConsoleTheme(next);
    setThemeState(next);
    void bridge?.store?.patch({ uiTheme: next }).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ConsoleThemeMode = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      applyConsoleTheme(next);
      void bridge?.store?.patch({ uiTheme: next }).catch(() => {});
      return next;
    });
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useConsoleTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useConsoleTheme must be used inside ConsoleThemeProvider');
  return ctx;
}

export function ConsoleThemeToggle({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const { theme, toggleTheme } = useConsoleTheme();
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`glass-strong inline-flex items-center justify-center gap-1.5 rounded-xl text-muted transition hover:bg-subtle hover:text-ink active:scale-[0.97] ${compact ? 'size-8' : 'h-8 px-2.5 text-xs font-medium'} ${className}`}
    >
      {isDark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
