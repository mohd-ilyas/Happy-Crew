import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { PasswordVisibilityButton } from '../../../components/icons/HeaderIcons';
import { FemaleIcon, MaleIcon } from '../../../components/icons/GenderIcons';
import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import {
  useAudio,
  useStepCompletionAudio,
  useTeluguLandingAudio,
} from '../../../context/AudioContext';
import { signUpSchema } from '../validation/signUpSchema';
import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, showAlert } from '../../../services/api';
import { unregisterDevicePushToken } from '../../../services/deviceNotifications';
import { SignUpShell } from '../components/SignUpShell';
import { extractReferralCodeFromUrl } from '../components/shareReferral';
import { supabase } from './supabase';
import {
  calculateAge,
  calculatePasswordStrength,
  ErrorField,
  formatDateInput,
  FormErrors,
  FormField,
  FormValues,
  Gender,
  KNOWN_LANGUAGE_LABEL_KEYS,
  KNOWN_LANGUAGE_OPTIONS,
  OtpTarget,
  signUpStyles,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'SignUp'>;

const SignUpScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { lang, t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const { focusField, playRecording } = useAudio();
  const {
    form,
    setForm,
    setCrewId,
    errors,
    setErrors,
    gender,
    setGender,
    termsAccepted,
    openDatePicker,
  } = useSignUp();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showKnownLanguagesModal, setShowKnownLanguagesModal] = useState(false);
  const [knownLanguageSearch, setKnownLanguageSearch] = useState('');
  const [submitMessage, setSubmitMessage] = useState<TranslationKey | ''>('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [registeredInThisFlow, setRegisteredInThisFlow] = useState(false);
  const [showAccountCreatedModal, setShowAccountCreatedModal] = useState(false);
  const [usernameAvailability, setUsernameAvailability] = useState<boolean | null>(null);
  const [referralAvailability, setReferralAvailability] = useState<
    'idle' | 'checking' | 'available' | 'unavailable' | 'error'
  >('idle');
  const [otpTarget, setOtpTarget] = useState<OtpTarget | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<TranslationKey | ''>('');
  const [otpErrorText, setOtpErrorText] = useState('');
  const [otpStatusText, setOtpStatusText] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [mobileVerified, setMobileVerified] = useState(false);
  const [mobileVerificationToken, setMobileVerificationToken] = useState<string | null>(null);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailOtpError, setEmailOtpError] = useState<TranslationKey | ''>('');
  const [emailOtpErrorText, setEmailOtpErrorText] = useState('');
  const [emailOtpStatusText, setEmailOtpStatusText] = useState('');
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const [emailOtpVerifying, setEmailOtpVerifying] = useState(false);
  const [emailOtpCountdown, setEmailOtpCountdown] = useState(0);
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);

  const age = calculateAge(form.dob);
  const passwordStrength = calculatePasswordStrength(form.password);
  const selectedKnownLanguages = form.languages
    ? form.languages.split(',').map((language) => language.trim()).filter(Boolean)
    : [];
  const getKnownLanguageLabel = (language: string) =>
    KNOWN_LANGUAGE_LABEL_KEYS[language] ? t(KNOWN_LANGUAGE_LABEL_KEYS[language]) : language;
  const filteredKnownLanguages = KNOWN_LANGUAGE_OPTIONS.filter((language) => {
    const query = knownLanguageSearch.trim().toLowerCase();
    if (!query) return true;
    return (
      language.toLowerCase().includes(query) ||
      getKnownLanguageLabel(language).toLowerCase().includes(query)
    );
  });
  const mobileHasTenDigits = /^\d{10}$/.test(form.mobile);
  const hasEmailInput = Boolean(form.gmail.trim());
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.gmail.trim());
  const canContinueFromPersonalDetails =
    signUpSchema.safeParse({
      fullName: form.fullName,
      mobile: form.mobile,
      username: form.username,
      password: form.password,
      confirmPassword: form.confirmPassword,
    }).success &&
    Boolean(age) &&
    Boolean(gender) &&
    selectedKnownLanguages.length > 0 &&
    (!hasEmailInput || emailIsValid) &&
    (registeredInThisFlow ||
      (mobileVerified &&
        Boolean(mobileVerificationToken) &&
        (!hasEmailInput || (emailVerified && Boolean(emailVerificationToken)))));

  const strengthTranslationKey: TranslationKey = (
    [
      'passwordStrengthEnter',
      'passwordStrengthVeryWeak',
      'passwordStrengthWeak',
      'passwordStrengthStrong',
      'passwordStrengthVeryStrong',
    ] as const
  )[passwordStrength];

  useTeluguLandingAudio('step1.landing');
  useStepCompletionAudio(canContinueFromPersonalDetails, 'step1.completed');

  useEffect(() => {
    if (form.referralCode.trim()) return;
    let active = true;
    const applyUrl = (url?: string | null) => {
      const refCode = extractReferralCodeFromUrl(url);
      if (refCode && active) {
        setForm((current) =>
          current.referralCode.trim() ? current : { ...current, referralCode: refCode },
        );
      }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      applyUrl(window.location.href);
    } else {
      void Linking.getInitialURL().then(applyUrl).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [form.referralCode, setForm]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.textContent = `
      #signup-password-input::-ms-reveal,
      #signup-confirm-password-input::-ms-reveal {
        display: none;
      }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  useEffect(() => {
    if (!otpTarget || otpCountdown <= 0) return;
    const timer = setTimeout(() => {
      setOtpCountdown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpTarget, otpCountdown]);

  useEffect(() => {
    if (!emailOtpSent || emailOtpCountdown <= 0) return;
    const timer = setTimeout(() => {
      setEmailOtpCountdown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [emailOtpSent, emailOtpCountdown]);

  useEffect(() => {
    const trimmed = form.username.trim();
    if (trimmed.length < 4) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ available: boolean }>(
          `/api/auth/username-available?username=${encodeURIComponent(trimmed)}`,
        );
        if (!cancelled) {
          setUsernameAvailability(res.available);
        }
      } catch {
        if (!cancelled) {
          setUsernameAvailability(null);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.username]);

  useEffect(() => {
    const trimmed = form.referralCode.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!cancelled) setReferralAvailability('checking');
      try {
        const res = await apiRequest<{ available: boolean }>(
          `/api/auth/referral-available?code=${encodeURIComponent(trimmed)}`,
        );
        if (!cancelled) {
          setReferralAvailability(res.available ? 'available' : 'unavailable');
        }
      } catch {
        if (!cancelled) {
          setReferralAvailability('error');
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.referralCode]);

  const updateField = (field: keyof FormValues, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
    if (field === 'username') setUsernameAvailability(null);
    if (field === 'referralCode') setReferralAvailability('idle');
    setSubmitMessage('');
  };

  const handleMobileChange = (value: string) => {
    updateField('mobile', value.replace(/\D/g, '').slice(0, 10));
    setOtpTarget(null);
    setOtpCode('');
    setOtpError('');
    setOtpErrorText('');
    setOtpStatusText('');
    setOtpCountdown(0);
    setMobileVerified(false);
    setMobileVerificationToken(null);
  };

  const handleEmailChange = (value: string) => {
    updateField('gmail', value);
    setEmailOtpSent(false);
    setEmailOtpCode('');
    setEmailOtpError('');
    setEmailOtpErrorText('');
    setEmailOtpStatusText('');
    setEmailOtpCountdown(0);
    setEmailVerified(false);
    setEmailVerificationToken(null);
  };

  const handleGetOtp = async () => {
    if (otpSending || mobileVerified) return;
    if (lang === 'te') {
      playRecording('step1.getOtp');
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      setErrors((currentErrors) => ({ ...currentErrors, mobile: 'validationMobile' }));
      return;
    }

    setOtpSending(true);
    setOtpError('');
    setOtpErrorText('');
    setOtpStatusText('');
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/otp/send', {
        method: 'POST',
        body: { mobile: form.mobile },
      });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('SMS provider did not accept the OTP request.');
      }

      setOtpTarget('mobile');
      setOtpCode('');
      setOtpStatusText(t('otpSentNotice'));
      setOtpCountdown(res.resendAfterSeconds ?? 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send OTP. Please try again.';
      setOtpErrorText(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const handleGetEmailOtp = async () => {
    if (emailOtpSending || emailVerified) return;
    const trimmedEmail = form.gmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrors((currentErrors) => ({ ...currentErrors, gmail: 'validationEmail' }));
      return;
    }

    setEmailOtpSending(true);
    setEmailOtpError('');
    setEmailOtpErrorText('');
    setEmailOtpStatusText('');
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/email-otp/send', {
        method: 'POST',
        body: {
          email: trimmedEmail,
          name: form.fullName.trim() || 'Driver',
        },
      });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('Email provider did not accept the OTP request.');
      }

      setEmailOtpSent(true);
      setEmailOtpCode('');
      setEmailOtpStatusText(t('emailOtpSentNotice'));
      setEmailOtpCountdown(res.resendAfterSeconds ?? 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send email OTP. Please try again.';
      setEmailOtpErrorText(msg);
    } finally {
      setEmailOtpSending(false);
    }
  };

  const handleResendEmailOtp = async () => {
    if (!emailOtpSent || emailOtpCountdown > 0 || emailOtpSending || emailVerified) return;
    const trimmedEmail = form.gmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) return;

    setEmailOtpSending(true);
    setEmailOtpError('');
    setEmailOtpErrorText('');
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/email-otp/resend', {
        method: 'POST',
        body: {
          email: trimmedEmail,
          name: form.fullName.trim() || 'Driver',
        },
      });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('Email provider did not accept the OTP resend request.');
      }

      setEmailOtpCode('');
      setEmailOtpStatusText(t('emailOtpSentNotice'));
      setEmailOtpCountdown(res.resendAfterSeconds ?? 60);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to resend email OTP. Please try again.';
      setEmailOtpErrorText(msg);
    } finally {
      setEmailOtpSending(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (!/^\d{6}$/.test(emailOtpCode)) {
      setEmailOtpError('validationOtpLength');
      return;
    }
    if (emailOtpVerifying || emailVerified) return;

    setEmailOtpVerifying(true);
    setEmailOtpError('');
    setEmailOtpErrorText('');
    try {
      const res = await apiRequest<{ verified: boolean; verificationToken: string }>(
        '/api/auth/email-otp/verify',
        {
          method: 'POST',
          body: { email: form.gmail.trim(), otp: emailOtpCode },
        },
      );

      if (!res.verified || !res.verificationToken) {
        throw new Error('Email OTP verification failed. Please try again.');
      }

      setEmailVerificationToken(res.verificationToken);
      setEmailVerified(true);
      setEmailOtpSent(false);
      setEmailOtpCode('');
      setEmailOtpError('');
      setEmailOtpErrorText('');
      setEmailOtpStatusText(t('emailVerified'));
      setEmailOtpCountdown(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired email OTP.';
      setEmailOtpErrorText(msg);
    } finally {
      setEmailOtpVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpTarget || otpCountdown > 0 || otpSending) return;

    if (otpTarget === 'email') {
      setOtpCode('');
      setOtpError('');
      setOtpCountdown(50);
      return;
    }

    setOtpSending(true);
    setOtpError('');
    setOtpErrorText('');
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/otp/resend', {
        method: 'POST',
        body: { mobile: form.mobile },
      });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('SMS provider did not accept the OTP resend request.');
      }

      setOtpCode('');
      setOtpStatusText(t('otpSentNotice'));
      setOtpCountdown(res.resendAfterSeconds ?? 60);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to resend OTP. Please try again.';
      setOtpErrorText(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otpCode)) {
      setOtpError('validationOtpLength');
      return;
    }

    if (otpTarget === 'email') {
      setOtpError('otpUnavailable');
      return;
    }

    if (otpVerifying || mobileVerified) return;

    setOtpVerifying(true);
    setOtpError('');
    setOtpErrorText('');
    try {
      const res = await apiRequest<{ verified: boolean; verificationToken: string }>(
        '/api/auth/otp/verify',
        {
          method: 'POST',
          body: { mobile: form.mobile, otp: otpCode },
        },
      );

      if (!res.verified || !res.verificationToken) {
        throw new Error('OTP verification failed. Please try again.');
      }

      setMobileVerificationToken(res.verificationToken);
      setMobileVerified(true);
      setOtpTarget(null);
      setOtpCode('');
      setOtpError('');
      setOtpErrorText('');
      setOtpStatusText(t('phoneVerified'));
      setOtpCountdown(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid or expired OTP.';
      setOtpErrorText(msg);
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleGenderChange = (value: Exclude<Gender, null>) => {
    if (lang === 'te') {
      playRecording('step1.gender');
    }
    setGender(value);
    setErrors((currentErrors) => ({ ...currentErrors, gender: undefined }));
    setSubmitMessage('');
  };

  const handleOpenKnownLanguages = () => {
    if (lang === 'te') {
      playRecording('step1.languages');
    }
    setShowKnownLanguagesModal(true);
  };

  const toggleKnownLanguage = (language: string) => {
    const selected = form.languages
      ? form.languages.split(',').map((item) => item.trim()).filter(Boolean)
      : [];
    const nextSelection = selected.includes(language)
      ? selected.filter((item) => item !== language)
      : [...selected, language];
    updateField('languages', nextSelection.join(', '));
  };

  const renderOtpCodeInput = (
    accessibilityLabel: string,
    code: string = otpCode,
    onChangeCode: (value: string) => void = (value) => {
      setOtpCode(value);
      setOtpError('');
      setOtpErrorText('');
    },
    disabled: boolean = otpTarget === 'mobile' && mobileVerified,
  ) => (
    <View style={styles.otpInputContainer}>
      <View style={styles.otpSlots} pointerEvents="none">
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} style={styles.otpSlot}>
            <Text style={styles.otpSlotText}>{code[index] || '-'}</Text>
          </View>
        ))}
      </View>
      <TextInput
        style={styles.otpHiddenInput}
        value={code}
        onChangeText={(value) => {
          onChangeCode(value.replace(/\D/g, '').slice(0, 6));
        }}
        editable={!disabled}
        keyboardType="number-pad"
        maxLength={6}
        textContentType="oneTimeCode"
        caretHidden
        selectionColor="transparent"
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );

  const renderOtpResend = () => (
    <View style={styles.otpTimerRow}>
      {otpCountdown > 0 ? (
        <Text style={styles.otpTimerText}>
          {t('resendOtpCountdown').replace('{seconds}', String(otpCountdown))}
        </Text>
      ) : (
        <Pressable
          onPress={handleResendOtp}
          accessibilityRole="button"
          accessibilityLabel={t('resendOtp')}
        >
          <Text style={styles.otpResendText}>{t('resendOtp')}</Text>
        </Pressable>
      )}
    </View>
  );

  const handleSubmit = async () => {
    if (saving) return;
    if (lang === 'te') {
      playRecording('step1.saveAndContinue');
    }
    setSubmitError('');

    const result = signUpSchema.safeParse({
      fullName: form.fullName,
      mobile: form.mobile,
      username: form.username,
      password: form.password,
      confirmPassword: form.confirmPassword,
    });
    const nextErrors: FormErrors = {};

    if (!result.success) {
      result.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (typeof field === 'string' && !nextErrors[field as ErrorField]) {
          const validationMessages: Partial<Record<string, TranslationKey>> = {
            fullName: 'validationNameMin',
            mobile: 'validationMobile',
            username: 'validationUsernameMin',
            password: 'validationPasswordMin',
            confirmPassword:
              issue.code === 'custom'
                ? 'validationPasswordMismatch'
                : 'validationConfirmPassword',
          };
          const messageKey = validationMessages[field];
          if (messageKey) nextErrors[field as ErrorField] = messageKey;
        }
      });
    }

    if (!age) nextErrors.dob = 'validationDob';
    if (!gender) nextErrors.gender = 'validationGender';
    if (!form.languages.trim()) nextErrors.languages = 'validationLanguagesRequired';
    if (form.gmail.trim() && !emailIsValid) nextErrors.gmail = 'validationEmail';

    setErrors(nextErrors);
    const isComplete = Object.keys(nextErrors).length === 0;
    if (!isComplete || !gender) {
      setSubmitMessage('');
      const missingLabels: Record<string, string> = {
        fullName: t('fullName'),
        mobile: t('mobileNumber'),
        username: t('username'),
        password: t('password'),
        confirmPassword: t('confirmPassword'),
        dob: t('dateOfBirth'),
        gender: t('yourGender'),
        languages: t('languagesKnown'),
        gmail: t('gmailOptional'),
      };
      const missed = Object.keys(nextErrors).map((k) => missingLabels[k] ?? k);
      showAlert(t('missingDetailsTitle'), `${t('pleaseCheckPrefix')}\n• ${missed.join('\n• ')}`);
      return;
    }

    if (!registeredInThisFlow && (!mobileVerified || !mobileVerificationToken)) {
      showAlert(t('missingDetailsTitle'), t('mobileVerificationRequired'));
      return;
    }

    if (!registeredInThisFlow && hasEmailInput && (!emailVerified || !emailVerificationToken)) {
      showAlert(t('missingDetailsTitle'), t('emailVerificationRequired'));
      return;
    }

    setSaving(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (registeredInThisFlow && token) {
        await apiRequest('/api/drivers/me', {
          method: 'PATCH',
          token,
          body: {
            fullName: form.fullName,
            email: form.gmail.trim() || null,
            dob: form.dob,
            gender,
            languages: selectedKnownLanguages,
          },
        });
      } else {
        if (token) {
          await unregisterDevicePushToken(token);
          await supabase.auth.signOut();
        }

        const reg = await apiRequest<{
          driver: { id: string; crewId?: string | null; email: string | null; authEmail?: string };
        }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: {
              fullName: form.fullName,
              mobile: form.mobile,
              mobileVerificationToken,
              email: form.gmail.trim() || undefined,
              emailVerificationToken: form.gmail.trim() ? emailVerificationToken ?? undefined : undefined,
              username: form.username,
              password: form.password,
              dob: form.dob,
              gender,
              languages: selectedKnownLanguages,
              referralCode: form.referralCode.trim() || undefined,
            },
          },
        );
        if (reg.driver.crewId) {
          setCrewId(reg.driver.crewId);
        }

        const signInEmail = reg.driver.authEmail ?? reg.driver.email;
        if (!signInEmail) {
          throw new Error('Authentication email missing from registration response');
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: signInEmail,
          password: form.password,
        });
        if (signInError) {
          throw new Error(signInError.message);
        }

        setRegisteredInThisFlow(true);
        setSubmitMessage('detailsReady');
        setShowAccountCreatedModal(true);
        return;
      }

      setSubmitMessage('detailsReady');
      navigation.navigate('KycDetails');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save personal details';
      setSubmitError(msg);
      showAlert('Registration Error', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SignUpShell step={1}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('personalDetails')}</Text>

        <FormField
          label={`${t('fullName')} *`}
          value={form.fullName}
          onChangeText={(value) => updateField('fullName', value.replace(/[0-9]/g, ''))}
          placeholder={t('enterFullName')}
          onFocus={() => focusField(t('fullName'), false, 'step1.fullName')}
          autoCapitalize="words"
          error={errors.fullName ? t(errors.fullName) : undefined}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{`${t('mobileNumber').toUpperCase()} *`}</Text>
          <View style={[styles.mobileRow, errors.mobile && styles.fieldBoxError]}>
            <View style={styles.countryBox}>
              <Text style={styles.countryText}>+91</Text>
            </View>
            <TextInput
              style={styles.mobileInput}
              value={form.mobile}
              onChangeText={handleMobileChange}
              placeholder={t('tenDigitNumber')}
              placeholderTextColor={palette.placeholder}
              keyboardType="phone-pad"
              maxLength={10}
              autoCorrect={false}
              accessibilityLabel={t('mobileAccessibility')}
              onFocus={() => focusField(t('mobileNumber'), false, 'step1.mobileNumber')}
            />
            <Pressable
              style={[
                styles.otpButton,
                mobileVerified
                  ? styles.otpButtonVerified
                  : (!mobileHasTenDigits || otpSending) && styles.otpButtonDisabled,
              ]}
              onPress={() => void handleGetOtp()}
              disabled={!mobileHasTenDigits || otpSending || mobileVerified}
              accessibilityRole="button"
              accessibilityLabel={
                mobileVerified ? t('phoneVerified') : t('getMobileOtpAccessibility')
              }
              accessibilityState={{ disabled: !mobileHasTenDigits || otpSending || mobileVerified }}
            >
              {otpSending ? (
                <ActivityIndicator color={palette.inverseText} size="small" />
              ) : (
                <Text
                  numberOfLines={1}
                  style={[styles.otpButtonText, mobileVerified && { color: '#FFFFFF' }]}
                >
                  {mobileVerified ? t('verifiedBadge') : t('getOtp').toUpperCase()}
                </Text>
              )}
            </Pressable>
          </View>
          {errors.mobile ? <Text style={styles.errorText}>{t(errors.mobile)}</Text> : null}
          {otpTarget !== 'mobile' && otpErrorText ? (
            <Text style={styles.errorText}>{otpErrorText}</Text>
          ) : null}
          {otpTarget === 'mobile' && !mobileVerified ? (
            <View style={styles.otpPanel}>
              <Text style={styles.otpPanelTitle}>{t('enterOtp')}</Text>
              {renderOtpCodeInput(t('enterOtp'))}
              {otpStatusText && !mobileVerified ? (
                <Text style={styles.otpNotice}>{otpStatusText}</Text>
              ) : null}
              {!mobileVerified ? renderOtpResend() : null}
              {otpError ? <Text style={styles.errorText}>{t(otpError)}</Text> : null}
              {otpErrorText ? <Text style={styles.errorText}>{otpErrorText}</Text> : null}
              <Pressable
                style={[
                  styles.otpVerifyButton,
                  (otpVerifying || mobileVerified) && styles.otpButtonDisabled,
                ]}
                onPress={() => void handleVerifyOtp()}
                disabled={otpVerifying || mobileVerified}
                accessibilityRole="button"
                accessibilityState={{ disabled: otpVerifying || mobileVerified }}
              >
                {otpVerifying ? (
                  <ActivityIndicator color={palette.inverseText} size="small" />
                ) : (
                  <Text style={styles.otpVerifyText}>
                    {mobileVerified ? t('phoneVerified').toUpperCase() : t('verifyOtp').toUpperCase()}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>

        <FormField
          label={t('gmailOptional')}
          value={form.gmail}
          onChangeText={handleEmailChange}
          placeholder="name@example.com"
          onFocus={() => focusField(t('gmailOptional'), false, 'step1.gmail')}
          keyboardType="email-address"
          autoCapitalize="none"
          error={errors.gmail ? t(errors.gmail) : undefined}
          action={
            <Pressable
              style={[
                styles.emailOtpButton,
                emailVerified
                  ? styles.otpButtonVerified
                  : (!emailIsValid || emailOtpSending) && styles.otpButtonDisabled,
              ]}
              onPress={() => void handleGetEmailOtp()}
              disabled={!emailIsValid || emailOtpSending || emailVerified}
              accessibilityRole="button"
              accessibilityLabel={
                emailVerified ? t('emailVerified') : t('emailOtpAccessibility')
              }
              accessibilityState={{ disabled: !emailIsValid || emailOtpSending || emailVerified }}
            >
              {emailOtpSending ? (
                <ActivityIndicator color={palette.inverseText} size="small" />
              ) : (
                <Text
                  numberOfLines={1}
                  style={[styles.otpButtonText, emailVerified && { color: '#FFFFFF' }]}
                >
                  {emailVerified ? t('verifiedBadge') : t('getOtp').toUpperCase()}
                </Text>
              )}
            </Pressable>
          }
        />

        {!emailOtpSent && emailOtpErrorText ? (
          <Text style={styles.errorText}>{emailOtpErrorText}</Text>
        ) : null}

        {emailOtpSent && !emailVerified ? (
          <View style={styles.otpPanel}>
            <Text style={styles.otpPanelTitle}>{t('enterEmailOtp')}</Text>
            {renderOtpCodeInput(
              t('enterEmailOtp'),
              emailOtpCode,
              (value) => {
                setEmailOtpCode(value);
                setEmailOtpError('');
                setEmailOtpErrorText('');
              },
              emailVerified,
            )}
            {emailOtpStatusText && !emailVerified ? (
              <Text style={styles.otpNotice}>{emailOtpStatusText}</Text>
            ) : null}
            {!emailVerified ? (
              <View style={styles.otpTimerRow}>
                {emailOtpCountdown > 0 ? (
                  <Text style={styles.otpTimerText}>
                    {t('resendOtpCountdown').replace('{seconds}', String(emailOtpCountdown))}
                  </Text>
                ) : (
                  <Pressable
                    onPress={() => void handleResendEmailOtp()}
                    accessibilityRole="button"
                    accessibilityLabel={t('resendOtp')}
                  >
                    <Text style={styles.otpResendText}>{t('resendOtp')}</Text>
                  </Pressable>
                )}
              </View>
            ) : null}
            {emailOtpError ? <Text style={styles.errorText}>{t(emailOtpError)}</Text> : null}
            {emailOtpErrorText ? <Text style={styles.errorText}>{emailOtpErrorText}</Text> : null}
            <Pressable
              style={[
                styles.otpVerifyButton,
                (emailOtpVerifying || emailVerified) && styles.otpButtonDisabled,
              ]}
              onPress={() => void handleVerifyEmailOtp()}
              disabled={emailOtpVerifying || emailVerified}
              accessibilityRole="button"
              accessibilityState={{ disabled: emailOtpVerifying || emailVerified }}
            >
              {emailOtpVerifying ? (
                <ActivityIndicator color={palette.inverseText} size="small" />
              ) : (
                <Text style={styles.otpVerifyText}>
                  {emailVerified ? t('emailVerified').toUpperCase() : t('verifyOtp').toUpperCase()}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}

        <FormField
          label={`${t('username')} *`}
          value={form.username}
          onChangeText={(value) => updateField('username', value)}
          placeholder={t('enterUsername')}
          onFocus={() => focusField(t('username'), false, 'step1.username')}
          autoCapitalize="none"
          error={errors.username ? t(errors.username) : undefined}
        />
        {form.username.trim().length >= 4 ? (
          <Text
            style={[
              styles.usernameAvailability,
              usernameAvailability === true && styles.usernameAvailable,
              usernameAvailability === false && styles.usernameUnavailable,
            ]}
          >
            {t(
              usernameAvailability === true
                ? 'usernameAvailable'
                : usernameAvailability === false
                  ? 'usernameUnavailable'
                  : 'usernameAvailabilityNotConnected',
            )}
          </Text>
        ) : null}

        <FormField
          label={`${t('password')} *`}
          nativeID="signup-password-input"
          value={form.password}
          onChangeText={(value) => updateField('password', value)}
          placeholder={t('enterPassword')}
          onFocus={() => focusField(t('password'), true, 'step1.password')}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          error={errors.password ? t(errors.password) : undefined}
          action={
            <PasswordVisibilityButton
              visible={showPassword}
              onPress={() => setShowPassword((visible) => !visible)}
            />
          }
        />
        <View style={styles.passwordStrengthBars}>
          {[1, 2, 3, 4].map((segment) => (
            <View
              key={segment}
              style={[
                styles.passwordStrengthBar,
                passwordStrength >= segment && styles.passwordStrengthBarActive,
              ]}
            />
          ))}
        </View>
        {form.password ? (
          <View style={styles.passwordStrengthCaption}>
            <Text style={styles.passwordStrengthLabel}>{t('passwordStrengthLabel')}</Text>
            <Text style={styles.passwordStrengthValue}>{t(strengthTranslationKey)}</Text>
          </View>
        ) : null}

        <FormField
          label={`${t('confirmPassword')} *`}
          nativeID="signup-confirm-password-input"
          value={form.confirmPassword}
          onChangeText={(value) => updateField('confirmPassword', value)}
          placeholder={t('reenterPassword')}
          onFocus={() => focusField(t('confirmPassword'), true, null)}
          secureTextEntry={!showConfirmPassword}
          autoCapitalize="none"
          error={errors.confirmPassword ? t(errors.confirmPassword) : undefined}
          action={
            <PasswordVisibilityButton
              visible={showConfirmPassword}
              onPress={() => setShowConfirmPassword((visible) => !visible)}
            />
          }
        />

        <View style={styles.twoColumnRow}>
          <View style={[styles.fieldGroup, styles.column]}>
            <Text style={styles.fieldLabel}>{`${t('dateOfBirth').toUpperCase()} *`}</Text>
            <View style={[styles.fieldBox, errors.dob && styles.fieldBoxError]}>
              <TextInput
                style={styles.fieldInput}
                value={form.dob}
                onChangeText={(value) => updateField('dob', formatDateInput(value))}
                placeholder={t('dateFormat')}
                placeholderTextColor={palette.placeholder}
                keyboardType="number-pad"
                maxLength={10}
                accessibilityLabel={t('dateOfBirth')}
                onFocus={() => {
                  if (lang === 'te') playRecording('step1.dateOfBirth');
                }}
              />
              <Pressable
                style={styles.fieldAction}
                onPress={() => {
                  if (lang === 'te') playRecording('step1.dateOfBirth');
                  openDatePicker({ type: 'dob' });
                }}
                accessibilityRole="button"
                accessibilityLabel={t('dateOfBirth')}
              >
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
                    stroke={palette.text}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </Pressable>
            </View>
            {errors.dob ? <Text style={styles.errorText}>{t(errors.dob)}</Text> : null}
          </View>
          <FormField
            label={t('age')}
            value={age}
            editable={false}
            placeholder="-"
            containerStyle={styles.column}
          />
        </View>

        <Text style={styles.fieldLabel}>{`${t('yourGender').toUpperCase()} *`}</Text>
        <View style={styles.genderRow}>
          <Pressable
            style={[styles.genderOption, gender === 'male' && styles.genderOptionActive]}
            onPress={() => handleGenderChange('male')}
            accessibilityRole="radio"
            accessibilityState={{ selected: gender === 'male' }}
            accessibilityLabel={t('male')}
          >
            <MaleIcon size={62} color={gender === 'male' ? palette.inverseText : palette.text} />
          </Pressable>
          <Pressable
            style={[styles.genderOption, gender === 'female' && styles.genderOptionActive]}
            onPress={() => handleGenderChange('female')}
            accessibilityRole="radio"
            accessibilityState={{ selected: gender === 'female' }}
            accessibilityLabel={t('female')}
          >
            <FemaleIcon size={62} color={gender === 'female' ? palette.inverseText : palette.text} />
          </Pressable>
        </View>
        {errors.gender ? <Text style={styles.errorText}>{t(errors.gender)}</Text> : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{`${t('languagesKnown').toUpperCase()} *`}</Text>
          <View style={[styles.fieldBox, errors.languages && styles.fieldBoxError]}>
            {selectedKnownLanguages.length > 0 ? (
              <>
                <View style={styles.inlineLanguageChips}>
                  {selectedKnownLanguages.map((language) => (
                    <View key={language} style={styles.inlineLanguageChip}>
                      <Text style={styles.inlineLanguageChipText}>
                        {getKnownLanguageLabel(language)}
                      </Text>
                      <Pressable
                        onPress={() => toggleKnownLanguage(language)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${getKnownLanguageLabel(language)}`}
                      >
                        <Text style={styles.inlineLanguageChipRemove}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
                <Pressable
                  style={styles.fieldAction}
                  onPress={handleOpenKnownLanguages}
                  accessibilityRole="button"
                  accessibilityLabel={t('languagesKnown')}
                >
                  <Text style={styles.dropdownChevron}>▼</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                onPress={handleOpenKnownLanguages}
                accessibilityRole="button"
                accessibilityLabel={t('languagesKnown')}
              >
                <Text numberOfLines={1} style={[styles.fieldInput, styles.pickerPlaceholder]}>
                  {t('knownLanguagesPlaceholder')}
                </Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
            )}
          </View>
          {errors.languages ? <Text style={styles.errorText}>{t(errors.languages)}</Text> : null}
        </View>

        <FormField
          label={t('referralCode')}
          value={form.referralCode}
          onChangeText={(value) => updateField('referralCode', value)}
          placeholder={t('optional')}
          onFocus={() => focusField(t('referralCode'), false, 'step1.referralCode')}
          autoCapitalize="characters"
        />
        {form.referralCode.trim().length >= 2 && referralAvailability !== 'idle' ? (
          <Text
            style={[
              styles.usernameAvailability,
              referralAvailability === 'available' && styles.usernameAvailable,
              (referralAvailability === 'unavailable' || referralAvailability === 'error') &&
                styles.usernameUnavailable,
            ]}
          >
            {referralAvailability === 'available'
              ? 'Available'
              : referralAvailability === 'unavailable'
                ? 'Unavailable'
                : referralAvailability === 'error'
                  ? 'Unable to check referral code'
                  : 'Checking...'}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.uploadButton,
            { marginTop: 4, marginBottom: 10 },
            pressed && styles.pressed,
          ]}
          onPress={() => navigation.navigate('Terms', { fromSignUp: true })}
          accessibilityRole="button"
          accessibilityLabel={t('termsAndConditions')}
        >
          <Text style={styles.uploadButtonText}>{t('termsAndConditions').toUpperCase()}</Text>
          <Text
            style={[
              styles.uploadAction,
              termsAccepted && { color: '#16803C' },
            ]}
          >
            {termsAccepted ? t('termsAcceptedBadge') : t('termsReadAndAccept')}
          </Text>
        </Pressable>

        {submitMessage ? <Text style={styles.successText}>{t(submitMessage)}</Text> : null}
        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (!canContinueFromPersonalDetails || saving) && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleSubmit}
          disabled={saving}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinueFromPersonalDetails || saving }}
        >
          {saving ? (
            <ActivityIndicator color={palette.inverseText} />
          ) : (
            <Text style={styles.continueButtonText}>{t('saveContinueStep2').toUpperCase()}</Text>
          )}
        </Pressable>
      </View>

      <Modal
        visible={showKnownLanguagesModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowKnownLanguagesModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowKnownLanguagesModal(false)}
        >
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('languagesKnown')}</Text>
            <Text style={styles.knownLanguagesHint}>{t('selectKnownLanguages')}</Text>
            {selectedKnownLanguages.length > 0 ? (
              <View style={styles.modalChipRow}>
                {selectedKnownLanguages.map((language) => (
                  <View key={language} style={styles.modalChip}>
                    <Text style={styles.modalChipText}>{getKnownLanguageLabel(language)}</Text>
                    <Pressable
                      onPress={() => toggleKnownLanguage(language)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${getKnownLanguageLabel(language)}`}
                    >
                      <Text style={styles.modalChipRemove}>×</Text>
                    </Pressable>
                  </View>
                ))}
                <Pressable
                  style={styles.clearLanguagesButton}
                  onPress={() => updateField('languages', '')}
                  accessibilityRole="button"
                >
                  <Text style={styles.clearLanguagesText}>{`${t('clearAll')} ×`}</Text>
                </Pressable>
              </View>
            ) : null}
            <TextInput
              style={styles.languageSearchInput}
              value={knownLanguageSearch}
              onChangeText={setKnownLanguageSearch}
              placeholder={t('searchLanguage')}
              placeholderTextColor="#777777"
              autoCorrect={false}
            />
            <ScrollView style={styles.knownLanguagesList}>
              {filteredKnownLanguages.map((language) => {
                const selected = selectedKnownLanguages.includes(language);
                return (
                  <Pressable
                    key={language}
                    style={[styles.languageRow, selected && styles.languageRowActive]}
                    onPress={() => toggleKnownLanguage(language)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={styles.languageName}>{getKnownLanguageLabel(language)}</Text>
                    {selected ? <Text style={styles.languageTick}>✓</Text> : null}
                  </Pressable>
                );
              })}
              {filteredKnownLanguages.length === 0 ? (
                <Text style={styles.noOptionsText}>{t('noOptions')}</Text>
              ) : null}
            </ScrollView>
            <Pressable
              style={styles.knownLanguagesDoneButton}
              onPress={() => setShowKnownLanguagesModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.knownLanguagesDoneText}>{t('done').toUpperCase()}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={showAccountCreatedModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowAccountCreatedModal(false);
          navigation.navigate('KycDetails');
        }}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.languageSheet,
              {
                paddingHorizontal: 24,
                paddingVertical: 24,
                borderRadius: 14,
                width: '88%',
                maxWidth: 380,
              },
            ]}
          >
            <Text style={[styles.languageTitle, { textAlign: 'center', marginBottom: 10 }]}>
              {t('accountCreatedTitle')}
            </Text>
            <Text
              style={[
                styles.infoText,
                { textAlign: 'center', lineHeight: 20, marginBottom: 22 },
              ]}
            >
              {t('accountCreatedBody')}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.continueButton,
                { borderRadius: 8, marginTop: 0 },
                pressed && styles.pressed,
              ]}
              onPress={() => {
                setShowAccountCreatedModal(false);
                navigation.navigate('KycDetails');
              }}
              accessibilityRole="button"
            >
              <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SignUpShell>
  );
};

export default SignUpScreen;