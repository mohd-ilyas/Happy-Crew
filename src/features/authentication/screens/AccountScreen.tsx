import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AuthStackParamList } from '../../../navigation/types';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { apiRequest, requireSessionToken, uploadSelectedDocuments } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { shareReferralInvite } from '../components/shareReferral';
import {
  calculateAge,
  KNOWN_LANGUAGE_LABEL_KEYS,
  KNOWN_LANGUAGE_OPTIONS,
} from '../components/signUpShared';
import { supabase } from './supabase';

const AccountShareIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Circle cx={18} cy={5} r={2.5} stroke={color} strokeWidth={1.8} />
    <Circle cx={6} cy={12} r={2.5} stroke={color} strokeWidth={1.8} />
    <Circle cx={18} cy={19} r={2.5} stroke={color} strokeWidth={1.8} />
    <Path
      d="m8.2 10.9 7.6-4.8m-7.6 6.9 7.6 4.8"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Account'>;

type AccountProfile = {
  fullName: string;
  mobileNumber: string;
  email: string;
  username: string;
  gender: 'male' | 'female' | '';
  dateOfBirth: string;
  languagesKnown: string;
  referralCode: string;
};

type AccountFieldProps = {
  label: string;
  value: string;
  editable?: boolean;
  placeholder?: string;
  onChangeText?: (value: string) => void;
};

const AccountField: React.FC<AccountFieldProps> = ({
  label,
  value,
  editable = false,
  placeholder = 'Not provided',
  onChangeText,
}) => {
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        style={[styles.input, editable && styles.editableInput]}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        placeholder={editable ? placeholder : t('notProvided')}
        placeholderTextColor={palette.placeholder}
      />
    </View>
  );
};

