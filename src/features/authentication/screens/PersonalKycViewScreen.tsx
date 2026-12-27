import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, showAlert, uploadSelectedDocuments } from '../../../services/api';
import { supabase } from './supabase';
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

let personalKycChannelSeq = 0;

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
  const [driverId, setDriverId] = useState<string | null>(null);
  const [hasSavedKyc, setHasSavedKyc] = useState(false);
  const [kycStatus, setKycStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [onboardingStatus, setOnboardingStatus] = useState<string>('draft');
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!driverId) return;
    let active = true;
    const channelName = `personal-kyc-status-${driverId}-${++personalKycChannelSeq}`;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      channel = supabase.channel(channelName);
      channel
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'driver_profiles',
            filter: `id=eq.${driverId}`,
          },
          (payload) => {
            if (!active) return;
            const nextStatus = (payload.new as { onboarding_status?: string }).onboarding_status;
            if (nextStatus) {
              setOnboardingStatus(nextStatus);
              if (nextStatus === 'approved') {
                setIsResubmitting(false);
              }
            }
          },
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'driver_kyc',
            filter: `driver_id=eq.${driverId}`,
          },
          (payload) => {
            if (!active) return;
            const nextKycStatus = (payload.new as { kyc_status?: 'pending' | 'approved' | 'rejected' })
              .kyc_status;
            if (nextKycStatus) {
              setKycStatus(nextKycStatus);
              if (nextKycStatus === 'approved') {
                setIsResubmitting(false);
              }
            }
          },
        )
        .subscribe((status, err) => {
          if (!active) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('[Realtime] Personal KYC subscription issue:', status, err?.message ?? '');
          }
        });
    } catch (err) {
      console.warn('[Realtime] Failed to subscribe to Personal KYC updates:', err);
    }

    return () => {
      active = false;
      if (channel) {
        const channelToRemove = channel;
        void supabase.removeChannel(channelToRemove).catch(() => {});
      }
    };
  }, [driverId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData.session?.access_token;
          const userId = sessionData.session?.user?.id ?? null;
          if (userId && active) setDriverId(userId);
          if (!token) return;

          const { driver } = await apiRequest<{
            driver: {
              onboardingStatus: string;
              isBlocked?: boolean;
              blockReason?: string;
              kyc: {
                aadhaarNumber: string;
                panNumber: string;
                drivingLicenseNumber: string;
                verified?: boolean;
                kycStatus?: 'pending' | 'approved' | 'rejected';
                rejectionReason?: string | null;
              } | null;
              documents: { field: string; fileName: string }[];
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          setOnboardingStatus(driver.onboardingStatus);
          setIsBlocked(Boolean(driver.isBlocked));
          setBlockReason(driver.blockReason ?? '');
          const docMap: Record<string, string> = {};
          for (const d of driver.documents) {
            docMap[d.field] = d.fileName;
          }
          setUploadedDocs(docMap);

          if (driver.kyc) {
            setHasSavedKyc(true);
            const resolvedStatus =
              driver.kyc.kycStatus ??
              (driver.kyc.verified || driver.onboardingStatus === 'approved'
                ? 'approved'
                : driver.onboardingStatus === 'rejected'
                  ? 'rejected'
                  : 'pending');
            setKycStatus(resolvedStatus);
            setRejectionReason(
              resolvedStatus === 'rejected' ? (driver.kyc.rejectionReason ?? '') : '',
            );
            setIdentity({
              aadhaarNumber: driver.kyc.aadhaarNumber,
              panNumber: driver.kyc.panNumber,
              drivingLicenseNumber: driver.kyc.drivingLicenseNumber,
            });
          } else {
            setHasSavedKyc(false);
            setKycStatus('pending');
            setRejectionReason('');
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

  const isApproved = kycStatus === 'approved';
  const isRejected = kycStatus === 'rejected';
  const isEditable = !isBlocked && (!hasSavedKyc || isRejected);

  const aadhaarIsValid =
    /^\d{12}$/.test(identity.aadhaarNumber.replace(/\D/g, '')) ||
    ((isRejected || isResubmitting) && /^\*+\d{4}$/.test(identity.aadhaarNumber.trim()));
  const panIsValid =
    /^[A-Z]{5}\d{4}[A-Z]$/.test(identity.panNumber) ||
    ((isRejected || isResubmitting) && /^\*+[A-Z0-9]{4}$/.test(identity.panNumber.trim()));
  const dlTrimmed = identity.drivingLicenseNumber.trim();
  const dlIsValid = dlTrimmed.length >= 6 && dlTrimmed.length <= 20;
  const mandatoryDocChecks: {
    frontKey: RegistrationDocumentField;
    apiField: string;
    label: string;
  }[] = [
    { frontKey: 'aadhaarFront', apiField: 'aadhaar_front', label: 'Aadhaar Front Upload' },
    { frontKey: 'aadhaarBack', apiField: 'aadhaar_back', label: 'Aadhaar Back Upload' },
    { frontKey: 'panFront', apiField: 'pan_front', label: 'PAN Front Upload' },
    { frontKey: 'panBack', apiField: 'pan_back', label: 'PAN Back Upload' },
    { frontKey: 'drivingLicenseFront', apiField: 'driving_license_front', label: 'Driving License Front Upload' },
    { frontKey: 'drivingLicenseBack', apiField: 'driving_license_back', label: 'Driving License Back Upload' },
  ];
  const missingDocs = mandatoryDocChecks.filter(
    (d) => !documents[d.frontKey] && !uploadedDocs[d.apiField],
  );
  const canSave = isEditable && aadhaarIsValid && panIsValid && dlIsValid && missingDocs.length === 0;

  const handleSave = async () => {
    if (saving || !isEditable) return;
    if (!canSave) {
      const missed: string[] = [];
      if (!aadhaarIsValid) missed.push('12-digit Aadhaar Number');
      if (!panIsValid) missed.push('Valid PAN Number');
      if (!dlIsValid) {
        missed.push(
          dlTrimmed.length > 20
            ? 'Driving License Number (max 20 characters)'
            : 'Driving License Number (min 6 characters)',
        );
      }
      for (const d of missingDocs) missed.push(d.label);
      const msg = `Please fill all mandatory fields:\n• ${missed.join('\n• ')}`;
      setErrorMessage(msg);
      showAlert('Missing Details', msg);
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
      setHasSavedKyc(true);
      setIsResubmitting(false);
      setKycStatus('pending');
      setOnboardingStatus('pending_verification');
      setShowSuccessModal(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save KYC details');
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
          { apiField: leftApiField, label: t('front') },
          { apiField: rightApiField, label: t('backSide') },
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


  const statusLabel =
    kycStatus === 'approved'
      ? t('statusApproved')
      : kycStatus === 'rejected'
        ? t('statusRejected')
        : t('statusPending');

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title={t('personalKycTitle')} showAudio={false} />
      <ScrollView contentContainerStyle={localStyles.container} showsVerticalScrollIndicator={false}>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : (
          <View style={styles.form}>
            <View style={styles.infoBlock}>
              <Text style={[styles.infoText, { fontWeight: '700' }]}>
                {`${t('statusLabel')} : ${statusLabel}`}
              </Text>
            </View>
            {isBlocked ? (
              <View style={[styles.infoBlock, { borderColor: '#DC2626' }]}>
                <Text style={[styles.infoText, { color: '#DC2626', fontWeight: '700' }]}>
                  {blockReason
                    ? `${t('accountBlockedTitle')} (${blockReason})`
                    : t('accountBlockedTitle')}
                </Text>
              </View>
            ) : isRejected ? (
              <View style={[styles.infoBlock, { borderColor: '#DC2626' }]}>
                <Text style={[styles.infoText, { color: '#DC2626', fontWeight: '700' }]}>
                  {rejectionReason
                    ? `${t('personalKycRejected')}\n${t('accountBlockedReasonPrefix')} ${rejectionReason}`
                    : t('personalKycRejectedNotice')}
                </Text>
              </View>
            ) : isApproved ? (
              <View style={styles.infoBlock}>
                <Text style={[styles.infoText, { fontWeight: '700' }]}>
                  {t('personalKycApprovedNotice')}
                </Text>
              </View>
            ) : null}

            <FormField
              label={`${t('aadhaarNumber')} *`}
              value={identity.aadhaarNumber}
              editable={isEditable}
              onChangeText={(v) =>
                setIdentity((c) => ({ ...c, aadhaarNumber: formatAadhaarInput(v) }))
              }
              placeholder={t('notProvided')}
              keyboardType="number-pad"
            />

            {!isEditable ? (
              renderReadOnlyDualRow(t('aadhaarUpload'), 'aadhaar_front', 'aadhaar_back')
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('aadhaarUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('aadhaarFront', 'front', 'aadhaarFrontUpload', false, uploadedDocs.aadhaar_front)}
                  {renderCameraPicker('aadhaarBack', 'backSide', 'aadhaarBackUpload', false, uploadedDocs.aadhaar_back)}
                </View>
              </>
            )}

            <FormField
              label={`${t('panNumber')} *`}
              value={identity.panNumber}
              editable={isEditable}
              onChangeText={(v) => setIdentity((c) => ({ ...c, panNumber: formatPanInput(v) }))}
              placeholder={t('notProvided')}
              autoCapitalize="characters"
            />

            {!isEditable ? (
              renderReadOnlyDualRow(t('panUpload'), 'pan_front', 'pan_back')
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('panUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('panFront', 'front', 'panFrontUpload', false, uploadedDocs.pan_front)}
                  {renderCameraPicker('panBack', 'backSide', 'panBackUpload', false, uploadedDocs.pan_back)}
                </View>
              </>
            )}

            <FormField
              label={`${t('drivingLicenseNumber')} *`}
              value={identity.drivingLicenseNumber}
              editable={isEditable}
              onChangeText={(v) =>
                setIdentity((c) => ({ ...c, drivingLicenseNumber: v.toUpperCase() }))
              }
              maxLength={20}
              placeholder={t('notProvided')}
              autoCapitalize="characters"
            />

            {!isEditable ? (
              <>
                {renderReadOnlyDualRow(t('drivingLicenseUpload'), 'driving_license_front', 'driving_license_back')}
                {uploadedDocs.fitness_certificate ? (
                  <Pressable
                    style={{ marginBottom: 10 }}
                    onPress={() => void handleViewRemoteDoc('fitness_certificate', t('fitnessCertificateUpload'))}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.infoText, { textDecorationLine: 'underline' }]}>
                      {`${t('viewFitnessCertificate')}: ${uploadedDocs.fitness_certificate}`}
                    </Text>
                  </Pressable>
                ) : null}
                {uploadedDocs.police_noc ? (
                  <Pressable
                    style={{ marginBottom: 10 }}
                    onPress={() => void handleViewRemoteDoc('police_noc', t('policeNocUpload'))}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.infoText, { textDecorationLine: 'underline' }]}>
                      {`${t('viewPoliceNoc')}: ${uploadedDocs.police_noc}`}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('drivingLicenseUpload').toUpperCase()} *`}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('drivingLicenseFront', 'front', 'drivingLicenseFrontUpload', false, uploadedDocs.driving_license_front)}
                  {renderCameraPicker('drivingLicenseBack', 'backSide', 'drivingLicenseBackUpload', false, uploadedDocs.driving_license_back)}
                </View>
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('fitnessCertificateUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('fitnessCertificate', 'fitnessCertificateUpload', false, undefined, {
                  allowFileOrCamera: true,
                  uploadedFileName: uploadedDocs.fitness_certificate,
                })}
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('policeNocUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('policeNoc', 'policeNocUpload', false, undefined, {
                  allowFileOrCamera: true,
                  uploadedFileName: uploadedDocs.police_noc,
                })}
              </>
            )}

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            {isEditable ? (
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
                  <ActivityIndicator color={palette.inverseText} />
                ) : (
                  <Text style={styles.continueButtonText}>
                    {isRejected || isResubmitting
                      ? t('submitForApproval').toUpperCase()
                      : t('saveKyc')}
                  </Text>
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
              {t('submittedTitle')}
            </Text>
            <Text
              style={[
                styles.infoText,
                { textAlign: 'center', lineHeight: 20, marginBottom: 22 },
              ]}
            >
              {t('personalKycSubmittedBody')}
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
