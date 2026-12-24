import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useAudio, useTeluguLandingAudio } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken, showAlert, uploadSelectedDocuments } from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import { useOnboardingDraftAutosave } from '../components/useOnboardingDraftAutosave';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankDetails'>;

const BankDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { lang, t } = useLang();
  const { palette } = useTheme();
  const { focusField } = useAudio();
  const styles = useThemedStyles(signUpStyles);
  const { bank, setBank, documents, renderDocumentPicker } = useSignUp();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useTeluguLandingAudio('step3.landing');

  useOnboardingDraftAutosave(3, {
    upiId: bank.upiId,
    bankAccountHolderName: bank.bankAccountHolderName,
    accountNumber: bank.accountNumber,
    ifscCode: bank.ifscCode,
    bankName: bank.bankName,
    branchName: bank.branchName,
  });

  const updateBank = (field: keyof BankValues, value: string) => {
    setBank((current) => ({ ...current, [field]: value }));
    setSubmitError('');
  };

  const ifscIsValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifscCode.trim());
  const canContinueFromBankDetails =
    Object.values(bank).every((value) => value.trim().length > 0) &&
    ifscIsValid &&
    Boolean(documents.profilePhoto);

  const handleContinue = async () => {
    if (saving) return;
    if (!canContinueFromBankDetails) {
      const missed: string[] = [];
      if (!documents.profilePhoto) missed.push('Profile Photo');
      if (!bank.upiId.trim()) missed.push('UPI ID');
      if (!bank.bankAccountHolderName.trim()) missed.push('Bank Account Holder Name');
      if (!bank.accountNumber.trim()) missed.push('Account Number');
      if (!ifscIsValid) missed.push('Valid IFSC Code (e.g. SBIN0001234)');
      if (!bank.bankName.trim()) missed.push('Bank Name');
      if (!bank.branchName.trim()) missed.push('Branch Name');
      showAlert('Missing Details', `Please check:\n• ${missed.join('\n• ')}`);
      return;
    }
    setSubmitError('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await uploadSelectedDocuments(documents, ['profilePhoto'], token);
      await apiRequest('/api/drivers/bank', {
        method: 'PUT',
        token,
        body: bank,
      });
      navigation.navigate('ServiceSelection');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save bank details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SignUpShell step={3}>
      <View style={styles.form}>
        <Text style={styles.fieldLabel}>{`${t('profilePhotoLiveImage').toUpperCase()} *`}</Text>
        {renderDocumentPicker('profilePhoto', 'profilePhotoLiveImage', false)}
        <FormField
          label={`${t('upiId')} (${t('forPayout')}) *`}
          value={bank.upiId}
          onChangeText={(value) => updateBank('upiId', value)}
          placeholder={t('upiId')}
          autoCapitalize="none"
          onFocus={() => {
            if (lang === 'te') focusField(t('upiId'), false, 'step3.upiId');
          }}
        />
        <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
        <FormField
          label={`${t('bankName')} *`}
          value={bank.bankName}
          onChangeText={(value) => updateBank('bankName', value)}
          placeholder={t('bankName')}
          onFocus={() => {
            if (lang === 'te') focusField(t('bankName'), false, 'step3.bankName');
          }}
        />
        <FormField
          label={`${t('bankAccountHolderName')} *`}
          value={bank.bankAccountHolderName}
          onChangeText={(value) => updateBank('bankAccountHolderName', value.replace(/[0-9]/g, ''))}
          placeholder={t('bankAccountHolderName')}
          autoCapitalize="words"
          onFocus={() => {
            if (lang === 'te') focusField(t('bankAccountHolderName'), false, 'step3.accountHolderName');
          }}
        />
        <FormField
          label={`${t('accountNumber')} *`}
          value={bank.accountNumber}
          onChangeText={(value) => updateBank('accountNumber', value.replace(/\D/g, ''))}
          placeholder={t('accountNumber')}
          keyboardType="number-pad"
          onFocus={() => {
            if (lang === 'te') focusField(t('accountNumber'), false, 'step3.accountNumber');
          }}
        />
        <FormField
          label={`${t('ifscCode')} *`}
          value={bank.ifscCode}
          onChangeText={(value) => updateBank('ifscCode', value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
          placeholder={t('ifscPlaceholder')}
          autoCapitalize="characters"
          maxLength={11}
          onFocus={() => {
            if (lang === 'te') focusField(t('ifscCode'), false, 'step3.ifscCode');
          }}
          error={
            bank.ifscCode.length > 0 && !ifscIsValid
              ? t('ifscInvalidError')
              : undefined
          }
        />
        <Text style={styles.otpNotice}>
          {t('ifscFormatHint')}
        </Text>
        <FormField
          label={`${t('branchName')} *`}
          value={bank.branchName}
          onChangeText={(value) => updateBank('branchName', value.replace(/[0-9]/g, ''))}
          placeholder={t('branchName')}
          onFocus={() => {
            if (lang === 'te') focusField(t('branchName'), false, 'step3.branchName');
          }}
        />
        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (!canContinueFromBankDetails || saving) && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleContinue}
          disabled={saving}
          accessibilityRole="button"
          accessibilityState={{ disabled: saving }}
        >
          {saving ? (
            <ActivityIndicator color={palette.inverseText} />
          ) : (
            <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
          )}
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default BankDetailsScreen;