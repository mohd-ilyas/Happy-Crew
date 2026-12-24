import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, showAlert } from '../../../services/api';
import { supabase } from './supabase';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankKycView'>;

let bankKycChannelSeq = 0;

const BankKycViewScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const localStyles = useThemedStyles(extraStyles);
  const { bank, setBank } = useSignUp();

  const [loading, setLoading] = useState(true);
  const [driverId, setDriverId] = useState<string | null>(null);
  const [hasSavedBank, setHasSavedBank] = useState(false);
  const [bankStatus, setBankStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [onboardingStatus, setOnboardingStatus] = useState<string>('draft');
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [savedBankSnapshot, setSavedBankSnapshot] = useState<typeof bank | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    if (!driverId) return;
    let active = true;
    const channelName = `bank-kyc-status-${driverId}-${++bankKycChannelSeq}`;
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
            table: 'driver_bank_details',
            filter: `driver_id=eq.${driverId}`,
          },
          (payload) => {
            if (!active) return;
            const nextBankStatus = (payload.new as { kyc_status?: 'pending' | 'approved' | 'rejected' })
              .kyc_status;
            if (nextBankStatus) {
              setBankStatus(nextBankStatus);
            }
          },
        )
        .subscribe((status, err) => {
          if (!active) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('[Realtime] Bank KYC subscription issue:', status, err?.message ?? '');
          }
        });
    } catch (err) {
      console.warn('[Realtime] Failed to subscribe to Bank KYC updates:', err);
    }

    return () => {
      active = false;
      if (channel) {
        const channelToRemove = channel;
        void supabase.removeChannel(channelToRemove).catch(() => { });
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
              bank: {
                upiId: string | null;
                accountHolderName: string;
                accountNumber: string;
                ifscCode: string;
                bankName: string;
                branchName: string | null;
                locked?: boolean;
                kycStatus?: 'pending' | 'approved' | 'rejected';
                rejectionReason?: string | null;
              } | null;
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          setOnboardingStatus(driver.onboardingStatus);
          setIsBlocked(Boolean(driver.isBlocked));
          setBlockReason(driver.blockReason ?? '');
          if (driver.bank) {
            setHasSavedBank(true);
            const resolvedStatus =
              driver.bank.kycStatus ??
              (driver.onboardingStatus === 'approved'
                ? 'approved'
                : driver.onboardingStatus === 'rejected'
                  ? 'rejected'
                  : 'pending');
            setBankStatus(resolvedStatus);
            setRejectionReason(
              resolvedStatus === 'rejected' ? (driver.bank.rejectionReason ?? '') : '',
            );
            const loadedBank = {
              upiId: driver.bank.upiId ?? '',
              bankAccountHolderName: driver.bank.accountHolderName,
              accountNumber: driver.bank.accountNumber,
              ifscCode: driver.bank.ifscCode,
              bankName: driver.bank.bankName,
              branchName: driver.bank.branchName ?? '',
            };
            setBank(loadedBank);
            setSavedBankSnapshot(loadedBank);
          } else {
            setHasSavedBank(false);
            setRejectionReason('');
            setSavedBankSnapshot(null);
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

  const isApproved = bankStatus === 'approved';
  const isRejected = bankStatus === 'rejected';
  const hasChanges = savedBankSnapshot
    ? JSON.stringify(bank) !== JSON.stringify(savedBankSnapshot)
    : false;
  const isEditable = !isBlocked && (!hasSavedBank || isApproved || isRejected);

  const ifscIsValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifscCode.trim());
  const accountNumberIsValid =
    /^\d{4,24}$/.test(bank.accountNumber.trim()) ||
    ((isApproved || isRejected || isResubmitting) && /^\*+\d{4}$/.test(bank.accountNumber.trim()));
  const canSave =
    isEditable &&
    Object.values(bank).every((v) => v.trim().length > 0) &&
    accountNumberIsValid &&
    ifscIsValid;

  const handleSave = async () => {
    if (saving || !isEditable) return;
    if (!canSave) {
      const missed: string[] = [];
      if (!bank.upiId.trim()) missed.push('UPI ID');
      if (!bank.bankAccountHolderName.trim()) missed.push('Bank Holder Name');
      if (!accountNumberIsValid) missed.push('Account Number');
      if (!ifscIsValid) missed.push('Valid IFSC Code (e.g. SBIN0001234)');
      if (!bank.bankName.trim()) missed.push('Bank Name');
      if (!bank.branchName.trim()) missed.push('Branch Name');
      const msg = `Please fill all mandatory fields:\n• ${missed.join('\n• ')}`;
      setErrorMessage(msg);
      showAlert('Missing Details', msg);
      return;
    }

    setErrorMessage('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await apiRequest('/api/drivers/bank', {
        method: 'PUT',
        token,
        body: { ...bank, lockAfterSubmit: false },
      });
      setHasSavedBank(true);
      setIsResubmitting(false);
      setSavedBankSnapshot({ ...bank });
      setBankStatus('pending');
      setOnboardingStatus('pending_verification');
      setShowSuccessModal(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save bank details');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title={t('bankAccountKycTitle')} showAudio={false} />
      <ScrollView contentContainerStyle={localStyles.container} showsVerticalScrollIndicator={false}>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 32 }} />
        ) : (
          <View style={styles.form}>
            <View style={styles.infoBlock}>
              <Text style={[styles.infoText, { fontWeight: '700' }]}>
                {`${t('statusLabel')} : ${
                  bankStatus === 'approved'
                    ? t('statusApproved')
                    : bankStatus === 'rejected'
                      ? t('statusRejected')
                      : t('statusPending')
                }`}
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
                    ? `${t('bankKycRejected')}\n${t('accountBlockedReasonPrefix')} ${rejectionReason}`
                    : t('bankKycRejectedNotice')}
                </Text>
              </View>
            ) : isApproved ? (
              <View style={styles.infoBlock}>
                <Text style={[styles.infoText, { fontWeight: '700' }]}>
                  {t('bankKycApprovedNotice')}
                </Text>
              </View>
            ) : null}

            <FormField
              label={`${t('upiId')} (${t('forPayout')}) *`}
              value={bank.upiId}
              editable={isEditable}
              onChangeText={(v) => updateBank('upiId', v)}
              placeholder={t('upiId')}
              autoCapitalize="none"
            />
            <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
            <FormField
              label={`${t('bankAccountHolderName')} *`}
              value={bank.bankAccountHolderName}
              editable={isEditable}
              onChangeText={(v) => updateBank('bankAccountHolderName', v.replace(/[0-9]/g, ''))}
              placeholder={t('bankAccountHolderName')}
              autoCapitalize="words"
            />
            <FormField
              label={`${t('accountNumber')} *`}
              value={bank.accountNumber}
              editable={isEditable}
              onChangeText={(v) => updateBank('accountNumber', v.replace(/\D/g, ''))}
              placeholder={t('accountNumber')}
              keyboardType="number-pad"
            />
            <FormField
              label={`${t('ifscCode')} *`}
              value={bank.ifscCode}
              editable={isEditable}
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
              editable={isEditable}
              onChangeText={(v) => updateBank('bankName', v.replace(/[0-9]/g, ''))}
              placeholder={t('bankName')}
            />
            <FormField
              label={`${t('branchName')} *`}
              value={bank.branchName}
              editable={isEditable}
              onChangeText={(v) => updateBank('branchName', v.replace(/[0-9]/g, ''))}
              placeholder={t('branchName')}
            />

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            {isEditable ? (
              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  (saving || (isApproved && !hasChanges)) && styles.continueButtonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSave}
                disabled={saving || (isApproved && !hasChanges)}
                accessibilityRole="button"
              >
                {saving ? (
                  <ActivityIndicator color={palette.inverseText} />
                ) : (
                  <Text style={styles.continueButtonText}>
                    {isApproved || isRejected || isResubmitting
                      ? t('submitForApproval').toUpperCase()
                      : t('saveBankKyc')}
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
              {t('bankKycSubmittedBody')}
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
