import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';

import { LangProvider } from './context/LangContext';
import { AudioProvider } from './context/AudioContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import AuthNavigator from './navigation/AuthNavigator';
import { SignUpProvider } from './context/SignUpContext';

const ThemedApp: React.FC = () => {
  const { mode, palette } = useTheme();

  return (
    <View style={[styles.browserBackground, { backgroundColor: mode === 'dark' ? '#181818' : '#D7D7D7' }]}>
      <View style={[styles.androidViewport, { backgroundColor: palette.background }]}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <AudioProvider>
          <NavigationContainer>
            <SignUpProvider>
  <AuthNavigator />
</SignUpProvider>
            <AuthNavigator />
          </NavigationContainer>
        </AudioProvider>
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
    maxWidth: 412,
    backgroundColor: '#FFFFFF',
  },
});

export default App;
