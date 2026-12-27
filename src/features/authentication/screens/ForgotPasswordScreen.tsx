import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import LanguageAudioHeader from '../../../components/common/LanguageAudioHeader';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ForgotPassword'>;
type RecoveryChannel = 'mobile' | 'email';

const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const s = useThemedStyles(baseStyles);
  const keyboardHeight = useKeyboardHeight();
  useAudioScreen(t('forgotInstructions'));

  const [channel, setChannel] = useState<RecoveryChannel>('mobile');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const handleContinue = async () => {
    if (sending) return;
    setError('');

    const normalizedContact =
      channel === 'mobile' ? mobile.replace(/\D/g, '').slice(0, 10) : email.trim().toLowerCase();

    if (channel === 'mobile') {
      if (!/^[6-9]\d{9}$/.test(normalizedContact)) {
        setError(t('validationMobile'));
        return;
      }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact)) {
      setError(t('validationEmail'));
      return;
    }

    setSending(true);
    try {
      const res = await apiRequest<{
        sent: boolean;
        message: string;
        resendAfterSeconds?: number;
      }>('/api/auth/password-reset/send', {
        method: 'POST',
        body: {
          channel,
          contact: normalizedContact,
        },
      });

      navigation.navigate('ForgotPasswordOtp', {
        channel,
        contact: normalizedContact,
        resendAfterSeconds: res.resendAfterSeconds ?? 60,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <LanguageAudioHeader showAudioButton={false} />
      <KeyboardAvoidingView
        style={[s.flex, keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={s.flex}
          contentContainerStyle={s.container}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Pressable
            style={s.backBtn}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={t('back')}
          >
            <Text style={s.backText}>← {t('back')}</Text>
          </Pressable>

          <Text style={s.title}>{t('forgotPasswordHeading')}</Text>
          <Text style={s.subtitle}>
            {t('forgotPasswordSubtitle')}
          </Text>

          <View style={s.optionList}>
            <Pressable
              style={[s.optionCard, channel === 'mobile' && s.optionCardActive]}
              onPress={() => {
                setChannel('mobile');
                setError('');
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: channel === 'mobile' }}
            >
              <View style={s.radioOuter}>
                {channel === 'mobile' ? <View style={s.radioInner} /> : null}
              </View>
              <View style={s.optionTextWrap}>
                <Text style={s.optionTitle}>{t('registeredMobileLabel')}</Text>
                <Text style={s.optionHint}>{t('registeredMobileHint')}</Text>
              </View>
            </Pressable>

            <Pressable
              style={[s.optionCard, channel === 'email' && s.optionCardActive]}
              onPress={() => {
                setChannel('email');
                setError('');
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: channel === 'email' }}
            >
              <View style={s.radioOuter}>
                {channel === 'email' ? <View style={s.radioInner} /> : null}
              </View>
              <View style={s.optionTextWrap}>
                <Text style={s.optionTitle}>{t('registeredEmailLabel')}</Text>
                <Text style={s.optionHint}>{t('registeredEmailHint')}</Text>
              </View>
            </Pressable>
          </View>

          {channel === 'mobile' ? (
            <View style={s.fieldGroup}>
              <Text style={s.label}>{t('registeredMobileLabel').toUpperCase()}</Text>
              <View style={s.mobileRow}>
                <View style={s.countryBox}>
                  <Text style={s.countryText}>+91</Text>
                </View>
                <TextInput
                  style={s.mobileInput}
                  value={mobile}
                  onChangeText={(value) => {
                    setMobile(value.replace(/\D/g, '').slice(0, 10));
                    setError('');
                  }}
                  placeholder={t('mobilePlaceholder')}
                  placeholderTextColor={palette.placeholder}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoCorrect={false}
                  accessibilityLabel="Registered Mobile Number"
                />
              </View>
            </View>
          ) : (
            <View style={s.fieldGroup}>
              <Text style={s.label}>{t('registeredEmailLabel').toUpperCase()}</Text>
              <TextInput
                style={s.emailInput}
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  setError('');
                }}
                placeholder="name@example.com"
                placeholderTextColor={palette.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Registered Email Address"
              />
            </View>
          )}

          {error ? <Text style={s.error}>{error}</Text> : null}

          <Pressable
            style={({ pressed }) => [
              s.continueBtn,
              sending && s.continueBtnDisabled,
              pressed && s.pressed,
            ]}
            onPress={() => void handleContinue()}
            disabled={sending}
            accessibilityRole="button"
            accessibilityLabel={t('continue')}
            accessibilityState={{ disabled: sending }}
          >
            {sending ? (
              <ActivityIndicator color={palette.inverseText} />
            ) : (
              <Text style={s.continueBtnText}>{t('continue').toUpperCase()}</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  backBtn: { marginBottom: 24 },
  backText: { fontSize: 13, color: '#000000', fontWeight: '600' },
  title: { fontSize: 24, fontWeight: '800', color: '#000000', marginBottom: 8 },
  subtitle: { fontSize: 13, color: '#555555', lineHeight: 20, marginBottom: 24 },
  optionList: { gap: 12, marginBottom: 24 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    padding: 14,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  optionCardActive: {
    borderColor: '#000000',
    backgroundColor: '#F7F7F7',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#000000',
  },
  optionTextWrap: { flex: 1 },
  optionTitle: { fontSize: 14, fontWeight: '700', color: '#000000', marginBottom: 2 },
  optionHint: { fontSize: 11, color: '#666666' },
  fieldGroup: { marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', color: '#000000', marginBottom: 6, letterSpacing: 0.4 },
  mobileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#000000',
    borderRadius: 8,
    overflow: 'hidden',
    height: 48,
  },
  countryBox: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
    borderRightWidth: 1.5,
    borderRightColor: '#000000',
    backgroundColor: '#F5F5F5',
  },
  countryText: { fontSize: 14, fontWeight: '700', color: '#000000' },
  mobileInput: {
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#000000',
    height: '100%',
  },
  emailInput: {
    borderWidth: 1.5,
    borderColor: '#000000',
    borderRadius: 8,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    color: '#000000',
    backgroundColor: '#FFFFFF',
  },
  error: { fontSize: 12, color: '#DC2626', marginBottom: 12 },
  continueBtn: {
    height: 50,
    backgroundColor: '#000000',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  continueBtnDisabled: { backgroundColor: '#888888' },
  continueBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },
  pressed: { opacity: 0.85 },
});

export default ForgotPasswordScreen;
