import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';


import {
  AudioButton,
  PasswordVisibilityButton,
  ThemeButton,
} from '../../../components/icons/HeaderIcons';
import { useLang } from '../../../context/LangContext';
import { LANGUAGES } from '../../../localization';
import {
  useAudio,
  useTeluguLandingAudio,
} from '../../../context/AudioContext';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { apiRequest, showAlert } from '../../../services/api';
import { hydrateDriverFromSession } from '../components/hydrateDriverProfile';
import { extractReferralCodeFromUrl } from '../components/shareReferral';
import { supabase } from './supabase';


type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Login'>;


const BLACK = '#000000';
const WHITE = '#FFFFFF';
const PAGE_BACKGROUND = '#FFFFFF';
const BORDER = '#000000';
const MUTED = '#777777';


const LoginScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const keyboardHeight = useKeyboardHeight();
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
    setDocuments,
    setUploadedDocuments,
    resetAllSignUp,
  } = useSignUp();
  const styles = useThemedStyles(baseStyles);
  const { focusField } = useAudio();
  const { width, height } = useWindowDimensions();

  const isCompactWidth = width < 360;
  const isShortScreen = height < 700;
  const isTabletOrDesktop = width >= 768;
  const horizontalPad = isCompactWidth ? 16 : isTabletOrDesktop ? 32 : 24;


  const [mobile, setMobile] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);


  const languageLabel = LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';
  const mobileIsReady = mobile.length === 10;


  useTeluguLandingAudio('login.landing');


  useEffect(() => {
    let active = true;
    const handleIncomingReferral = (url?: string | null) => {
      const refCode = extractReferralCodeFromUrl(url);
      if (!refCode || !active) return;
      setForm((prev) => ({ ...prev, referralCode: refCode }));
      navigation.navigate('SignUp');
    };

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token || !active) {
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            handleIncomingReferral(window.location.href);
          } else {
            const initialUrl = await Linking.getInitialURL().catch(() => null);
            handleIncomingReferral(initialUrl);
          }
          return;
        }

        const targetRoute = await hydrateDriverFromSession(token, {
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
          setDocuments,
          setUploadedDocuments,
        });
        if (!active) return;
        navigation.reset({
          index: 0,
          routes: [{ name: targetRoute }],
        });
      } catch {
        // Session invalid or driver profile missing; stay on LoginScreen
      }
    })();
    return () => {
      active = false;
    };
  }, [
    navigation,
    setBank,
    setCrewId,
    setForm,
    setGender,
    setIdentity,
    setOwnerConsent,
    setOwnershipType,
    setServiceOption,
    setServiceTier,
    setVehicleCategory,
    setVehicleValues,
    setDocuments,
    setUploadedDocuments,
  ]);


  const handleGetLoginOtp = async () => {
    if (otpSending) return;
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      showAlert(t('invalidMobileTitle'), t('validationMobile'));
      return;
    }


    setOtpSending(true);
    try {
      const res = await apiRequest<{
        sent: boolean;
        providerAccepted: boolean;
        resendAfterSeconds?: number;
      }>('/api/auth/login-otp/send', {
        method: 'POST',
        body: { mobile },
      });


      if (!res.sent || !res.providerAccepted) {
        throw new Error('SMS provider did not accept the OTP request.');
      }


      navigation.navigate('OtpVerify', {
        mobile,
        resendAfterSeconds: res.resendAfterSeconds ?? 60,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send OTP. Please try again.';
      showAlert('OTP Login', msg);
    } finally {
      setOtpSending(false);
    }
  };


  const handleLoginPress = async () => {
    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      showAlert('Error', 'Please enter both username and password');
      return;
    }


    setLoading(true);
    try {
      const { email } = await apiRequest<{ email: string }>('/api/auth/resolve-username', {
        method: 'POST',
        body: { username: trimmedUsername },
      });


      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });


      if (authError || !data.user || !data.session?.access_token) {
        showAlert(t('loginFailedTitle'), 'Incorrect username or password');
        return;
      }


      resetAllSignUp();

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
        setDocuments,
        setUploadedDocuments,
      });


      navigation.reset({
        index: 0,
        routes: [{ name: targetRoute }],
      });
    } catch (error: any) {
      showAlert('Login Failed', error?.message ?? 'Incorrect username or password');
    } finally {
      setLoading(false);
    }
  };


  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={[styles.keyboardArea, keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.header,
              { paddingHorizontal: isCompactWidth ? 12 : isTabletOrDesktop ? 28 : 16 },
            ]}
          >
            <View style={styles.headerInner}>
              <View style={styles.headerLeading}>
                <Pressable
                  style={[styles.languageButton, { backgroundColor: palette.surface }]}
                  onPress={() => setShowLanguageModal(true)}
                  accessibilityLabel={t('selectLanguageAccessibility')}
                >
                  <Text style={[styles.languageText, { color: palette.text }]}>{languageLabel}</Text>
                </Pressable>

                <ThemeButton />
              </View>

              <View style={styles.headerSpacer} />

              <View style={styles.audioFrame}>
                <AudioButton />
              </View>
            </View>
          </View>

          <View
            style={[
              styles.mainBody,
              { paddingHorizontal: horizontalPad },
            ]}
          >
            <View
              style={[
                styles.brandArea,
                {
                  marginTop: isShortScreen ? 14 : isTabletOrDesktop ? 32 : 22,
                  marginBottom: isShortScreen ? 18 : 28,
                },
              ]}
            >
              <View
                style={[
                  styles.logoBox,
                  isCompactWidth && { width: 136, height: 82 },
                ]}
              >
                <Text
                  style={[
                    styles.logoText,
                    isCompactWidth && { fontSize: 25, lineHeight: 27 },
                    lang === 'te' && {
                      fontSize: isCompactWidth ? 22 : 24,
                      lineHeight: isCompactWidth ? 30 : 33,
                    },
                  ]}
                >
                  {t('brandLogoLines')}
                </Text>
              </View>
              <Text style={styles.tagline}>{t('tagline').toUpperCase()}</Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.sectionLabel}>{t('loginWithMobile').toUpperCase()}</Text>

              <View style={styles.mobileRow}>
                <View style={styles.countryBox}>
                  <Text style={styles.countryText}>+91</Text>
                </View>
                <TextInput
                  style={styles.mobileInput}
                  value={mobile}
                  onChangeText={(value) => setMobile(value.replace(/\D/g, '').slice(0, 10))}
                  placeholder={t('mobilePlaceholder')}
                  placeholderTextColor={palette.placeholder}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoCorrect={false}
                  accessibilityLabel={t('mobileAccessibility')}
                  onFocus={() => focusField(t('mobileNumber'))}
                />
                <Pressable
                  style={[styles.otpButton, (!mobileIsReady || otpSending) && styles.otpButtonDisabled]}
                  onPress={() => void handleGetLoginOtp()}
                  disabled={!mobileIsReady || otpSending}
                  accessibilityRole="button"
                  accessibilityLabel={t('getMobileOtpAccessibility')}
                  accessibilityState={{ disabled: !mobileIsReady || otpSending }}
                >
                  {otpSending ? (
                    <ActivityIndicator color={palette.inverseText} size="small" />
                  ) : (
                    <Text style={styles.otpButtonText} numberOfLines={1}>
                      {t('getOtp').toUpperCase()}
                    </Text>
                  )}
                </Pressable>
              </View>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('or').toUpperCase()}</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t('username').toUpperCase()}</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={username}
                  onChangeText={setUsername}
                  placeholder={t('usernamePlaceholder')}
                  placeholderTextColor={palette.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => focusField(t('username'))}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t('password').toUpperCase()}</Text>
                <View style={styles.passwordBox}>
                  <TextInput
                    style={styles.passwordInput}
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t('passwordPlaceholder')}
                    placeholderTextColor={palette.placeholder}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => focusField(t('password'), true)}
                  />
                  <PasswordVisibilityButton
                    style={styles.showButton}
                    visible={showPassword}
                    onPress={() => setShowPassword((visible) => !visible)}
                  />
                </View>
              </View>

              <Pressable
                style={styles.forgotButton}
                onPress={() => navigation.navigate('ForgotPassword')}
                accessibilityRole="button"
                accessibilityLabel={t('forgotPassword')}
              >
                <Text style={styles.linkText}>{t('forgotPassword')}</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.loginButton,
                  loading && styles.otpButtonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleLoginPress}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={t('login')}
              >
                <Text style={styles.loginButtonText}>
                  {loading ? t('loggingIn').toUpperCase() : t('login').toUpperCase()}
                </Text>
              </Pressable>

              <View style={styles.signUpArea}>
                <Text style={styles.newHere}>{t('newHere')}</Text>
                <Pressable
                  style={({ pressed }) => [styles.signUpButton, pressed && styles.invertedPressed]}
                  onPress={() => {
                    resetAllSignUp();
                    navigation.navigate('SignUp');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('signUp')}
                >
                  <Text style={styles.signUpButtonText}>{t('signUp').toUpperCase()}</Text>
                </Pressable>

                <View style={styles.helpRow}>
                  <Pressable
                    onPress={() => navigation.navigate('Help')}
                    accessibilityRole="button"
                    accessibilityLabel={t('ContactUs')}
                  >
                    <Text style={styles.linkText}>{t('ContactUs')}</Text>
                  </Pressable>
                  <Text style={styles.linkSeparator}>|</Text>
                  <Pressable
                    onPress={() => navigation.navigate('Terms')}
                    accessibilityRole="button"
                    accessibilityLabel={t('termsAndConditions')}
                  >
                    <Text style={styles.linkText}>{t('termsAndConditions')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>© {t('companyFooter')}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>


      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowLanguageModal(false)}>
          <Pressable style={styles.languageSheet} onPress={() => { }}>
            <Text style={styles.languageTitle}>{t('selectLanguage')}</Text>
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {LANGUAGES.map((language) => (
                <Pressable
                  key={language.code}
                  style={[styles.languageRow, lang === language.code && styles.languageRowActive]}
                  onPress={() => {
                    setLang(language.code);
                    setShowLanguageModal(false);
                  }}
                >
                  <Text style={styles.languageNative}>{language.abbreviation}</Text>
                  <Text style={styles.languageName}>{t(language.label)}</Text>
                  {lang === language.code ? <Text style={styles.languageTick}>✓</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};


const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PAGE_BACKGROUND,
  },
  keyboardArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  header: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: 'center',
  },
  headerInner: {
    width: '100%',
    maxWidth: 960,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerSpacer: {
    flex: 1,
  },
  headerLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 10,
  },
  languageButton: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: {
    color: '#111111',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  audioFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainBody: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
  },
  brandArea: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 28,
  },
  logoBox: {
    width: 153,
    height: 92,
    borderWidth: 3,
    borderColor: BLACK,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: WHITE,
    fontSize: 28,
    lineHeight: 29,
    fontWeight: '800',
    textAlign: 'center',
  },
  logoTextTelugu: {
    fontSize: 24,
    lineHeight: 33,
  },
  tagline: {
    marginTop: 10,
    color: BLACK,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  sectionLabel: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  mobileRow: {
    minHeight: 46,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  countryBox: {
    width: 46,
    borderRightWidth: 2,
    borderRightColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryText: {
    color: BLACK,
    fontSize: 13,
    fontWeight: '700',
  },
  mobileInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: BLACK,
    fontSize: 14,
    fontWeight: '600',
  },
  otpButton: {
    minWidth: 82,
    paddingHorizontal: 12,
    backgroundColor: BLACK,
    borderLeftWidth: 2,
    borderLeftColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpButtonDisabled: {
    backgroundColor: '#8A8A8A',
  },
  otpButtonText: {
    color: WHITE,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#CFCFCF',
  },
  dividerText: {
    color: BLACK,
    backgroundColor: PAGE_BACKGROUND,
    paddingHorizontal: 12,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    color: BLACK,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  fieldInput: {
    minHeight: 46,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: BLACK,
    fontSize: 14,
    fontWeight: '600',
  },
  passwordBox: {
    minHeight: 46,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: BLACK,
    fontSize: 14,
    fontWeight: '600',
  },
  showButton: {
    minHeight: 42,
    minWidth: 46,
    borderLeftWidth: 2,
    borderLeftColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotButton: {
    alignSelf: 'flex-start',
    marginTop: -2,
    marginBottom: 18,
    paddingVertical: 4,
  },
  linkText: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
    textDecorationStyle: 'solid',
  },
  loginButton: {
    minHeight: 46,
    backgroundColor: BLACK,
    borderWidth: 2,
    borderColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  loginButtonText: {
    color: WHITE,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
  },
  signUpArea: {
    alignItems: 'center',
    marginTop: 22,
  },
  newHere: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  signUpButton: {
    width: '100%',
    minHeight: 46,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  signUpButtonText: {
    color: BLACK,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
  },
  helpRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 14,
    rowGap: 8,
    marginTop: 18,
  },
  linkSeparator: {
    color: MUTED,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  invertedPressed: {
    backgroundColor: '#E5E5E5',
  },
  footer: {
    minHeight: 44,
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  footerText: {
    color: BLACK,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageSheet: {
    width: '88%',
    maxWidth: 340,
    maxHeight: '80%',
    backgroundColor: WHITE,
    borderWidth: 2,
    borderColor: BORDER,
    paddingVertical: 10,
  },
  languageTitle: {
    color: BLACK,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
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
  languageNative: {
    width: 58,
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
  },
  languageName: {
    flex: 1,
    color: '#444444',
    fontSize: 12,
  },
  languageTick: {
    color: BLACK,
    fontSize: 14,
    fontWeight: '800',
  },
});


export default LoginScreen;