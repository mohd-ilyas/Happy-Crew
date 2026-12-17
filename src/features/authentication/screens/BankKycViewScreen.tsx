import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, uploadSelectedDocuments } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { BankValues, FormField, signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'BankKycView'>;

const BankKycViewScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const localStyles = useThemedStyles(extraStyles);
  const { bank, setBank, documents, renderDocumentPicker, openDocumentPreview } = useSignUp();

  const [loading, setLoading] = useState(true);
  const [hasSavedBank, setHasSavedBank] = useState(false);
  const [hasProfilePhoto, setHasProfilePhoto] = useState(false);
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
              bank: {
                upiId: string | null;
                accountHolderName: string;
                accountNumber: string;
                ifscCode: string;
                bankName: string;
                branchName: string | null;
              } | null;
              documents: { field: string }[];
            };
          }>('/api/drivers/me', { token });

          if (!active) return;
          setHasProfilePhoto(driver.documents.some((d) => d.field === 'profile_photo'));
          if (driver.bank) {
            setHasSavedBank(true);
            setBank({
              upiId: driver.bank.upiId ?? '',
              bankAccountHolderName: driver.bank.accountHolderName,
              accountNumber: driver.bank.accountNumber,
              ifscCode: driver.bank.ifscCode,
              bankName: driver.bank.bankName,
              branchName: driver.bank.branchName ?? '',
            });
          } else {
            setHasSavedBank(false);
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

  const handleViewProfilePhoto = async () => {
    try {
      const token = await requireSessionToken();
      const res = await apiRequest<{ viewUrl: string }>('/api/documents/profile_photo/view-url', {
        token,
      });
      openDocumentPreview(res.viewUrl, 'Profile Photo');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Profile photo not available');
    }
  };

  const ifscIsValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifscCode.trim());
  const canSave =
    !hasSavedBank &&
    Object.values(bank).every((v) => v.trim().length > 0) &&
    ifscIsValid &&
    Boolean(documents.profilePhoto);

  const handleSave = async () => {
    if (saving || !canSave) return;
    setErrorMessage('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await uploadSelectedDocuments(documents, ['profilePhoto'], token);
      await apiRequest('/api/drivers/bank', {
        method: 'PUT',
        token,
        body: bank,
      });
      navigation.goBack();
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
            {hasSavedBank ? (
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.fieldLabel}>{t('profilePhotoLiveImage').toUpperCase()}</Text>
                <Pressable
                  style={[styles.uploadButton, !hasProfilePhoto && styles.cameraUploadButtonDisabled]}
                  disabled={!hasProfilePhoto}
                  onPress={() => void handleViewProfilePhoto()}
                  accessibilityRole="button"
                >
                  <Text style={styles.uploadButtonText}>
                    {hasProfilePhoto ? 'VIEW PROFILE PHOTO' : 'Not uploaded'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.fieldLabel}>{`${t('profilePhotoLiveImage').toUpperCase()} *`}</Text>
                {renderDocumentPicker('profilePhoto', 'profilePhotoLiveImage', false)}
              </>
            )}

            <FormField
              label={`${t('upiId')} (${t('forPayout')}) *`}
              value={bank.upiId}
              editable={!hasSavedBank}
              onChangeText={(v) => updateBank('upiId', v)}
              placeholder={t('upiId')}
              autoCapitalize="none"
            />
            <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
            <FormField
              label={`${t('bankAccountHolderName')} *`}
              value={bank.bankAccountHolderName}
              editable={!hasSavedBank}
              onChangeText={(v) => updateBank('bankAccountHolderName', v)}
              placeholder={t('bankAccountHolderName')}
              autoCapitalize="words"
            />
            <FormField
              label={`${t('accountNumber')} *`}
              value={bank.accountNumber}
              editable={!hasSavedBank}
              onChangeText={(v) => updateBank('accountNumber', v.replace(/\D/g, ''))}
              placeholder={t('accountNumber')}
              keyboardType="number-pad"
            />
            <FormField
              label={`${t('ifscCode')} *`}
              value={bank.ifscCode}
              editable={!hasSavedBank}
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
              editable={!hasSavedBank}
              onChangeText={(v) => updateBank('bankName', v)}
              placeholder={t('bankName')}
            />
            <FormField
              label={`${t('branchName')} *`}
              value={bank.branchName}
              editable={!hasSavedBank}
              onChangeText={(v) => updateBank('branchName', v)}
              placeholder={t('branchName')}
            />

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

            {!hasSavedBank ? (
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
                  <Text style={styles.continueButtonText}>SAVE BANK KYC</Text>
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

export default BankKycViewScreen;
