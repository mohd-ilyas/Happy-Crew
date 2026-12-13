import React from 'react';
import {
  ScrollView,
  View, Text, StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { AuthStackParamList } from '../../../navigation/types';
import { useLang } from '../../../context/LangContext';
import LanguageAudioHeader from '../../../components/common/LanguageAudioHeader';
import { useAudioScreen } from '../../../context/AudioContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

type Nav   = NativeStackNavigationProp<AuthStackParamList, 'OtpVerify'>;
const BLACK    = '#111111';

const OtpVerifyScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const { t } = useLang();
  const s = useThemedStyles(baseStyles);
  useAudioScreen(t('otpInstructions'));

  return (
    <SafeAreaView style={s.safe}>
      <LanguageAudioHeader />
      <ScrollView style={s.scrollView} contentContainerStyle={s.container}>
        <Pressable style={s.backBtn} onPress={() => navigation.goBack()}>
          <Text style={s.backText}>← {t('back')}</Text>
        </Pressable>
        <View style={s.unavailableContent}>
          <Text style={s.title}>{t('verifyOtp')}</Text>
          <Text style={s.subtitle}>{t('otpUnavailable')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  /* Light gray outer canvas */
  safe:      { flex: 1, backgroundColor: '#F2F2F2' },
  scrollView: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20 },
  unavailableContent: { flex: 1, justifyContent: 'center', paddingBottom: 64 },

  /* Back link */
  backBtn: { marginBottom: 28 },
  backText: { fontSize: 13, color: BLACK, fontWeight: '600' },

  /* Heading */
  title:    { fontSize: 24, fontWeight: '800', color: BLACK, marginBottom: 6 },
  subtitle: { fontSize: 12, color: '#777777', marginBottom: 32 },

  /* OTP field label */
  label: { fontSize: 11, fontWeight: '600', color: BLACK, marginBottom: 6, letterSpacing: 0.3 },

  /* Large spaced OTP input */
  input: {
    width: '100%',
    height: 52,
    borderWidth: 1.5,
    borderColor: BLACK,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 22,
    letterSpacing: 10,
    color: BLACK,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },

  /* Error message */
  error: { fontSize: 11, color: '#DC2626', marginBottom: 10 },

  /* Solid black verify button */
  verifyBtn: {
    width: '100%',
    height: 50,
    backgroundColor: BLACK,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  verifyBtnDisabled: { backgroundColor: '#CCCCCC' },
  verifyBtnText:     { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  /* Resend hint */
  hint:   { fontSize: 11, color: '#777777', textAlign: 'center', marginTop: 20 },
  resend: { color: BLACK, fontWeight: '700', textDecorationLine: 'underline' },
});

export default OtpVerifyScreen;
