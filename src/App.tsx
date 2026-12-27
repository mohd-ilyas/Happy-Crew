import React, { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';

import { LangProvider } from './context/LangContext';
import { AudioProvider } from './context/AudioContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import AuthNavigator from './navigation/AuthNavigator';
import { SignUpProvider } from './context/SignUpContext';
import { SplashAnimationOverlay } from './components/common/SplashAnimationOverlay';

const ThemedApp: React.FC = () => {
  const { mode, palette } = useTheme();

  const navigationTheme = useMemo(() => {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: mode === 'dark',
      colors: {
        ...base.colors,
        primary: palette.text,
        background: palette.background,
        card: palette.surface,
        text: palette.text,
        border: palette.border,
      },
    };
  }, [mode, palette]);

  return (
    <View
      style={[
        styles.browserBackground,
        {
          backgroundColor:
            Platform.OS === 'web'
              ? mode === 'dark'
                ? '#181818'
                : '#D7D7D7'
              : palette.background,
        },
      ]}
    >
      <View
        style={[
          styles.androidViewport,
          Platform.OS === 'web' && styles.webViewport,
          { backgroundColor: palette.background },
        ]}
      >
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <AudioProvider>
          <NavigationContainer
            theme={navigationTheme}
            documentTitle={{
              formatter: () => 'Happy Crew',
            }}
          >
            <SignUpProvider>
              <AuthNavigator />
            </SignUpProvider>
          </NavigationContainer>
        </AudioProvider>
        <SplashAnimationOverlay
          backgroundColor={palette.background}
          textColor={palette.text}
        />
      </View>
    </View>
  );
};

const App: React.FC = () => (
  <SafeAreaProvider>
    <LangProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </LangProvider>
  </SafeAreaProvider>
);

const styles = StyleSheet.create({
  browserBackground: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Platform.OS === 'web' ? '#D7D7D7' : '#FFFFFF',
  },
  androidViewport: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  webViewport: {
    maxWidth: 412,
  },
});

export default App;
