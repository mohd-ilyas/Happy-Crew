import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken, uploadSelectedDocuments } from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankDetails'>;

const BankDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const { bank, setBank, documents, renderDocumentPicker } = useSignUp();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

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
    if (saving || !canContinueFromBankDetails) return;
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
        />
        <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
        <FormField
          label={`${t('bankName')} *`}
          value={bank.bankName}
          onChangeText={(value) => updateBank('bankName', value)}
          placeholder={t('bankName')}
        />
        <FormField
          label={`${t('bankAccountHolderName')} *`}
          value={bank.bankAccountHolderName}
          onChangeText={(value) => updateBank('bankAccountHolderName', value)}
          placeholder={t('bankAccountHolderName')}
          autoCapitalize="words"
        />
        <FormField
          label={`${t('accountNumber')} *`}
          value={bank.accountNumber}
          onChangeText={(value) => updateBank('accountNumber', value.replace(/\D/g, ''))}
          placeholder={t('accountNumber')}
          keyboardType="number-pad"
        />
        <FormField
          label={`${t('ifscCode')} *`}
          value={bank.ifscCode}
          onChangeText={(value) => updateBank('ifscCode', value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
          placeholder="e.g. SBIN0001234"
          autoCapitalize="characters"
          maxLength={11}
          error={
            bank.ifscCode.length > 0 && !ifscIsValid
              ? 'Invalid IFSC format. Example: SBIN0001234'
              : undefined
          }
        />
        <Text style={styles.otpNotice}>
          IFSC format: e.g. SBIN0001234 (4 letters + 0 + 6 alphanumeric characters)
        </Text>
        <FormField
          label={`${t('branchName')} *`}
          value={bank.branchName}
          onChangeText={(value) => updateBank('branchName', value)}
          placeholder={t('branchName')}
        />
        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (!canContinueFromBankDetails || saving) && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleContinue}
          disabled={!canContinueFromBankDetails || saving}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinueFromBankDetails || saving }}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
          )}
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default BankDetailsScreen;