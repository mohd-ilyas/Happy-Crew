<<<<<<< Updated upstream
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AudioButton } from '../icons/HeaderIcons';
import { LANGUAGES } from '../../localization';
import { useLang } from '../../context/LangContext';
import { useTheme } from '../../context/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';
=======
import React from 'react';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
>>>>>>> Stashed changes

import { useAudio } from '../../context/AudioContext';

interface LanguageAudioHeaderProps {
  title?: string;
  onBack?: () => void;
  showBack?: boolean;
}

const BLACK = '#111111';
const WHITE = '#FFFFFF';

const BackArrowIcon: React.FC = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M19 12H5M11 6l-6 6 6 6"
      stroke={BLACK}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SpeakerIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M11 5L6 9H3v6h3l5 4V5Z"
      fill={BLACK}
      stroke={BLACK}
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
    {muted ? (
      <Path
        d="M16 9l5 6M21 9l-5 6"
        stroke={BLACK}
        strokeWidth={2}
        strokeLinecap="round"
      />
    ) : (
      <>
        <Path
          d="M15.5 8.5a5 5 0 0 1 0 7"
          stroke={BLACK}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path
          d="M18.5 6a8.5 8.5 0 0 1 0 12"
          stroke={BLACK}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </>
    )}
  </Svg>
);

const LanguageAudioHeader: React.FC<LanguageAudioHeaderProps> = ({
  title = 'Happy Crew',
  onBack,
  showBack = true,
}) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const audio = useAudio() as {
    isMuted?: boolean;
    muted?: boolean;
    toggleMute?: () => void;
    toggleAudio?: () => void;
  };

  const isMuted = Boolean(audio?.isMuted ?? audio?.muted);
  const handleToggleAudio = () => {
    if (audio?.toggleMute) {
      audio.toggleMute();
    } else if (audio?.toggleAudio) {
      audio.toggleAudio();
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const topInset =
    insets.top > 0
      ? insets.top
      : Platform.OS === 'android'
        ? StatusBar.currentHeight ?? 0
        : 0;

  return (
<<<<<<< Updated upstream
    <>
      <View style={themedStyles.header}>
        <Pressable
          style={[themedStyles.languageButton, { backgroundColor: palette.surface }]}
          onPress={() => setLanguagePickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={t('selectLanguageAccessibility')}
        >
          <Text style={[themedStyles.languageText, { color: palette.text }]}>{abbreviation}</Text>
        </Pressable>
        <View style={styles.spacer} />
        <View style={themedStyles.audioButton}>
          <AudioButton />
        </View>
=======
    <View style={[styles.header, { paddingTop: topInset + 10 }]}>
      <StatusBar barStyle="light-content"/>

      <View style={styles.leftGroup}>
        {showBack ? (
          <Pressable
            style={styles.backBtn}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
          >
            <BackArrowIcon />
          </Pressable>
        ) : null}

        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
>>>>>>> Stashed changes
      </View>

      <Pressable
        style={styles.audioBtn}
        onPress={handleToggleAudio}
        accessibilityRole="button"
        accessibilityLabel={isMuted ? 'Unmute audio' : 'Mute audio'}
        hitSlop={8}
      >
        <SpeakerIcon muted={isMuted} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
<<<<<<< Updated upstream
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  languageButton: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: { color: '#111111', fontSize: 13, fontWeight: '700' },
  spacer: { flex: 1 },
  audioButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
=======
>>>>>>> Stashed changes
    width: '100%',
    backgroundColor: BLACK,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 18,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: WHITE,
    flexShrink: 1,
  },
  audioBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default LanguageAudioHeader;
