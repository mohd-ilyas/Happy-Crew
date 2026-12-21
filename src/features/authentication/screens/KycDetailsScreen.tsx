import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken, showAlert, uploadSelectedDocuments } from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import { useOnboardingDraftAutosave } from '../components/useOnboardingDraftAutosave';
import {
  formatAadhaarInput,
  formatPanInput,
  FormField,
  IdentityValues,
  signUpStyles,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'KycDetails'>;

const KycDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const {
    identity,
    setIdentity,
    documents,
    cameraError,
    renderCameraPicker,
    renderDocumentPicker,
  } = useSignUp();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useOnboardingDraftAutosave(2, {
    aadhaarNumber: identity.aadhaarNumber,
    panNumber: identity.panNumber,
    drivingLicenseNumber: identity.drivingLicenseNumber,
  });

  const updateIdentity = (field: keyof IdentityValues, value: string) => {
    setIdentity((current) => ({ ...current, [field]: value }));
    setSubmitError('');
  };

  const aadhaarIsValid = /^\d{12}$/.test(identity.aadhaarNumber.replace(/\D/g, ''));
  const panIsValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(identity.panNumber);
  const dlIsValid = identity.drivingLicenseNumber.trim().length >= 6;
  const canContinueFromIdentityDetails = aadhaarIsValid && panIsValid && dlIsValid;

  const handleContinue = async () => {
    if (saving) return;
    if (!canContinueFromIdentityDetails) {
      const missed: string[] = [];
      if (!aadhaarIsValid) missed.push('12-digit Aadhaar Number');
      if (!panIsValid) missed.push('Valid PAN Number (e.g. ABCDE1234F)');
      if (!dlIsValid) missed.push('Driving License Number (min 6 characters)');
      showAlert('Missing Details', `Please check:\n• ${missed.join('\n• ')}`);
      return;
    }
    setSubmitError('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await uploadSelectedDocuments(
        documents,
        [
          'aadhaarFront',
          'aadhaarBack',
          'panFront',
          'panBack',
          'drivingLicenseFront',
          'drivingLicenseBack',
          'fitnessCertificate',
          'policeNoc',
        ],
        token,
      );
      await apiRequest('/api/drivers/kyc', {
        method: 'PUT',
        token,
        body: {
          aadhaarNumber: identity.aadhaarNumber,
          panNumber: identity.panNumber,
          drivingLicenseNumber: identity.drivingLicenseNumber,
        },
      });
      navigation.navigate('BankDetails');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save KYC details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SignUpShell step={2}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('identityDetails')}</Text>
        <FormField
          label={`${t('aadhaarNumber')} *`}
          value={identity.aadhaarNumber}
          onChangeText={(value) => updateIdentity('aadhaarNumber', formatAadhaarInput(value))}
          placeholder={t('aadhaarNumberPlaceholder')}
          keyboardType="number-pad"
          maxLength={14}
          error={
            identity.aadhaarNumber && !aadhaarIsValid
              ? t('validationAadhaarFormat')
              : undefined
          }
        />
        <Text style={styles.fieldLabel}>{`${t('aadhaarUpload').toUpperCase()} *`}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('aadhaarFront', 'front', 'aadhaarFrontUpload')}
          {renderCameraPicker('aadhaarBack', 'backSide', 'aadhaarBackUpload')}
        </View>
        <FormField
          label={`${t('panNumber')} *`}
          value={identity.panNumber}
          onChangeText={(value) => updateIdentity('panNumber', formatPanInput(value))}
          placeholder={t('panNumberPlaceholder')}
          autoCapitalize="characters"
          maxLength={10}
          error={
            identity.panNumber && !panIsValid
              ? t('validationPanFormat')
              : undefined
          }
        />
        <Text style={styles.fieldLabel}>{`${t('panUpload').toUpperCase()} *`}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('panFront', 'front', 'panFrontUpload')}
          {renderCameraPicker('panBack', 'backSide', 'panBackUpload')}
        </View>
        {cameraError ? <Text style={styles.errorText}>{t(cameraError)}</Text> : null}
        <FormField
          label={`${t('drivingLicenseNumber')} *`}
          value={identity.drivingLicenseNumber}
          onChangeText={(value) => updateIdentity('drivingLicenseNumber', value.toUpperCase())}
          placeholder={t('drivingLicenseNumber')}
          autoCapitalize="characters"
        />
        <Text style={styles.fieldLabel}>{`${t('drivingLicenseUpload').toUpperCase()} *`}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('drivingLicenseFront', 'front', 'drivingLicenseFrontUpload')}
          {renderCameraPicker('drivingLicenseBack', 'backSide', 'drivingLicenseBackUpload')}
        </View>
        <View style={styles.optionalUploadLabel}>
          <Text style={styles.fieldLabel}>{t('fitnessCertificateUpload').toUpperCase()}</Text>
          <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
        </View>
        {renderDocumentPicker('fitnessCertificate', 'fitnessCertificateUpload', false)}
        <View style={styles.optionalUploadLabel}>
          <Text style={styles.fieldLabel}>{t('policeNocUpload').toUpperCase()}</Text>
          <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
        </View>
        {renderDocumentPicker('policeNoc', 'policeNocUpload', false)}
        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (!canContinueFromIdentityDetails || saving) && styles.continueButtonDisabled,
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

export default KycDetailsScreen;