import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type Theme = 'dark' | 'light';

export interface OverlaySettings {
  face: boolean;
  hands: boolean;
  objects: boolean;
}

interface SettingsContextValue {
  theme: Theme;
  toggleTheme: () => void;
  overlay: OverlaySettings;
  setOverlayOption: (key: keyof OverlaySettings, value: boolean) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const THEME_KEY = 'sensomind-theme';
const OVERLAY_KEY = 'sensomind-overlay';

function loadOverlay(): OverlaySettings {
  try {
    const raw = localStorage.getItem(OVERLAY_KEY);
    if (raw) return { face: true, hands: true, objects: true, ...JSON.parse(raw) };
  } catch {
    // valor corrompido -> usa o padrão
  }
  return { face: true, hands: true, objects: true };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark',
  );
  const [overlay, setOverlay] = useState<OverlaySettings>(loadOverlay);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(OVERLAY_KEY, JSON.stringify(overlay));
  }, [overlay]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const setOverlayOption = useCallback((key: keyof OverlaySettings, value: boolean) => {
    setOverlay((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <SettingsContext.Provider value={{ theme, toggleTheme, overlay, setOverlayOption }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings deve ser usado dentro de SettingsProvider');
  return ctx;
}
