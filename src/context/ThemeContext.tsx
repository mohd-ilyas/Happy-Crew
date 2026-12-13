import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = 'happy-crew.theme';

export type ThemeMode = 'light' | 'dark';

export interface ThemePalette {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  border: string;
  placeholder: string;
  subtleSurface: string;
  inverseBackground: string;
  inverseText: string;
}

const palettes: Record<ThemeMode, ThemePalette> = {
  light: {
    background: '#FFFFFF',
    surface: '#FFFFFF',
    text: '#000000',
    mutedText: '#666666',
    border: '#111111',
    placeholder: '#888888',
    subtleSurface: '#F2F2F2',
    inverseBackground: '#000000',
    inverseText: '#FFFFFF',
  },
  dark: {
    background: '#000000',
    surface: '#111111',
    text: '#FFFFFF',
    mutedText: '#B8B8B8',
    border: '#E5E5E5',
    placeholder: '#999999',
    subtleSurface: '#202020',
    inverseBackground: '#FFFFFF',
    inverseText: '#000000',
  },
};

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  palette: palettes.light,
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>('light');
  const userChangedTheme = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((storedTheme) => {
        if (
          active &&
          !userChangedTheme.current &&
          (storedTheme === 'light' || storedTheme === 'dark')
        ) {
          setMode(storedTheme);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = () => {
    userChangedTheme.current = true;
    setMode((currentMode) => {
      const nextMode = currentMode === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch(() => undefined);
      return nextMode;
    });
  };

  return (
    <ThemeContext.Provider value={{ mode, palette: palettes[mode], toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);