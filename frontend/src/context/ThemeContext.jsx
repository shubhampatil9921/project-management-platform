import { createContext, useContext, useEffect, useState } from 'react';

const KEY = 'pm_theme'; // 'light' | 'dark' | 'system'
const ThemeContext = createContext({ theme: 'system', setTheme: () => {} });

const prefersDark = () => Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
const apply = (theme) =>
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && prefersDark()));

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; }
  });

  useEffect(() => {
    apply(theme);
    try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable */ }
    if (theme !== 'system' || !window.matchMedia) return undefined;
    // In System mode, follow the device setting live.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
