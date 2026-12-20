import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Path } from 'react-native-svg';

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
const OTP_LENGTH = 6;

const ShieldCheckIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2.5L4.5 5.8v5.7c0 4.6 3.2 8.9 7.5 10 4.3-1.1 7.5-5.4 7.5-10V5.8L12 2.5Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Path
      d="M8.8 12.2l2.1 2.1 4.4-4.6"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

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

  const inputRef = useRef<TextInputInstance>(null);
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
        showsVerticalScrollIndicator={false}
      >
        <View style={s.topContent}>
          <Text style={s.title}>{t('verifyOtp')}</Text>
          <Text style={s.subtitle}>{`Enter the 6-digit code sent to +91 ${mobile}`}</Text>

          {/* Security Badge */}
          <View style={s.badgeWrapper}>
            <View style={s.shieldCircle}>
              <ShieldCheckIcon color={BLACK} />
            </View>
            <Text style={s.badgeText}>BANK-GRADE OTP ENCRYPTION</Text>
          </View>

          {/* 6-Digit OTP Boxes */}
          <Pressable
            style={s.otpBoxesRow}
            onPress={() => inputRef.current?.focus()}
            accessibilityRole="button"
            accessibilityLabel={t('enterOtpPlaceholder')}
          >
            {Array.from({ length: OTP_LENGTH }).map((_, index) => {
              const digit = otp[index] ?? '';
              const isActive = otp.length === index;
              return (
                <View
                  key={index}
                  style={[
                    s.otpBox,
                    (Boolean(digit) || isActive) && s.otpBoxActive,
                  ]}
                >
                  <Text style={digit ? s.otpDigit : s.otpPlaceholder}>
                    {digit || '-'}
                  </Text>
                </View>
              );
            })}
          </Pressable>

          {/* Hidden Input for Typing, Paste & Autofill */}
          <TextInput
            ref={inputRef}
            style={s.hiddenInput}
            value={otp}
            onChangeText={(value) => {
              setOtp(value.replace(/\D/g, '').slice(0, OTP_LENGTH));
              setError('');
            }}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            autoFocus
            caretHidden
          />

          {statusMessage ? <Text style={s.status}>{statusMessage}</Text> : null}
          {error ? <Text style={s.error}>{error}</Text> : null}

          {/* Change Mobile & Resend Row */}
          <View style={s.actionsRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Change mobile number"
            >
              <Text style={s.changeNumberText}>Change mobile number</Text>
            </Pressable>

            {countdown > 0 ? (
              <Text style={s.countdownText}>
                {t('resendOtpCountdown').replace('{seconds}', String(countdown))}
              </Text>
            ) : (
              <Pressable
                onPress={() => void handleResend()}
                disabled={resending}
                accessibilityRole="button"
                accessibilityLabel={t('resendOtp')}
              >
                <Text style={s.resendText}>
                  {resending ? 'Sending...' : t('resendOtp')}
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Bottom Button & Footer */}
        <View style={s.bottomSection}>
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
              <Text style={s.verifyBtnText}>Continue  →</Text>
            )}
          </Pressable>

          <View style={s.footer}>
            <Text style={s.footerText}>Made in Vijayawada</Text>
            <Text style={s.footerText}>All Rights Reserved with EvoRES Technology</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F2F2F2',
  },
  scrollView: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
  },
  topContent: {
    flex: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: BLACK,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 34,
  },
  badgeWrapper: {
    alignItems: 'center',
    marginBottom: 34,
  },
  shieldCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#555555',
    letterSpacing: 0.8,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 18,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderWidth: 1.5,
    borderColor: '#999999',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxActive: {
    borderColor: BLACK,
  },
  otpDigit: {
    fontSize: 20,
    fontWeight: '800',
    color: BLACK,
  },
  otpPlaceholder: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999999',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  status: {
    fontSize: 12,
    color: '#166534',
    marginBottom: 10,
    textAlign: 'center',
  },
  error: {
    fontSize: 12,
    color: '#DC2626',
    marginBottom: 10,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  changeNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: BLACK,
    textDecorationLine: 'underline',
  },
  countdownText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: BLACK,
    textDecorationLine: 'underline',
  },
  bottomSection: {
    marginTop: 32,
  },
  verifyBtn: {
    width: '100%',
    height: 52,
    backgroundColor: BLACK,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnDisabled: {
    backgroundColor: '#AAAAAA',
  },
  verifyBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footer: {
    alignItems: 'center',
    marginTop: 22,
    gap: 2,
  },
  footerText: {
    fontSize: 12,
    color: '#666666',
  },
});

export default OtpVerifyScreen;
