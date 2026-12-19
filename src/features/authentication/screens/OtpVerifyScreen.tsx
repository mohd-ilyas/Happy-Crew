import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import LanguageAudioHeader from '../../../components/common/LanguageAudioHeader';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { hydrateDriverFromSession } from '../components/hydrateDriverProfile';
import { supabase } from './supabase';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'OtpVerify'>;
type Route = RouteProp<AuthStackParamList, 'OtpVerify'>;

const BLACK = '#111111';

const OtpVerifyScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { t } = useLang();
  const s = useThemedStyles(baseStyles);
  const {
    setForm,
    setCrewId,
    setGender,
    setIdentity,
    setBank,
    setServiceOption,
    setServiceTier,
    setVehicleCategory,
    setOwnershipType,
    setOwnerConsent,
    setVehicleValues,
  } = useSignUp();

  const { mobile, resendAfterSeconds = 60 } = route.params;

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(resendAfterSeconds);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useAudioScreen(t('otpInstructions'));

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => {
      setCountdown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleVerify = async () => {
    if (verifying) return;
    if (!/^\d{6}$/.test(otp)) {
      setError(t('validationOtpLength'));
      return;
    }

    setVerifying(true);
    setError('');
    setStatusMessage('');
    try {
      const res = await apiRequest<{
        verified: boolean;
        tokenHash: string;
        verificationType: 'magiclink';
      }>('/api/auth/login-otp/verify', {
        method: 'POST',
        body: { mobile, otp },
      });

      if (!res.verified || !res.tokenHash) {
        throw new Error('OTP verification failed. Please try again.');
      }

      const { data, error: authError } = await supabase.auth.verifyOtp({
        token_hash: res.tokenHash,
        type: res.verificationType,
      });

      if (authError || !data.session?.access_token) {
        throw new Error(authError?.message ?? 'Could not establish login session.');
      }

      const targetRoute = await hydrateDriverFromSession(data.session.access_token, {
        setForm,
        setCrewId,
        setGender,
        setIdentity,
        setBank,
        setServiceOption,
        setServiceTier,
        setVehicleCategory,
        setOwnershipType,
        setOwnerConsent,
        setVehicleValues,
      });

      navigation.reset({
        index: 0,
        routes: [{ name: targetRoute }],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired OTP.';
      setError(msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || resending || verifying) return;

    setResending(true);
    setError('');
    setStatusMessage('');
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/login-otp/resend', {
        method: 'POST',
        body: { mobile },
      });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('SMS provider did not accept the OTP resend request.');
      }

      setOtp('');
      setCountdown(res.resendAfterSeconds ?? 60);
      setStatusMessage(t('otpSentNotice'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to resend OTP. Please try again.';
      setError(msg);
    } finally {
      setResending(false);
    }
  };

  const canVerify = /^\d{6}$/.test(otp) && !verifying;

  return (
    <SafeAreaView style={s.safe}>
      <LanguageAudioHeader />
      <ScrollView
        style={s.scrollView}
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable style={s.backBtn} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Text style={s.backText}>← {t('back')}</Text>
        </Pressable>

        <Text style={s.title}>{t('verifyOtp')}</Text>
        <Text style={s.subtitle}>{`Enter the 6-digit OTP sent to +91 ${mobile}`}</Text>

        <Text style={s.label}>{t('enterOtpPlaceholder').toUpperCase()}</Text>
        <TextInput
          style={s.input}
          value={otp}
          onChangeText={(value) => {
            setOtp(value.replace(/\D/g, '').slice(0, 6));
            setError('');
          }}
          placeholder="••••••"
          placeholderTextColor="#999999"
          keyboardType="number-pad"
          maxLength={6}
          textContentType="oneTimeCode"
          autoFocus
          accessibilityLabel={t('enterOtpPlaceholder')}
        />

        {statusMessage ? <Text style={s.status}>{statusMessage}</Text> : null}
        {error ? <Text style={s.error}>{error}</Text> : null}

        <Pressable
          style={[s.verifyBtn, !canVerify && s.verifyBtnDisabled]}
          onPress={() => void handleVerify()}
          disabled={!canVerify}
          accessibilityRole="button"
          accessibilityLabel={t('verifyOtp')}
          accessibilityState={{ disabled: !canVerify }}
        >
          {verifying ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={s.verifyBtnText}>{t('verifyOtp').toUpperCase()}</Text>
          )}
        </Pressable>

        <View style={s.hint}>
          {countdown > 0 ? (
            <Text style={s.hintText}>
              {t('resendOtpCountdown').replace('{seconds}', String(countdown))}
            </Text>
          ) : (
            <Pressable
              onPress={() => void handleResend()}
              disabled={resending}
              accessibilityRole="button"
              accessibilityLabel={t('resendOtp')}
            >
              <Text style={s.resend}>
                {resending ? 'Sending...' : t('resendOtp')}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F2F2' },
  scrollView: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
  backBtn: { marginBottom: 28 },
  backText: { fontSize: 13, color: BLACK, fontWeight: '600' },
  title: { fontSize: 24, fontWeight: '800', color: BLACK, marginBottom: 6 },
  subtitle: { fontSize: 12, color: '#777777', marginBottom: 32 },
  label: { fontSize: 11, fontWeight: '600', color: BLACK, marginBottom: 6, letterSpacing: 0.3 },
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
  status: { fontSize: 11, color: '#166534', marginBottom: 10 },
  error: { fontSize: 11, color: '#DC2626', marginBottom: 10 },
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
  verifyBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  hint: { alignItems: 'center', marginTop: 20 },
  hintText: { fontSize: 11, color: '#777777' },
  resend: { fontSize: 12, color: BLACK, fontWeight: '700', textDecorationLine: 'underline' },
});

export default OtpVerifyScreen;
