import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
import { PasswordVisibilityButton } from '../../../components/icons/HeaderIcons';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { TranslationKey } from '../../../localization';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { calculatePasswordStrength } from '../components/signUpShared';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'ResetPassword'>;
type Route = RouteProp<AuthStackParamList, 'ResetPassword'>;

const ResetPasswordScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { t } = useLang();
  const { palette } = useTheme();
  const s = useThemedStyles(baseStyles);

  const channel = route.params?.channel;
  const contact = route.params?.contact;
  const resetToken = route.params?.resetToken;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    if (!channel || !contact || !resetToken) {
      navigation.reset({ index: 0, routes: [{ name: 'ForgotPassword' }] });
    }
  }, [channel, contact, resetToken, navigation]);

  if (!channel || !contact || !resetToken) {
    return null;
  }

  const strength = calculatePasswordStrength(newPassword);
  const strengthKey: TranslationKey = (
    [
      'passwordStrengthEnter',
      'passwordStrengthVeryWeak',
      'passwordStrengthWeak',
      'passwordStrengthStrong',
      'passwordStrengthVeryStrong',
    ] as const
  )[strength];

  const handleUpdatePassword = async () => {
    if (updating) return;
    setError('');

    if (newPassword.length < 6) {
      setError(t('validationPasswordMin'));
      return;
    }
    if (newPassword.length > 72) {
      setError('Password must be at most 72 characters');
      return;
    }
    if (!confirmPassword) {
      setError(t('validationConfirmPassword'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('validationPasswordMismatch'));
      return;
    }

    setUpdating(true);
    try {
      await apiRequest<{ updated: boolean }>('/api/auth/password-reset/complete', {
        method: 'POST',
        body: {
          channel,
          contact,
          resetToken,
          newPassword,
        },
      });
      setShowSuccessModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setUpdating(false);
    }
  };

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

        <Text style={s.title}>{t('setNewPasswordTitle')}</Text>
        <Text style={s.subtitle}>
          {t('setNewPasswordSubtitle')}
        </Text>

        <View style={s.fieldGroup}>
          <Text style={s.label}>{`${t('newPasswordLabel').toUpperCase()} *`}</Text>
          <View style={s.passwordBox}>
            <TextInput
              style={s.passwordInput}
              value={newPassword}
              onChangeText={(value) => {
                setNewPassword(value);
                setError('');
              }}
              placeholder={t('enterPassword')}
              placeholderTextColor={palette.placeholder}
              secureTextEntry={!showNewPassword}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PasswordVisibilityButton
              visible={showNewPassword}
              onPress={() => setShowNewPassword((v) => !v)}
            />
          </View>
          <View style={s.strengthBars}>
            {[1, 2, 3, 4].map((segment) => (
              <View
                key={segment}
                style={[s.strengthBar, strength >= segment && s.strengthBarActive]}
              />
            ))}
          </View>
          {newPassword ? (
            <Text style={s.strengthText}>
              {t('passwordStrengthLabel')}: {t(strengthKey)}
            </Text>
          ) : null}
        </View>

        <View style={s.fieldGroup}>
          <Text style={s.label}>{`${t('confirmNewPasswordLabel').toUpperCase()} *`}</Text>
          <View style={s.passwordBox}>
            <TextInput
              style={s.passwordInput}
              value={confirmPassword}
              onChangeText={(value) => {
                setConfirmPassword(value);
                setError('');
              }}
              placeholder={t('reenterPassword')}
              placeholderTextColor={palette.placeholder}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PasswordVisibilityButton
              visible={showConfirmPassword}
              onPress={() => setShowConfirmPassword((v) => !v)}
            />
          </View>
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        <Pressable
          style={[s.submitBtn, updating && s.submitBtnDisabled]}
          onPress={() => void handleUpdatePassword()}
          disabled={updating}
          accessibilityRole="button"
          accessibilityLabel="Update Password"
          accessibilityState={{ disabled: updating }}
        >
          {updating ? (
            <ActivityIndicator color={palette.inverseText} />
          ) : (
            <Text style={s.submitBtnText}>{t('updatePasswordButton').toUpperCase()}</Text>
          )}
        </Pressable>
      </ScrollView>

      <Modal visible={showSuccessModal} transparent animationType="fade">
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>{t('passwordUpdatedTitle')}</Text>
            <Text style={s.modalBody}>
              {t('passwordUpdatedBody')}
            </Text>
            <Pressable
              style={s.submitBtn}
              onPress={() => {
                setShowSuccessModal(false);
                navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
              }}
              accessibilityRole="button"
              accessibilityLabel={t('continueToLogin')}
            >
              <Text style={s.submitBtnText}>{t('continueToLogin').toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollView: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  backBtn: { marginBottom: 24 },
  backText: { fontSize: 13, color: '#000000', fontWeight: '600' },
  title: { fontSize: 24, fontWeight: '800', color: '#000000', marginBottom: 8 },
  subtitle: { fontSize: 13, color: '#555555', lineHeight: 20, marginBottom: 24 },
  fieldGroup: { marginBottom: 18 },
  label: { fontSize: 11, fontWeight: '700', color: '#000000', marginBottom: 6, letterSpacing: 0.4 },
  passwordBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#000000',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: '#FFFFFF',
  },
  passwordInput: { flex: 1, fontSize: 15, color: '#000000' },
  strengthBars: { flexDirection: 'row', gap: 6, marginTop: 8 },
  strengthBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#E5E5E5' },
  strengthBarActive: { backgroundColor: '#166534' },
  strengthText: { fontSize: 11, color: '#555555', marginTop: 4 },
  error: { fontSize: 12, color: '#DC2626', marginBottom: 12 },
  submitBtn: {
    height: 50,
    backgroundColor: '#000000',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitBtnDisabled: { backgroundColor: '#888888' },
  submitBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000000',
    padding: 22,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#000000', marginBottom: 10 },
  modalBody: { fontSize: 13, color: '#444444', lineHeight: 20, marginBottom: 18 },
});

export default ResetPasswordScreen;
