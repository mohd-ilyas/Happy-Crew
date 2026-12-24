import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../components/common/AppHeader';
import { useLang } from '../../../context/LangContext';
import { useAudioScreen } from '../../../context/AudioContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

const SUPPORT_EMAIL = 'contact.happy.ride.and.crew@gmail.com';

const HelpScreen: React.FC = () => {
  const { t } = useLang();
  const { palette } = useTheme();
  const s = useThemedStyles(baseStyles);
  useAudioScreen(t('helpInstructions'));

  return (
    <SafeAreaView style={s.safe}>
      <AppHeader title="Contact Us" />
      <ScrollView style={s.scrollView} contentContainerStyle={s.body}>
        <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[s.heading, { color: palette.text }]}>Contact Us</Text>
          <Text style={[s.sub, { color: palette.text }]}>
            If any queries drop a mail to{' '}
            <Pressable onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
              <Text style={[s.email, { color: palette.text }]}>{SUPPORT_EMAIL}</Text>
            </Pressable>
          </Text>
          <Text style={[s.sub, { color: palette.text }]}>
            Do mention your issue along with your crew id.
          </Text>
          <Text style={[s.sub, { color: palette.text, marginBottom: 0 }]}>
            Our team will get back to you.
          </Text>
        </View>
        <Text style={[s.placeholder, { color: palette.mutedText }]}>
          — Happy Crew, EvoRES Technology LLP —
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 2,
    borderRadius: 12,
    padding: 24,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 14,
    textAlign: 'center',
  },
  sub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 10,
  },
  email: {
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  placeholder: {
    fontSize: 11,
    marginTop: 28,
    textAlign: 'center',
  },
});

export default HelpScreen;
