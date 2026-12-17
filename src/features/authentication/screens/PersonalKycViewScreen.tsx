import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useSignUp } from '../../../context/SignUpContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, uploadSelectedDocuments } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import {
  formatAadhaarInput,
  formatPanInput,
  FormField,
  RegistrationDocumentField,
  signUpStyles,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'PersonalKycView'>;

const KYC_DOC_ROWS: {
  label: string;
  items: { field: RegistrationDocumentField; apiField: string; label: string }[];
}[] = [
  {
    label: 'Aadhaar Card Upload',
    items: [
      { field: 'aadhaarFront', apiField: 'aadhaar_front', label: 'Front' },
      { field: 'aadhaarBack', apiField: 'aadhaar_back', label: 'Back' },
    ],
  },
  {
    label: 'PAN Card Upload',
    items: [
      { field: 'panFront', apiField: 'pan_front', label: 'Front' },
      { field: 'panBack', apiField: 'pan_back', label: 'Back' },
    ],
  },
  {
    label: 'DL Upload',
    items: [
      { field: 'drivingLicenseFront', apiField: 'driving_license_front', label: 'Front' },
      { field: 'drivingLicenseBack', apiField: 'driving_license_back', label: 'Back' },
    ],
  },
];

const OPTIONAL_DOCS: { field: RegistrationDocumentField; apiField: string; label: string }[] = [
  { field: 'fitnessCertificate', apiField: 'fitness_certificate', label: 'Fitness Certificate Upload' },
  { field: 'policeNoc', apiField: 'police_noc', label: 'Police NOC Certificate Upload' },
];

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
  const [uploadedFields, setUploadedFields] = useState<Set<string>>(new Set());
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
              documents: { field: string }[];
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          setUploadedFields(new Set(driver.documents.map((d) => d.field)));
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
    if (saving || !canSave) return;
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
        ],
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
              placeholder={t('aadhaarNumber')}
              keyboardType="number-pad"
            />

            {hasSavedKyc ? (
              <>
                {KYC_DOC_ROWS.map((group) => (
                  <View key={group.label} style={{ marginBottom: 14 }}>
                    <Text style={styles.fieldLabel}>{group.label.toUpperCase()}</Text>
                    <View style={styles.cameraUploadRow}>
                      {group.items.map((doc) => {
                        const uploaded = uploadedFields.has(doc.apiField);
                        return (
                          <Pressable
                            key={doc.apiField}
                            style={[
                              styles.cameraUploadButton,
                              !uploaded && styles.cameraUploadButtonDisabled,
                            ]}
                            disabled={!uploaded}
                            onPress={() => void handleViewRemoteDoc(doc.apiField, `${group.label} - ${doc.label}`)}
                            accessibilityRole="button"
                          >
                            <Text style={styles.cameraUploadButtonText}>
                              {uploaded ? `VIEW ${doc.label.toUpperCase()}` : `${doc.label} (Not uploaded)`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </>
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
              placeholder={t('panNumber')}
              autoCapitalize="characters"
            />

            {!hasSavedKyc ? (
              <>
                <Text style={styles.fieldLabel}>{`${t('panUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('panFront', 'front', 'panFrontUpload')}
                  {renderCameraPicker('panBack', 'backSide', 'panBackUpload')}
                </View>
              </>
            ) : null}

            <FormField
              label={`${t('drivingLicenseNumber')} *`}
              value={identity.drivingLicenseNumber}
              editable={!hasSavedKyc}
              onChangeText={(v) =>
                setIdentity((c) => ({ ...c, drivingLicenseNumber: v.toUpperCase() }))
              }
              placeholder={t('drivingLicenseNumber')}
              autoCapitalize="characters"
            />

            {!hasSavedKyc ? (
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
            ) : (
              OPTIONAL_DOCS.map((doc) => {
                const uploaded = uploadedFields.has(doc.apiField);
                return (
                  <View key={doc.apiField} style={{ marginBottom: 12 }}>
                    <Text style={styles.fieldLabel}>{doc.label.toUpperCase()}</Text>
                    <Pressable
                      style={[
                        styles.uploadButton,
                        !uploaded && styles.cameraUploadButtonDisabled,
                      ]}
                      disabled={!uploaded}
                      onPress={() => void handleViewRemoteDoc(doc.apiField, doc.label)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.uploadButtonText}>
                        {uploaded ? 'VIEW DOCUMENT' : 'Not uploaded'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })
            )}

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            {!hasSavedKyc ? (
              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  (!canSave || saving) && styles.continueButtonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSave}
                disabled={!canSave || saving}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.continueButtonText}>SAVE KYC</Text>
                )}
              </Pressable>
            ) : null}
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
});

export default PersonalKycViewScreen;
