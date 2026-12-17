import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, showAlert, uploadSelectedDocuments } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import {
  formatAadhaarInput,
  formatPanInput,
  FormField,
  RegistrationDocumentField,
  signUpStyles,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'PersonalKycView'>;

const EyeIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12} r={2.8} stroke={color} strokeWidth={1.8} />
  </Svg>
);

const PersonalKycViewScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const localStyles = useThemedStyles(extraStyles);
  const {
    identity,
    setIdentity,
    documents,
    renderCameraPicker,
    renderDocumentPicker,
    openDocumentPreview,
  } = useSignUp();

  const [loading, setLoading] = useState(true);
  const [hasSavedKyc, setHasSavedKyc] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const token = await requireSessionToken();
          const { driver } = await apiRequest<{
            driver: {
              kyc: {
                aadhaarNumber: string;
                panNumber: string;
                drivingLicenseNumber: string;
              } | null;
              documents: { field: string; fileName: string }[];
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          const docMap: Record<string, string> = {};
          for (const d of driver.documents) {
            docMap[d.field] = d.fileName;
          }
          setUploadedDocs(docMap);

          if (driver.kyc) {
            setHasSavedKyc(true);
            setIdentity({
              aadhaarNumber: driver.kyc.aadhaarNumber,
              panNumber: driver.kyc.panNumber,
              drivingLicenseNumber: driver.kyc.drivingLicenseNumber,
            });
          } else {
            setHasSavedKyc(false);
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
    }, [setIdentity]),
  );

  const handleViewRemoteDoc = async (apiField: string, title: string) => {
    if (!uploadedDocs[apiField]) {
      showAlert('Not Uploaded', `${title} has not been uploaded yet.`);
      return;
    }
    try {
      const token = await requireSessionToken();
      const res = await apiRequest<{ viewUrl: string }>(
        `/api/documents/${encodeURIComponent(apiField)}/view-url`,
        { token },
      );
      openDocumentPreview(res.viewUrl, title);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Document not uploaded');
    }
  };

  const aadhaarIsValid = /^\d{12}$/.test(identity.aadhaarNumber.replace(/\D/g, ''));
  const panIsValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(identity.panNumber);
  const dlIsValid = identity.drivingLicenseNumber.trim().length >= 6;
  const canSave = !hasSavedKyc && aadhaarIsValid && panIsValid && dlIsValid;

  const handleSave = async () => {
    if (saving) return;
    if (!canSave) {
      const missed: string[] = [];
      if (!aadhaarIsValid) missed.push('12-digit Aadhaar Number');
      if (!panIsValid) missed.push('Valid PAN Number');
      if (!dlIsValid) missed.push('Driving License Number');
      showAlert('Missing Details', `Please check:\n• ${missed.join('\n• ')}`);
      return;
    }

    setErrorMessage('');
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
        ] as RegistrationDocumentField[],
        token,
      );
      await apiRequest('/api/drivers/kyc', {
        method: 'PUT',
        token,
        body: identity,
      });
      navigation.goBack();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save KYC details');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOptionalDocs = async () => {
    if (saving) return;
    if (!documents.fitnessCertificate && !documents.policeNoc) {
      showAlert('Select Document', 'Please upload Fitness Certificate or Police NOC to save.');
      return;
    }
    setErrorMessage('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await uploadSelectedDocuments(
        documents,
        ['fitnessCertificate', 'policeNoc'],
        token,
      );
      showAlert('Success', 'Certificates saved successfully.');
      navigation.goBack();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save certificates');
    } finally {
      setSaving(false);
    }
  };

  const renderReadOnlyDualRow = (
    title: string,
    leftApiField: string,
    rightApiField: string,
  ) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{title.toUpperCase()}</Text>
      <View style={styles.cameraUploadRow}>
        {[
          { apiField: leftApiField, label: 'Front' },
          { apiField: rightApiField, label: 'Back' },
        ].map((side) => {
          const uploadedName = uploadedDocs[side.apiField];
          return (
            <View
              key={side.apiField}
              style={[localStyles.readOnlyDocBox, { borderColor: palette.border, backgroundColor: palette.surface }]}
            >
              <Text
                style={[
                  localStyles.readOnlyDocText,
                  { color: uploadedName ? palette.text : palette.mutedText },
                ]}
                numberOfLines={1}
              >
                {uploadedName || side.label}
              </Text>
              <Pressable
                style={[localStyles.eyeButton, { borderLeftColor: palette.border }]}
                onPress={() => void handleViewRemoteDoc(side.apiField, `${title} (${side.label})`)}
                accessibilityRole="button"
                accessibilityLabel={`View ${title} ${side.label}`}
              >
                <EyeIcon color={palette.text} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );


  return (
    <ScreenContainer style={styles.screen}>
      <ScrollView contentContainerStyle={localStyles.container} showsVerticalScrollIndicator={false}>
        <View style={localStyles.header}>
          <BackButton onPress={() => navigation.goBack()} accessibilityLabel="Back" />
          <Text style={[localStyles.title, { color: palette.text }]}>Personal KYC</Text>
          <View style={localStyles.spacer} />
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : (
          <View style={styles.form}>
            <FormField
              label={`${t('aadhaarNumber')} *`}
              value={identity.aadhaarNumber}
              editable={!hasSavedKyc}
              onChangeText={(v) =>
                setIdentity((c) => ({ ...c, aadhaarNumber: formatAadhaarInput(v) }))
              }
              placeholder="Not provided"
              keyboardType="number-pad"
            />

            {hasSavedKyc ? (
              renderReadOnlyDualRow('Aadhaar Card Upload', 'aadhaar_front', 'aadhaar_back')
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('aadhaarUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('aadhaarFront', 'front', 'aadhaarFrontUpload')}
                  {renderCameraPicker('aadhaarBack', 'backSide', 'aadhaarBackUpload')}
                </View>
              </>
            )}

            <FormField
              label={`${t('panNumber')} *`}
              value={identity.panNumber}
              editable={!hasSavedKyc}
              onChangeText={(v) => setIdentity((c) => ({ ...c, panNumber: formatPanInput(v) }))}
              placeholder="Not provided"
              autoCapitalize="characters"
            />

            {hasSavedKyc ? (
              renderReadOnlyDualRow('PAN Card Upload', 'pan_front', 'pan_back')
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('panUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('panFront', 'front', 'panFrontUpload')}
                  {renderCameraPicker('panBack', 'backSide', 'panBackUpload')}
                </View>
              </>
            )}

            <FormField
              label={`${t('drivingLicenseNumber')} *`}
              value={identity.drivingLicenseNumber}
              editable={!hasSavedKyc}
              onChangeText={(v) =>
                setIdentity((c) => ({ ...c, drivingLicenseNumber: v.toUpperCase() }))
              }
              placeholder="Not provided"
              autoCapitalize="characters"
            />

            {hasSavedKyc ? (
              <>
                {renderReadOnlyDualRow('DL Upload', 'driving_license_front', 'driving_license_back')}
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('fitnessCertificateUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('fitnessCertificate', 'fitnessCertificateUpload', false)}
                {uploadedDocs.fitness_certificate && !documents.fitnessCertificate ? (
                  <Pressable
                    style={{ marginBottom: 10 }}
                    onPress={() => void handleViewRemoteDoc('fitness_certificate', 'Fitness Certificate')}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.infoText, { textDecorationLine: 'underline' }]}>
                      View saved: {uploadedDocs.fitness_certificate}
                    </Text>
                  </Pressable>
                ) : null}
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('policeNocUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('policeNoc', 'policeNocUpload', false)}
                {uploadedDocs.police_noc && !documents.policeNoc ? (
                  <Pressable
                    style={{ marginBottom: 10 }}
                    onPress={() => void handleViewRemoteDoc('police_noc', 'Police NOC Certificate')}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.infoText, { textDecorationLine: 'underline' }]}>
                      View saved: {uploadedDocs.police_noc}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <>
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
              </>
            )}

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            <Pressable
              style={({ pressed }) => [
                styles.continueButton,
                saving && styles.continueButtonDisabled,
                pressed && styles.pressed,
              ]}
              onPress={hasSavedKyc ? handleSaveOptionalDocs : handleSave}
              disabled={saving}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.continueButtonText}>
                  {hasSavedKyc ? 'SAVE CERTIFICATES' : 'SAVE KYC'}
                </Text>
              )}
            </Pressable>
          </View>
        )}
      </ScrollView>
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
  readOnlyDocBox: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  readOnlyDocText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    paddingHorizontal: 8,
  },
  eyeButton: {
    width: 42,
    height: 40,
    borderLeftWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PersonalKycViewScreen;
