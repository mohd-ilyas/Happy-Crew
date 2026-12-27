import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import {
  useAudio,
  useStepCompletionAudio,
  useStopAudioOnBlur,
} from '../../../context/AudioContext';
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
  const { lang, t } = useLang();
  const { palette } = useTheme();
  const { focusField, playRecording } = useAudio();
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
  const dlTrimmed = identity.drivingLicenseNumber.trim();
  const dlIsValid = dlTrimmed.length >= 6 && dlTrimmed.length <= 20;
  const hasAadhaarDocs = Boolean(documents.aadhaarFront) && Boolean(documents.aadhaarBack);
  const hasPanDocs = Boolean(documents.panFront) && Boolean(documents.panBack);
  const hasDlDocs =
    Boolean(documents.drivingLicenseFront) && Boolean(documents.drivingLicenseBack);
  const canContinueFromIdentityDetails =
    aadhaarIsValid && panIsValid && dlIsValid && hasAadhaarDocs && hasPanDocs && hasDlDocs;

  useStopAudioOnBlur();
  useStepCompletionAudio(canContinueFromIdentityDetails, 'step2.completed');

  const handleContinue = async () => {
    if (saving) return;
    if (!canContinueFromIdentityDetails) {
      const missed: string[] = [];
      if (!aadhaarIsValid) missed.push('12-digit Aadhaar Number');
      if (!documents.aadhaarFront) missed.push('Aadhaar Front Upload');
      if (!documents.aadhaarBack) missed.push('Aadhaar Back Upload');
      if (!panIsValid) missed.push('Valid PAN Number (e.g. ABCDE1234F)');
      if (!documents.panFront) missed.push('PAN Front Upload');
      if (!documents.panBack) missed.push('PAN Back Upload');
      if (!dlIsValid) {
        missed.push(
          dlTrimmed.length > 20
            ? 'Driving License Number (max 20 characters)'
            : 'Driving License Number (min 6 characters)',
        );
      }
      if (!documents.drivingLicenseFront) missed.push('Driving License Front Upload');
      if (!documents.drivingLicenseBack) missed.push('Driving License Back Upload');
      const msg = `Please complete all mandatory fields & uploads:\n• ${missed.join('\n• ')}`;
      setSubmitError(msg);
      showAlert('Missing Details', msg);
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
          onFocus={() => {
            if (lang === 'te') focusField(t('aadhaarNumber'), false, 'step2.aadhaar');
          }}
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
          onFocus={() => {
            if (lang === 'te') focusField(t('panNumber'), false, 'step2.pan');
          }}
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
          maxLength={20}
          autoCapitalize="characters"
          onFocus={() => {
            if (lang === 'te') focusField(t('drivingLicenseNumber'), false, 'step2.dl');
          }}
        />
        {dlTrimmed.length >= 20 ? (
          <Text style={[styles.infoText, { marginTop: -6, marginBottom: 8 }]}>
            Maximum 20 characters allowed for Driving License Number.
          </Text>
        ) : null}
        <Text style={styles.fieldLabel}>{`${t('drivingLicenseUpload').toUpperCase()} *`}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('drivingLicenseFront', 'front', 'drivingLicenseFrontUpload')}
          {renderCameraPicker('drivingLicenseBack', 'backSide', 'drivingLicenseBackUpload')}
        </View>
        <View style={styles.optionalUploadLabel}>
          <Text style={styles.fieldLabel}>{t('fitnessCertificateUpload').toUpperCase()}</Text>
          <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
        </View>
        {renderDocumentPicker('fitnessCertificate', 'fitnessCertificateUpload', false, undefined, {
          allowFileOrCamera: true,
          onBeforePress: () => {
            if (lang === 'te') playRecording('step2.fitnessCertificate');
          },
        })}
        <View style={styles.optionalUploadLabel}>
          <Text style={styles.fieldLabel}>{t('policeNocUpload').toUpperCase()}</Text>
          <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
        </View>
        {renderDocumentPicker('policeNoc', 'policeNocUpload', false, undefined, {
          allowFileOrCamera: true,
          onBeforePress: () => {
            if (lang === 'te') playRecording('step2.policeNoc');
          },
        })}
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