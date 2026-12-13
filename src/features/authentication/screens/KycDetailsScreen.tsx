import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { SignUpShell } from '../components/SignUpShell';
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
  const styles = useThemedStyles(signUpStyles);
  const {
    identity,
    setIdentity,
    cameraError,
    renderCameraPicker,
    renderDocumentPicker,
  } = useSignUp();

  const updateIdentity = (field: keyof IdentityValues, value: string) => {
    setIdentity((current) => ({ ...current, [field]: value }));
  };

  const aadhaarIsValid = /^\d{12}$/.test(identity.aadhaarNumber.replace(/\D/g, ''));
  const panIsValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(identity.panNumber);
  const canContinueFromIdentityDetails = aadhaarIsValid && panIsValid;

  return (
    <SignUpShell step={2}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('identityDetails')}</Text>
        <FormField
          label={t('aadhaarNumber')}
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
        <Text style={styles.fieldLabel}>{t('aadhaarUpload').toUpperCase()}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('aadhaarFront', 'front', 'aadhaarFrontUpload')}
          {renderCameraPicker('aadhaarBack', 'backSide', 'aadhaarBackUpload')}
        </View>
        <FormField
          label={t('panNumber')}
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
        <Text style={styles.fieldLabel}>{t('panUpload').toUpperCase()}</Text>
        <View style={styles.cameraUploadRow}>
          {renderCameraPicker('panFront', 'front', 'panFrontUpload')}
          {renderCameraPicker('panBack', 'backSide', 'panBackUpload')}
        </View>
        {cameraError ? <Text style={styles.errorText}>{t(cameraError)}</Text> : null}
        <FormField
          label={t('drivingLicenseNumber')}
          value={identity.drivingLicenseNumber}
          onChangeText={(value) => updateIdentity('drivingLicenseNumber', value.toUpperCase())}
          placeholder={t('drivingLicenseNumber')}
          autoCapitalize="characters"
        />
        <Text style={styles.fieldLabel}>{t('drivingLicenseUpload').toUpperCase()}</Text>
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
        <Text style={styles.otpNotice}>{t('documentUploadNotice')}</Text>
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            !canContinueFromIdentityDetails && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={() => navigation.navigate('BankDetails')}
          disabled={!canContinueFromIdentityDetails}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinueFromIdentityDetails }}
        >
          <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default KycDetailsScreen;