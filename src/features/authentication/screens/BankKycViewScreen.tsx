import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, showAlert } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankKycView'>;

const BankKycViewScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const localStyles = useThemedStyles(extraStyles);
  const { bank, setBank } = useSignUp();

  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const token = await requireSessionToken();
          const { driver } = await apiRequest<{
            driver: {
              bank: {
                upiId: string | null;
                accountHolderName: string;
                accountNumber: string;
                ifscCode: string;
                bankName: string;
                branchName: string | null;
                locked?: boolean;
              } | null;
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          if (driver.bank) {
            setSubmitted(Boolean(driver.bank.locked));
            setBank({
              upiId: driver.bank.upiId ?? '',
              bankAccountHolderName: driver.bank.accountHolderName,
              accountNumber: driver.bank.accountNumber,
              ifscCode: driver.bank.ifscCode,
              bankName: driver.bank.bankName,
              branchName: driver.bank.branchName ?? '',
            });
          }
        } catch {
          // Keep current state
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [setBank]),
  );

  const updateBank = (field: keyof BankValues, value: string) => {
    setBank((current) => ({ ...current, [field]: value }));
    setErrorMessage('');
  };

  const ifscIsValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifscCode.trim());
  const canSave =
    !submitted &&
    Object.values(bank).every((v) => v.trim().length > 0) &&
    ifscIsValid;

  const handleSave = async () => {
    if (saving || submitted) return;
    if (!canSave) {
      const missed: string[] = [];
      if (!bank.upiId.trim()) missed.push('UPI ID');
      if (!bank.bankAccountHolderName.trim()) missed.push('Bank Holder Name');
      if (!bank.accountNumber.trim()) missed.push('Account Number');
      if (!ifscIsValid) missed.push('Valid IFSC Code (e.g. SBIN0001234)');
      if (!bank.bankName.trim()) missed.push('Bank Name');
      if (!bank.branchName.trim()) missed.push('Branch Name');
      showAlert('Missing Details', `Please check:\n• ${missed.join('\n• ')}`);
      return;
    }

    setErrorMessage('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await apiRequest('/api/drivers/bank', {
        method: 'PUT',
        token,
        body: { ...bank, lockAfterSubmit: true },
      });
      setSubmitted(true);
      setShowSuccessModal(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save bank details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer style={styles.screen}>
      <ScrollView contentContainerStyle={localStyles.container} showsVerticalScrollIndicator={false}>
        <View style={localStyles.header}>
          <BackButton onPress={() => navigation.goBack()} accessibilityLabel="Back" />
          <Text style={[localStyles.title, { color: palette.text }]}>Bank Account KYC</Text>
          <View style={localStyles.spacer} />
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : (
          <View style={styles.form}>
            <FormField
              label={`${t('upiId')} (${t('forPayout')}) *`}
              value={bank.upiId}
              editable={!submitted}
              onChangeText={(v) => updateBank('upiId', v)}
              placeholder={t('upiId')}
              autoCapitalize="none"
            />
            <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
            <FormField
              label={`${t('bankAccountHolderName')} *`}
              value={bank.bankAccountHolderName}
              editable={!submitted}
              onChangeText={(v) => updateBank('bankAccountHolderName', v.replace(/[0-9]/g, ''))}
              placeholder={t('bankAccountHolderName')}
              autoCapitalize="words"
            />
            <FormField
              label={`${t('accountNumber')} *`}
              value={bank.accountNumber}
              editable={!submitted}
              onChangeText={(v) => updateBank('accountNumber', v.replace(/\D/g, ''))}
              placeholder={t('accountNumber')}
              keyboardType="number-pad"
            />
            <FormField
              label={`${t('ifscCode')} *`}
              value={bank.ifscCode}
              editable={!submitted}
              onChangeText={(v) =>
                updateBank('ifscCode', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))
              }
              placeholder="e.g. SBIN0001234"
              autoCapitalize="characters"
              maxLength={11}
            />
            <FormField
              label={`${t('bankName')} *`}
              value={bank.bankName}
              editable={!submitted}
              onChangeText={(v) => updateBank('bankName', v.replace(/[0-9]/g, ''))}
              placeholder={t('bankName')}
            />
            <FormField
              label={`${t('branchName')} *`}
              value={bank.branchName}
              editable={!submitted}
              onChangeText={(v) => updateBank('branchName', v.replace(/[0-9]/g, ''))}
              placeholder={t('branchName')}
            />

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            {!submitted ? (
              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  saving && styles.continueButtonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSave}
                disabled={saving}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.continueButtonText}>SAVE BANK KYC</Text>
                )}
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSuccessModal(false)}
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
              Submitted!
            </Text>
            <Text
              style={[
                styles.infoText,
                { textAlign: 'center', lineHeight: 20, marginBottom: 22 },
              ]}
            >
              Your Bank Account KYC details have been submitted successfully and saved.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.continueButton,
                { borderRadius: 8, marginTop: 0 },
                pressed && styles.pressed,
              ]}
              onPress={() => setShowSuccessModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const extraStyles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
  },
  spacer: {
    width: 36,
  },
});

export default BankKycViewScreen;
