import { useEffect, useState } from 'react';

// Reads the user's OS/browser light-or-dark preference without using browser storage
function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useTheme() {
  // "null" means we are following the system setting; "light" or "dark" means the user clicked the toggle
  const [manualTheme, setManualTheme] = useState(null);
  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);

  useEffect(() => {
    if (!window.matchMedia) return undefined;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => {
      setSystemDark(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    // Stop listening when the app unmounts so we do not leak event listeners
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const isDark = manualTheme ? manualTheme === 'dark' : systemDark;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  function toggleTheme() {
    setManualTheme(isDark ? 'light' : 'dark');
  }

  return { isDark, toggleTheme };
}