const AccountDateField: React.FC<{
  label: string;
  value: string;
  editable: boolean;
  onChangeText: (value: string) => void;
}> = ({ label, value, editable, onChangeText }) => {
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const [showCalendar, setShowCalendar] = useState(false);
  const parsedDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const baseDate = parsedDate
    ? new Date(Number(parsedDate[3]), Number(parsedDate[2]) - 1, Number(parsedDate[1]))
    : new Date();
  const [calendarMonth, setCalendarMonth] = useState(baseDate.getMonth());
  const [calendarYear, setCalendarYear] = useState(baseDate.getFullYear());
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
  const days: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  while (days.length % 7 !== 0) days.push(null);

  const changeMonth = (increment: number) => {
    const nextMonth = new Date(calendarYear, calendarMonth + increment, 1);
    setCalendarMonth(nextMonth.getMonth());
    setCalendarYear(nextMonth.getFullYear());
  };

  return (
    <View style={[styles.field, styles.dateField]}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View style={styles.dateInputRow}>
        <TextInput
          style={[styles.input, styles.dateInput, editable && styles.editableInput]}
          value={value}
          editable={editable}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '').slice(0, 8);
            const formatted =
              digits.length > 4
                ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
                : digits.length > 2
                  ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                  : digits;
            onChangeText(formatted);
          }}
          placeholder={editable ? 'dd/mm/yyyy' : 'Not provided'}
          placeholderTextColor={palette.placeholder}
          keyboardType="number-pad"
          maxLength={10}
          accessibilityLabel={label}
        />
        <Pressable
          style={[styles.calendarButton, !editable && styles.disabledCalendarButton]}
          disabled={!editable}
          onPress={() => {
            const date = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
            if (date) {
              setCalendarMonth(Number(date[2]) - 1);
              setCalendarYear(Number(date[3]));
            }
            setShowCalendar(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${label} calendar`}
          accessibilityState={{ disabled: !editable }}
        >
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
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
      <Modal
        visible={showCalendar}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCalendar(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCalendar(false)} />
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <Pressable
                onPress={() => changeMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
              >
                <Text style={styles.monthArrow}>‹</Text>
              </Pressable>
              <Text style={styles.calendarTitle}>
                {new Intl.DateTimeFormat('en', { month: 'long' }).format(
                  new Date(calendarYear, calendarMonth, 1)
                )}{' '}
                {calendarYear}
              </Text>
              <Pressable
                onPress={() => changeMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Next month"
              >
                <Text style={styles.monthArrow}>›</Text>
              </Pressable>
            </View>
            <View style={styles.calendarGrid}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                <Text key={`weekday-${index}`} style={styles.calendarWeekday}>
                  {day}
                </Text>
              ))}
              {days.map((day, index) =>
                day === null ? (
                  <View key={`empty-${index}`} style={styles.calendarDay} />
                ) : (
                  <Pressable
                    key={`day-${day}`}
                    style={styles.calendarDay}
                    onPress={() => {
                      onChangeText(
                        `${String(day).padStart(2, '0')}/${String(calendarMonth + 1).padStart(2, '0')}/${calendarYear}`
                      );
                      setShowCalendar(false);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.calendarDayText}>{day}</Text>
                  </Pressable>
                )
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const AccountScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const keyboardHeight = useKeyboardHeight();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const {
    form,
    setForm,
    gender,
    crewId: contextCrewId,
    setCrewId: setContextCrewId,
    documents,
    setDocuments,
    pickCameraPhoto,
  } = useSignUp();
  const [profile, setProfile] = useState<AccountProfile>({
    fullName: form.fullName,
    mobileNumber: form.mobile,
    email: form.gmail,
    username: form.username,
    gender: gender ?? '',
    dateOfBirth: form.dob,
    languagesKnown: form.languages,
    referralCode: contextCrewId || form.referralCode,
  });
  const [crewId, setCrewId] = useState(contextCrewId);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [driverId, setDriverId] = useState<string | null>(null);
  const [onboardingStatus, setOnboardingStatus] = useState<string>('draft');
  const [personalKycStatus, setPersonalKycStatus] = useState<'pending' | 'approved' | 'rejected' | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveNoticeText, setSaveNoticeText] = useState('');
  const [showKnownLanguagesModal, setShowKnownLanguagesModal] = useState(false);
  const [knownLanguageSearch, setKnownLanguageSearch] = useState('');

  useEffect(() => {
    if (!driverId) return;
    const channel = supabase
      .channel(`account-profile-status-${driverId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'driver_profiles',
          filter: `id=eq.${driverId}`,
        },
        (payload) => {
          const nextStatus = (payload.new as { onboarding_status?: string }).onboarding_status;
          if (nextStatus) {
            setOnboardingStatus(nextStatus);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'driver_kyc',
          filter: `driver_id=eq.${driverId}`,
        },
        (payload) => {
          const nextKyc = payload.new as {
            verified?: boolean;
            kyc_status?: 'pending' | 'approved' | 'rejected';
          };
          if (nextKyc.verified) setPersonalKycStatus('approved');
          else if (nextKyc.kyc_status) setPersonalKycStatus(nextKyc.kyc_status);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [driverId]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        const userId = sessionData.session?.user?.id ?? null;
        if (userId && active) setDriverId(userId);
        if (!token) return;

        const { driver } = await apiRequest<{
          driver: {
            crewId: string | null;
            fullName: string;
            mobile: string;
            email: string;
            username: string;
            gender: 'male' | 'female' | null;
            dob: string | null;
            languages: string[];
            referralCode: string | null;
            onboardingStatus?: string;
            kyc?: { verified?: boolean; kycStatus?: 'pending' | 'approved' | 'rejected' | null } | null;
            isBlocked?: boolean;
            blockReason?: string;
            documents?: { field: string }[];
          };
        }>('/api/drivers/me', { token });

        if (!active) return;
        if (driver.onboardingStatus) {
          setOnboardingStatus(driver.onboardingStatus);
        }
        if (driver.kyc) {
          setPersonalKycStatus(
            driver.kyc.verified ? 'approved' : (driver.kyc.kycStatus ?? 'pending'),
          );
        } else {
          setPersonalKycStatus(null);
        }
        setIsBlocked(Boolean(driver.isBlocked));
        setBlockReason(driver.blockReason ?? '');
        const nextCrewId = driver.crewId ?? '';
        setCrewId(nextCrewId);
        if (nextCrewId) setContextCrewId(nextCrewId);
        if (driver.documents?.some((d) => d.field === 'profile_photo')) {
          apiRequest<{ viewUrl: string }>('/api/documents/profile_photo/view-url', { token })
            .then((res) => {
              if (active) setProfilePhotoUrl(res.viewUrl);
            })
            .catch(() => { });
        }
        const dobDate = driver.dob ? new Date(driver.dob) : null;
        const formattedDob = dobDate
          ? `${String(dobDate.getUTCDate()).padStart(2, '0')}/${String(dobDate.getUTCMonth() + 1).padStart(2, '0')}/${dobDate.getUTCFullYear()}`
          : '';
        const visibleEmail =
          driver.email && !driver.email.endsWith('@drivers.happycrew.in') ? driver.email : '';
        setProfile({
          fullName: driver.fullName ?? '',
          mobileNumber: driver.mobile ?? '',
          email: visibleEmail,
          username: driver.username ?? '',
          gender: driver.gender ?? '',
          dateOfBirth: formattedDob,
          languagesKnown: (driver.languages ?? []).join(', '),
          referralCode: nextCrewId || driver.referralCode || '',
        });
      } catch {
        // Keep defaults if offline or unauthenticated
      }
    })();
    return () => {
      active = false;
    };
  }, [setContextCrewId]);
  const [showSaveNotice, setShowSaveNotice] = useState(false);

  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [contactModalKind, setContactModalKind] = useState<'mobile' | 'email' | null>(null);
  const [newContactValue, setNewContactValue] = useState('');
  const [contactOtpSent, setContactOtpSent] = useState(false);
  const [contactOtpCode, setContactOtpCode] = useState('');
  const [contactCountdown, setContactCountdown] = useState(0);
  const [contactSending, setContactSending] = useState(false);
  const [contactVerifying, setContactVerifying] = useState(false);
  const [contactSaving, setContactSaving] = useState(false);
  const [contactVerified, setContactVerified] = useState(false);
  const [contactChangeToken, setContactChangeToken] = useState<string | null>(null);
  const [contactError, setContactError] = useState('');
  const [contactStatus, setContactStatus] = useState('');

  useEffect(() => {
    if (!contactOtpSent || contactCountdown <= 0) return;
    const timer = setTimeout(() => {
      setContactCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [contactOtpSent, contactCountdown]);

  const openContactModal = (kind: 'mobile' | 'email') => {
    setContactModalKind(kind);
    setNewContactValue('');
    setContactOtpSent(false);
    setContactOtpCode('');
    setContactCountdown(0);
    setContactVerified(false);
    setContactChangeToken(null);
    setContactError('');
    setContactStatus('');
  };

  const handleNewContactInput = (value: string) => {
    const next =
      contactModalKind === 'mobile' ? value.replace(/\D/g, '').slice(0, 10) : value;
    setNewContactValue(next);
    setContactOtpSent(false);
    setContactOtpCode('');
    setContactCountdown(0);
    setContactVerified(false);
    setContactChangeToken(null);
    setContactError('');
    setContactStatus('');
  };

  const handleSendContactOtp = async (isResend = false) => {
    if (!contactModalKind || contactSending || contactVerified) return;
    if (isResend && contactCountdown > 0) return;
    setContactError('');
    setContactStatus('');

    const normalized =
      contactModalKind === 'mobile'
        ? newContactValue.replace(/\D/g, '').slice(0, 10)
        : newContactValue.trim().toLowerCase();

    if (contactModalKind === 'mobile' && !/^[6-9]\d{9}$/.test(normalized)) {
      setContactError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (contactModalKind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setContactError('Enter a valid email address.');
      return;
    }

    setContactSending(true);
    try {
      const token = await requireSessionToken();
      const endpoint =
        contactModalKind === 'mobile'
          ? `/api/drivers/contact/mobile/${isResend ? 'resend' : 'send'}`
          : `/api/drivers/contact/email/${isResend ? 'resend' : 'send'}`;
      const body =
        contactModalKind === 'mobile' ? { mobile: normalized } : { email: normalized };
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>(endpoint, { method: 'POST', token, body });

      if (!res.sent || !res.providerAccepted) {
        throw new Error('Verification provider did not accept the request.');
      }

      setContactOtpSent(true);
      setContactOtpCode('');
      setContactCountdown(res.resendAfterSeconds ?? 60);
      setContactStatus(
        contactModalKind === 'mobile'
          ? `OTP sent to +91 ${normalized}.`
          : `OTP sent to ${normalized}.`,
      );
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setContactSending(false);
    }
  };

  const handleVerifyContactOtp = async () => {
    if (!contactModalKind || contactVerifying || contactVerified) return;
    if (!/^\d{6}$/.test(contactOtpCode)) {
      setContactError('Enter a valid 6-digit OTP.');
      return;
    }
    setContactError('');
    setContactVerifying(true);
    try {
      const token = await requireSessionToken();
      const normalized =
        contactModalKind === 'mobile'
          ? newContactValue.replace(/\D/g, '').slice(0, 10)
          : newContactValue.trim().toLowerCase();
      const endpoint =
        contactModalKind === 'mobile'
          ? '/api/drivers/contact/mobile/verify'
          : '/api/drivers/contact/email/verify';
      const body =
        contactModalKind === 'mobile'
          ? { mobile: normalized, otp: contactOtpCode }
          : { email: normalized, otp: contactOtpCode };

      const res = await apiRequest<{ verified: boolean; changeToken?: string; verificationToken?: string }>(
        endpoint,
        { method: 'POST', token, body },
      );
      const proof = res.verificationToken ?? res.changeToken;
      if (!res.verified || !proof) {
        throw new Error('OTP verification failed.');
      }

      setContactVerified(true);
      setContactChangeToken(proof);
      setContactCountdown(0);
      setContactStatus(t('verifiedBadge'));
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setContactVerifying(false);
    }
  };

  const handleConfirmContactChange = async () => {
    if (!contactModalKind || !contactVerified || !contactChangeToken || contactSaving) return;
    setContactError('');
    setContactSaving(true);
    try {
      const token = await requireSessionToken();
      if (contactModalKind === 'mobile') {
        const normalized = newContactValue.replace(/\D/g, '').slice(0, 10);
        const res = await apiRequest<{ mobile: string }>('/api/drivers/contact/mobile/confirm', {
          method: 'POST',
          token,
          body: { mobile: normalized, changeToken: contactChangeToken },
        });
        setProfile((prev) => ({ ...prev, mobileNumber: res.mobile }));
        setForm((prev) => ({ ...prev, mobile: res.mobile }));
        setContactModalKind(null);
        showNotice(t('successTitle'), t('mobileUpdatedSuccess'));
      } else {
        const normalized = newContactValue.trim().toLowerCase();
        const res = await apiRequest<{ email: string }>('/api/drivers/contact/email/confirm', {
          method: 'POST',
          token,
          body: { email: normalized, changeToken: contactChangeToken },
        });
        setProfile((prev) => ({ ...prev, email: res.email }));
        setForm((prev) => ({ ...prev, gmail: res.email }));
        setContactModalKind(null);
        showNotice(t('successTitle'), t('emailUpdatedSuccess'));
      }
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to update contact.');
    } finally {
      setContactSaving(false);
    }
  };

  const computedAge = calculateAge(profile.dateOfBirth);

  const updateProfile = <K extends keyof AccountProfile>(field: K, value: AccountProfile[K]) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const selectedKnownLanguages = profile.languagesKnown
    ? profile.languagesKnown
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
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
  const toggleKnownLanguage = (language: string) => {
    if (!isEditing) return;
    const nextSelection = selectedKnownLanguages.includes(language)
      ? selectedKnownLanguages.filter((item) => item !== language)
      : [...selectedKnownLanguages, language];
    updateProfile('languagesKnown', nextSelection.join(', '));
  };

  const canEditIdentityFields =
    !isBlocked &&
    (personalKycStatus === 'rejected' ||
      (onboardingStatus === 'rejected' && personalKycStatus !== 'approved'));

  const handleShareReferral = async () => {
    await shareReferralInvite(crewId || profile.referralCode || profile.username, profile.fullName);
  };

  const handleEditSavePress = async () => {
    if (savingProfile || isBlocked) return;
    if (isEditing) {
      if (canEditIdentityFields) {
        if (profile.fullName.trim().length < 3) {
          setSaveNoticeText('Full name must be at least 3 characters.');
          setShowSaveNotice(true);
          return;
        }
        if (profile.dateOfBirth && !/^\d{2}\/\d{2}\/\d{4}$/.test(profile.dateOfBirth.trim())) {
          setSaveNoticeText('Date of birth must be in DD/MM/YYYY format.');
          setShowSaveNotice(true);
          return;
        }
      }
      if (selectedKnownLanguages.length === 0) {
        setSaveNoticeText('Please select at least one known language.');
        setShowSaveNotice(true);
        return;
      }
      setSavingProfile(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (token) {
          if (canEditIdentityFields && documents.profilePhoto) {
            await uploadSelectedDocuments(documents, ['profilePhoto'], token);
            const refreshedPhoto = await apiRequest<{ viewUrl: string }>(
              '/api/documents/profile_photo/view-url',
              { token },
            ).catch(() => null);
            if (refreshedPhoto?.viewUrl) {
              setProfilePhotoUrl(refreshedPhoto.viewUrl);
            }
            setDocuments((current) => {
              const next = { ...current };
              delete next.profilePhoto;
              return next;
            });
          }

          const languages = profile.languagesKnown
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
          await apiRequest('/api/drivers/me', {
            method: 'PATCH',
            token,
            body: {
              ...(canEditIdentityFields
                ? {
                  fullName: profile.fullName.trim(),
                  dob: profile.dateOfBirth.trim() || undefined,
                }
                : {}),
              languages: languages.length > 0 ? languages : undefined,
            },
          });
          setForm((prev) => ({
            ...prev,
            ...(canEditIdentityFields
              ? {
                fullName: profile.fullName.trim(),
                dob: profile.dateOfBirth.trim(),
              }
              : {}),
            languages: profile.languagesKnown,
          }));
        }
        setIsEditing(false);
        setSaveNoticeText(t('profileSavedSuccess'));
        setShowSaveNotice(true);
      } catch (err) {
        setSaveNoticeText(err instanceof Error ? err.message : 'Unable to save profile changes.');
        setShowSaveNotice(true);
      } finally {
        setSavingProfile(false);
      }
      return;
    }

    setShowSaveNotice(false);
    setIsEditing(true);
  };

  const showNotice = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError('');
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          setPasswordError(error.message);
          return;
        }
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowChangePasswordModal(false);
      showNotice(t('successTitle'), t('passwordUpdatedSuccess'));
    } catch (err: any) {
      setPasswordError(err?.message ?? 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.back}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>←</Text>
        </Pressable>
        <Pressable
          style={[styles.saveButton, isBlocked && { opacity: 0.4 }]}
          onPress={handleEditSavePress}
          disabled={isBlocked}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Save profile changes' : 'Edit profile'}
        >
          <Text style={styles.saveText}>{isEditing ? t('save').toUpperCase() : t('edit').toUpperCase()}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={[{ flex: 1 }, keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {isBlocked ? (
            <View style={{ borderWidth: 1.5, borderColor: '#DC2626', padding: 10, marginBottom: 12 }}>
              <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>
                {blockReason
                  ? `${t('accountBlockedTitle')} (${blockReason})`
                  : t('accountBlockedTitle')}
              </Text>
            </View>
          ) : null}
          <View style={styles.profileCard}>
            <View style={{ alignItems: 'center', marginRight: 14 }}>
              <View style={[styles.profileIcon, { overflow: 'hidden', marginRight: 0 }]}>
                {documents.profilePhoto?.uri || profilePhotoUrl ? (
                  <Image
                    source={{ uri: documents.profilePhoto?.uri || profilePhotoUrl }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                ) : (
                  <Svg width={38} height={38} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21v-2a7.5 7.5 0 0 1 15 0v2"
                      stroke={palette.text}
                      strokeWidth={1.5}
                    />
                  </Svg>
                )}
              </View>
              {isEditing && canEditIdentityFields ? (
                <Pressable
                  style={[styles.saveButton, { marginTop: 6, height: 26, paddingHorizontal: 8 }]}
                  onPress={() => void pickCameraPhoto('profilePhoto')}
                  accessibilityRole="button"
                  accessibilityLabel="Change profile photo"
                >
                  <Text style={styles.saveText}>CHANGE PHOTO</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.profileDetails}>
              <Text style={styles.profileName}>{profile.fullName || ' '}</Text>
              <Text style={styles.profileMeta}>{t('noRatingsYet')}</Text>
            </View>
            <View style={styles.crewIdInfo} accessibilityLabel={`crew ID: ${crewId || 'Not available'}`}>
              <Text style={styles.crewIdLabel}>{t('crewIdLabel')}</Text>
              <Text style={styles.crewIdValue}>{crewId || t('notAvailable')}</Text>
            </View>
          </View>

          {showSaveNotice ? (
            <Text style={styles.saveNotice}>
              {saveNoticeText}
            </Text>
          ) : null}

          <AccountField
            label={t('fullName')}
            value={profile.fullName}
            editable={isEditing && canEditIdentityFields}
            placeholder={t('enterFullName')}
            onChangeText={(value) => updateProfile('fullName', value)}
          />
          <View style={styles.field}>
            <Text style={styles.label}>{t('registeredMobileLabel').toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={profile.mobileNumber}
                editable={false}
                placeholder={t('notProvided')}
                placeholderTextColor={palette.placeholder}
              />
              <Pressable
                style={[styles.saveButton, isBlocked && { opacity: 0.4 }]}
                onPress={() => openContactModal('mobile')}
                disabled={isBlocked}
                accessibilityRole="button"
                accessibilityLabel="Edit registered mobile number"
              >
                <Text style={styles.saveText}>{t('edit').toUpperCase()}</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('registeredEmailLabel').toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={profile.email}
                editable={false}
                placeholder={t('notProvided')}
                placeholderTextColor={palette.placeholder}
              />
              <Pressable
                style={[styles.saveButton, isBlocked && { opacity: 0.4 }]}
                onPress={() => openContactModal('email')}
                disabled={isBlocked}
                accessibilityRole="button"
                accessibilityLabel="Edit registered email address"
              >
                <Text style={styles.saveText}>{t('edit').toUpperCase()}</Text>
              </Pressable>
            </View>
          </View>
          <AccountField
            label={t('username')}
            value={profile.username}
            editable={isEditing}
            placeholder={t('enterUsername')}
            onChangeText={(value) => updateProfile('username', value)}
          />

          <View style={styles.field}>
            <Text style={styles.label}>{t('password').toUpperCase()}</Text>
            <Pressable
              style={styles.changePasswordButton}
              onPress={() => {
                setPasswordError('');
                setShowChangePasswordModal(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('changePassword')}
            >
              <Text style={styles.changePasswordText}>{t('changePassword').toUpperCase()}</Text>
            </Pressable>
          </View>

          <View style={styles.row}>
            <AccountDateField
              label={t('dateOfBirth')}
              value={profile.dateOfBirth}
              editable={isEditing && canEditIdentityFields}
              onChangeText={(value) => updateProfile('dateOfBirth', value)}
            />
            <View style={styles.fieldSmall}>
              <Text style={styles.label}>{t('age').toUpperCase()}</Text>
              <TextInput
                style={styles.input}
                value={computedAge || t('notAvailable')}
                editable={false}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('yourGender').toUpperCase()}</Text>
            <View style={styles.row}>
              {(['male', 'female'] as const).map((option) => {
                const selected = profile.gender === option;
                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.genderBox,
                      selected && styles.genderBoxSelected,
                      styles.genderBoxReadOnly,
                    ]}
                    disabled
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.genderText, selected && styles.genderTextSelected]}>
                      {option === 'male' ? t('male').toUpperCase() : t('female').toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('languagesKnown').toUpperCase()}</Text>
            <View style={[styles.languagesBox, isEditing && styles.editableInput]}>
              {selectedKnownLanguages.length > 0 ? (
                <>
                  <View style={styles.inlineLanguageChips}>
                    {selectedKnownLanguages.map((language) => (
                      <View key={language} style={styles.inlineLanguageChip}>
                        <Text style={styles.inlineLanguageChipText}>
                          {getKnownLanguageLabel(language)}
                        </Text>
                        {isEditing ? (
                          <Pressable
                            onPress={() => toggleKnownLanguage(language)}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${getKnownLanguageLabel(language)}`}
                          >
                            <Text style={styles.inlineLanguageChipRemove}>×</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ))}
                  </View>
                  {isEditing ? (
                    <Pressable
                      style={styles.languagesChevronButton}
                      onPress={() => {
                        setKnownLanguageSearch('');
                        setShowKnownLanguagesModal(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t('languagesKnown')}
                    >
                      <Text style={styles.dropdownChevron}>▼</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : isEditing ? (
                <Pressable
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                  onPress={() => {
                    setKnownLanguageSearch('');
                    setShowKnownLanguagesModal(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('languagesKnown')}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.languagesPlaceholderText, { color: palette.placeholder }]}
                  >
                    {t('knownLanguagesPlaceholder')}
                  </Text>
                  <Text style={styles.dropdownChevron}>▼</Text>
                </Pressable>
              ) : (
                <Text style={[styles.languagesPlaceholderText, { color: palette.placeholder }]}>
                  {t('notProvided')}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>{t('yourReferralCode').toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={crewId || profile.referralCode}
                editable={false}
                placeholder={t('notAvailable')}
                placeholderTextColor={palette.placeholder}
              />
              <Pressable
                style={[
                  styles.saveButton,
                  {
                    width: 42,
                    height: 42,
                    paddingHorizontal: 0,
                    marginLeft: 0,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
                onPress={() => void handleShareReferral()}
                accessibilityRole="button"
                accessibilityLabel="Share referral code"
              >
                <AccountShareIcon color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <Text style={styles.footer}>© {t('companyFooterLlp')}</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showChangePasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowChangePasswordModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowChangePasswordModal(false)}
          />
          <View style={styles.passwordModalCard}>
            <Text style={styles.passwordModalTitle}>{t('changePassword')}</Text>

            <Text style={styles.label}>{t('currentPassword').toUpperCase()}</Text>
            <TextInput
              style={[styles.input, styles.modalInput]}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder={t('enterCurrentPassword')}
              placeholderTextColor={palette.placeholder}
              secureTextEntry
              autoCapitalize="none"
            />

            <Text style={styles.label}>{t('newPasswordLabel').toUpperCase()}</Text>
            <TextInput
              style={[styles.input, styles.modalInput]}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={t('enterNewPassword')}
              placeholderTextColor={palette.placeholder}
              secureTextEntry
              autoCapitalize="none"
            />

            <Text style={styles.label}>{t('confirmNewPasswordLabel').toUpperCase()}</Text>
            <TextInput
              style={[styles.input, styles.modalInput]}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder={t('reenterNewPassword')}
              placeholderTextColor={palette.placeholder}
              secureTextEntry
              autoCapitalize="none"
            />

            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelButton}
                onPress={() => setShowChangePasswordModal(false)}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>{t('cancel').toUpperCase()}</Text>
              </Pressable>
              <Pressable
                style={styles.modalUpdateButton}
                onPress={handleChangePassword}
                disabled={savingPassword}
                accessibilityRole="button"
              >
                <Text style={styles.modalUpdateText}>
                  {savingPassword ? t('saving').toUpperCase() : t('update').toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={contactModalKind !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setContactModalKind(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.passwordModalCard}>
            <Text style={styles.passwordModalTitle}>
              {contactModalKind === 'mobile'
                ? t('changeMobileNumber')
                : t('changeEmailAddress')}
            </Text>

            <Text style={styles.label}>
              {contactModalKind === 'mobile'
                ? t('currentMobile').toUpperCase()
                : t('currentEmail').toUpperCase()}
            </Text>
            <TextInput
              style={[styles.input, styles.modalInput]}
              value={
                contactModalKind === 'mobile'
                  ? profile.mobileNumber || t('notProvided')
                  : profile.email || t('notProvided')
              }
              editable={false}
            />

            <Text style={styles.label}>
              {contactModalKind === 'mobile'
                ? t('newMobileNumber').toUpperCase()
                : t('newEmailAddress').toUpperCase()}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 10 }}>
              <TextInput
                style={[styles.input, styles.editableInput, { flex: 1 }]}
                value={newContactValue}
                onChangeText={handleNewContactInput}
                placeholder={
                  contactModalKind === 'mobile' ? t('tenDigitNumber') : 'name@example.com'
                }
                placeholderTextColor={palette.placeholder}
                keyboardType={contactModalKind === 'mobile' ? 'phone-pad' : 'email-address'}
                autoCapitalize="none"
                maxLength={contactModalKind === 'mobile' ? 10 : 120}
              />
              <Pressable
                style={[
                  styles.saveButton,
                  (contactSending || contactVerified) && { opacity: 0.5 },
                ]}
                onPress={() => void handleSendContactOtp(false)}
                disabled={contactSending || contactVerified}
                accessibilityRole="button"
              >
                {contactSending ? (
                  <ActivityIndicator color={palette.inverseText} size="small" />
                ) : (
                  <Text style={styles.saveText}>
                    {contactVerified ? t('verifiedBadge') : t('sendOtp')}
                  </Text>
                )}
              </Pressable>
            </View>

            {contactOtpSent && !contactVerified ? (
              <>
                <Text style={styles.label}>{t('enterSixDigitOtp').toUpperCase()}</Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                  <TextInput
                    style={[styles.input, styles.editableInput, { flex: 1 }]}
                    value={contactOtpCode}
                    onChangeText={(v) => {
                      setContactOtpCode(v.replace(/\D/g, '').slice(0, 6));
                      setContactError('');
                    }}
                    placeholder={t('sixDigitOtpPlaceholder')}
                    placeholderTextColor={palette.placeholder}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                  <Pressable
                    style={styles.modalUpdateButton}
                    onPress={() => void handleVerifyContactOtp()}
                    disabled={contactVerifying}
                    accessibilityRole="button"
                  >
                    <Text style={styles.modalUpdateText}>
                      {contactVerifying ? t('verifyingStatus') : t('verifyButton')}
                    </Text>
                  </Pressable>
                </View>

                <View style={{ alignItems: 'flex-end', marginBottom: 8 }}>
                  {contactCountdown > 0 ? (
                    <Text style={{ fontSize: 11, color: palette.mutedText }}>
                      {t('resendOtpCountdown').replace('{seconds}', String(contactCountdown))}
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => void handleSendContactOtp(true)}
                      disabled={contactSending}
                      accessibilityRole="button"
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: palette.text, textDecorationLine: 'underline' }}>
                        {t('resendOtp')}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </>
            ) : null}

            {contactVerified ? (
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#166534', marginBottom: 8 }}>
                {t('verifiedBadge')}
              </Text>
            ) : contactStatus ? (
              <Text style={{ fontSize: 11, color: palette.mutedText, marginBottom: 8 }}>
                {contactStatus}
              </Text>
            ) : null}

            {contactError ? <Text style={styles.errorText}>{contactError}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelButton}
                onPress={() => setContactModalKind(null)}
                disabled={contactSaving}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelText}>{t('cancel').toUpperCase()}</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalUpdateButton,
                  (!contactVerified || contactSaving) && { opacity: 0.45 },
                ]}
                onPress={() => void handleConfirmContactChange()}
                disabled={!contactVerified || contactSaving}
                accessibilityRole="button"
              >
                <Text style={styles.modalUpdateText}>
                  {contactSaving ? t('saving').toUpperCase() : t('save').toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showKnownLanguagesModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowKnownLanguagesModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowKnownLanguagesModal(false)}
          />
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
                  onPress={() => updateProfile('languagesKnown', '')}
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
              placeholderTextColor={palette.placeholder}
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
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF' },
  scrollView: { flex: 1 },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  back: {
    width: 34,
    height: 34,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { fontSize: 20, color: '#000' },
  content: { flexGrow: 1, paddingHorizontal: 8, paddingBottom: 20 },
  profileCard: {
    minHeight: 92,
    borderWidth: 2,
    borderColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginBottom: 10,
  },
  profileIcon: {
    width: 62,
    height: 62,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  profileDetails: { flex: 1, minWidth: 0 },
  profileName: { fontSize: 18, fontWeight: '800', color: '#000' },
  profileMeta: { marginTop: 6, fontSize: 11, fontWeight: '700', color: '#000' },
  changePhotoButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: '#000',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  changePhotoButtonText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  crewIdInfo: { alignItems: 'flex-end', marginLeft: 8 },
  crewIdLabel: { fontSize: 8, fontWeight: '900', color: '#000' },
  crewIdValue: {
    maxWidth: 84,
    marginTop: 4,
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'right',
    color: '#000',
  },
  saveButton: {
    marginLeft: 'auto',
    backgroundColor: '#000',
    paddingHorizontal: 10,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { color: '#FFF', fontSize: 9, fontWeight: '800' },
  saveNotice: { color: '#8A4B08', fontSize: 11, marginBottom: 10 },
  field: { marginBottom: 11 },
  dateField: { flex: 2 },
  row: { flexDirection: 'row', gap: 10 },
  fieldSmall: { flex: 1, marginBottom: 11 },
  label: { fontSize: 10, fontWeight: '900', color: '#000', marginBottom: 4 },
  input: {
    minHeight: 42,
    borderWidth: 2,
    borderColor: '#000',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    lineHeight: 18,
    color: '#000',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  editableInput: { backgroundColor: '#FFF' },
  changePasswordButton: {
    minHeight: 42,
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#F2F2F2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  changePasswordText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#000',
    letterSpacing: 0.6,
  },
  genderBox: {
    flex: 1,
    minHeight: 42,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  genderBoxSelected: {
    backgroundColor: '#000',
  },
  genderBoxReadOnly: {
    opacity: 0.85,
  },
  genderText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000',
  },
  genderTextSelected: {
    color: '#FFF',
  },
  dateInputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: '#000', minHeight: 42 },
  dateInput: { flex: 1, minHeight: 38, borderWidth: 0, paddingVertical: 4 },
  calendarButton: {
    width: 42,
    minHeight: 38,
    borderLeftWidth: 1,
    borderLeftColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledCalendarButton: { opacity: 0.4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#000',
    padding: 12,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthArrow: { fontSize: 26, color: '#000', paddingHorizontal: 8 },
  calendarTitle: { fontSize: 14, fontWeight: '700', color: '#000' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarWeekday: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    paddingVertical: 8,
  },
  calendarDay: { width: '14.285%', height: 38, alignItems: 'center', justifyContent: 'center' },
  calendarDayText: { color: '#000', fontSize: 12 },
  passwordModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#000',
    padding: 14,
  },
  passwordModalTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#000',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalInput: {
    marginBottom: 10,
  },
  errorText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#b10000',
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  modalCancelButton: {
    flex: 1,
    height: 34,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000',
  },
  modalUpdateButton: {
    flex: 1,
    height: 34,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalUpdateText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFF',
  },
  footer: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 10,
    color: '#000',
  },
  languagesBox: {
    minHeight: 42,
    borderWidth: 2,
    borderColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  inlineLanguageChips: {
    flex: 1,
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  inlineLanguageChip: {
    minHeight: 24,
    borderWidth: 1,
    borderColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 2,
    marginVertical: 2,
  },
  inlineLanguageChipText: {
    fontSize: 11,
    color: '#000',
    paddingHorizontal: 6,
  },
  inlineLanguageChipRemove: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000',
    paddingRight: 6,
    paddingLeft: 2,
  },
  languagesChevronButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  languagesPlaceholderText: {
    flex: 1,
    fontSize: 13,
    paddingHorizontal: 4,
  },
  dropdownChevron: {
    fontSize: 10,
    color: '#000',
    paddingHorizontal: 6,
  },
  languageSheet: {
    width: 280,
    maxWidth: '92%',
    maxHeight: '90%',
    overflow: 'hidden',
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#000',
    paddingVertical: 10,
  },
  languageTitle: {
    color: '#000',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  knownLanguagesHint: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    color: '#666',
    fontSize: 10,
    textAlign: 'center',
  },
  modalChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 6,
  },
  modalChip: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
  },
  modalChipText: {
    color: '#000',
    fontSize: 11,
  },
  modalChipRemove: {
    paddingHorizontal: 8,
    fontSize: 16,
    fontWeight: '800',
    color: '#000',
  },
  clearLanguagesButton: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: '#000',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  clearLanguagesText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000',
  },
  languageSearchInput: {
    height: 36,
    borderWidth: 1,
    borderColor: '#000',
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 10,
    fontSize: 12,
    color: '#000',
  },
  knownLanguagesList: {
    height: 180,
    maxHeight: 180,
  },
  languageRow: {
    minHeight: 42,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  languageRowActive: {
    backgroundColor: '#F2F2F2',
  },
  languageName: {
    flex: 1,
    color: '#444444',
    fontSize: 12,
  },
  languageTick: {
    color: '#000',
    fontSize: 14,
    fontWeight: '800',
  },
  noOptionsText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 12,
    paddingVertical: 20,
  },
  knownLanguagesDoneButton: {
    minHeight: 36,
    marginHorizontal: 12,
    marginTop: 6,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knownLanguagesDoneText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
});

export default AccountScreen;