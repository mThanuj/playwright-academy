import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
const KEY = 'academy-theme';

export function resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemPrefersDark ? 'dark' : 'light') : pref;
}

export function readThemePreference(): ThemePreference {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function applyTheme(pref: ThemePreference): void {
  localStorage.setItem(KEY, pref);
  document.documentElement.classList.toggle('dark', resolveTheme(pref, systemDark()) === 'dark');
}

export function useTheme() {
  const [preference, setPref] = useState<ThemePreference>(readThemePreference);
  const [resolved, setResolved] = useState(() => resolveTheme(readThemePreference(), systemDark()));
  // Keep every component that uses the hook (header toggle, settings radios) in step.
  useEffect(() => {
    const sync = () => {
      const pref = readThemePreference();
      setPref(pref);
      setResolved(resolveTheme(pref, systemDark()));
    };
    window.addEventListener('academy-theme-change', sync);
    return () => window.removeEventListener('academy-theme-change', sync);
  }, []);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (preference === 'system') {
        applyTheme('system');
        setResolved(resolveTheme('system', mq.matches));
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [preference]);
  const setPreference = useCallback((p: ThemePreference) => {
    applyTheme(p);
    setPref(p);
    setResolved(resolveTheme(p, systemDark()));
    window.dispatchEvent(new CustomEvent('academy-theme-change'));
  }, []);
  return { preference, resolved, setPreference };
}
