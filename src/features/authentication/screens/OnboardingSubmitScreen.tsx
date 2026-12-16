import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, getAssetMetadata, uploadToSignedUrl } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { SignUpShell } from '../components/SignUpShell';
import { RegistrationDocumentField, signUpStyles } from '../components/signUpShared';
import { supabase } from './supabase';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'OnboardingSubmit'>;

const OnboardingSubmitScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const {
    form,
    gender,
    identity,
    bank,
    serviceOption,
    serviceTier,
    vehicleCategory,
    ownershipType,
    ownerConsent,
    vehicleValues,
    documents,
  } = useSignUp();

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMessage('');

    if (!gender || !serviceOption || !serviceTier || !vehicleCategory || !ownershipType) {
      setErrorMessage('Please complete all previous onboarding steps before submitting.');
      return;
    }

    const languages = form.languages
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const reg = await apiRequest<{ driver: { id: string; email: string } }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: {
            fullName: form.fullName,
            mobile: form.mobile,
            email: form.gmail.trim() || undefined,
            username: form.username,
            password: form.password,
            dob: form.dob,
            gender,
            languages,
            referralCode: form.referralCode.trim() || undefined,
          },
        },
      );

      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: reg.driver.email,
        password: form.password,
      });

      if (signInError || !authData.session?.access_token) {
        throw new Error(signInError?.message ?? 'Account created, but session login failed');
      }

      const token = authData.session.access_token;

      for (const [field, asset] of Object.entries(documents)) {
        if (!asset) continue;
        const { fileName, mimeType, sizeBytes } = getAssetMetadata(asset);
        const signed = await apiRequest<{ uploadUrl: string }>('/api/documents/upload-url', {
          method: 'POST',
          token,
          body: {
            field: field as RegistrationDocumentField,
            fileName,
            mimeType,
            sizeBytes,
          },
        });
        await uploadToSignedUrl(signed.uploadUrl, asset, mimeType);
      }

      await apiRequest('/api/drivers/onboarding', {
        method: 'POST',
        token,
        body: {
          kyc: {
            aadhaarNumber: identity.aadhaarNumber,
            panNumber: identity.panNumber,
            drivingLicenseNumber: identity.drivingLicenseNumber,
          },
          bank,
          serviceOption,
          serviceTier,
          vehicle: {
            category: vehicleCategory,
            ownershipType,
            ownerConsent,
            ...vehicleValues,
          },
        },
      });

      navigation.reset({
        index: 0,
        routes: [{ name: 'Home' }],
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit registration');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SignUpShell step={6}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('onboardingInstructionsTitle')}</Text>
        <View style={styles.infoBlock}>
          <Text style={styles.infoText}>{t('onboardingInstructionsBody')}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (pressed || submitting) && styles.pressed,
          ]}
          onPress={handleSubmit}
          disabled={submitting}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.continueButtonText}>{t('submitRegistration').toUpperCase()}</Text>
          )}
        </Pressable>
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </View>
    </SignUpShell>
  );
};

export default OnboardingSubmitScreen;
