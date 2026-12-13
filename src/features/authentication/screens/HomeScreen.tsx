import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';

import { AudioButton } from '../../../components/icons/HeaderIcons';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Home'>;
type TabKey = 'home' | 'history' | 'profile';

const AUDIO_ANNOUNCEMENT =
  'Happy Crew. Hey Pranay. Welcome back. Your profile is under verification. We will let you know once your verification is completed.';

const BottomIcon: React.FC<{ type: TabKey; active?: boolean }> = ({
  type,
  active = false,
}) => {
  const color = type === 'history' ? '#1686F8' : '#303030';

  if (type === 'home') {
    return (
      <Svg width={27} height={27} viewBox="0 0 24 24" fill="none">
        <Path d="m2 11 10-8 10 8v10h-7v-7H9v7H2V11Z" fill={color} />
        <Path d="M17 4h3v4l-3-2.4V4Z" fill={color} />
      </Svg>
    );
  }

  if (type === 'history') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 7v5l3 2m5-2a8 8 0 1 1-2.34-5.66M20 4v5h-5"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={28} height={27} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9v-2a8 8 0 0 1 16 0v2H4Z"
        stroke={color}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {active ? <Path d="M4 19h16v2H4z" fill={color} /> : null}
    </Svg>
  );
};

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { palette } = useTheme();
  const { t } = useLang();
  const [activeTab, setActiveTab] = useState<TabKey>('home');

  useAudioScreen(AUDIO_ANNOUNCEMENT);

  const handleTabPress = (tab: TabKey) => {
    setActiveTab(tab);
    if (tab === 'profile') {
      navigation.navigate('Profile');
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View style={styles.brandArea}>
            <View style={styles.brandBox}>
              <Text style={styles.brand}>Happy{'\n'}Crew</Text>
            </View>
            <Text style={[styles.tagline, { color: palette.text }]}>
              {t('tagline').toUpperCase()}
            </Text>
          </View>
          <View style={styles.speakerFrame}>
            <View style={styles.speakerButton}>
              <AudioButton />
            </View>
          </View>
        </View>

        <View style={styles.welcome}>
          <Text style={[styles.greeting, { color: palette.text }]}>Hey Pranay!!!</Text>
          <Text style={[styles.greeting, { color: palette.text }]}>Welcome Back</Text>
        </View>

        <View style={styles.messageContainer}>
          <View style={[styles.statusCard, { borderColor: palette.border }]}>
            <Text style={[styles.verificationTitle, { color: palette.text }]}>
              Your Profile is under verification
            </Text>
            <Text style={[styles.verificationSubtext, { color: palette.text }]}>
              We will let you know once your verification is completed
            </Text>
          </View>
        </View>

        <View style={[styles.bottomArea, { backgroundColor: palette.background }]}>
          <View style={[styles.bottomNav, { borderColor: palette.border }]}>
            <Pressable
              style={styles.navItem}
              onPress={() => handleTabPress('home')}
              accessibilityRole="button"
              accessibilityLabel="Home"
              accessibilityState={{ selected: activeTab === 'home' }}
            >
              <BottomIcon type="home" active={activeTab === 'home'} />
            </Pressable>
            <Pressable
              style={styles.navItem}
              onPress={() => handleTabPress('history')}
              accessibilityRole="button"
              accessibilityLabel="History"
              accessibilityState={{ selected: activeTab === 'history' }}
            >
              <BottomIcon type="history" active={activeTab === 'history'} />
            </Pressable>
            <Pressable
              style={styles.navItem}
              onPress={() => handleTabPress('profile')}
              accessibilityRole="button"
              accessibilityLabel="Profile"
              accessibilityState={{ selected: activeTab === 'profile' }}
            >
              <BottomIcon type="profile" active={activeTab === 'profile'} />
            </Pressable>
          </View>
          <Text style={[styles.footer, { color: palette.text }]}>
            © All Rights Reserved with EvoRES Technology LLP
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    minHeight: 48,
    marginTop: 12,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  brandBox: {
    width: 76,
    height: 46,
    borderWidth: 2,
    borderColor: '#000000',
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  brandArea: {
    alignItems: 'center',
  },
  tagline: {
    width: 100,
    marginTop: 4,
    fontSize: 6,
    lineHeight: 7,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  speakerFrame: {
    position: 'absolute',
    right: 0,
    width: 42,
    height: 42,
    borderWidth: 2,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  speakerButton: {
    transform: [{ scale: 0.72 }],
  },
  welcome: {
    marginBottom: 16,
    gap: 2,
  },
  greeting: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  messageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 64,
  },
  statusCard: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 8,
    alignItems: 'center',
    gap: 10,
  },
  verificationTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  verificationSubtext: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 240,
  },
  bottomArea: {
    paddingBottom: 6,
  },
  bottomNav: {
    height: 48,
    borderWidth: 1,
    borderRadius: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 13,
  },
});

export default HomeScreen;