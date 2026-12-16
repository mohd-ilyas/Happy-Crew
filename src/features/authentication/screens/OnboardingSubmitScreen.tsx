import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useLang } from '../../../context/LangContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { SignUpShell } from '../components/SignUpShell';
import { signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'OnboardingSubmit'>;

type DriverSummary = {
  fullName: string;
  crewId: string | null;
  mobile: string;
  serviceOption: string | null;
  kyc: { id: string } | null;
  bank: { id: string } | null;
  vehicle: { id: string } | null;
  documents: { field: string }[];
};

const OnboardingSubmitScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [driver, setDriver] = useState<DriverSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await requireSessionToken();
        const res = await apiRequest<{ driver: DriverSummary }>('/api/drivers/me', { token });
        if (active) setDriver(res.driver);
      } catch {
        // Ignore if not loaded yet
      } finally {
        if (active) setLoadingSummary(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const missingItems: string[] = [];
  if (driver) {
    if (!driver.kyc) missingItems.push('KYC Details (Step 2)');
    if (!driver.bank) missingItems.push('Bank Details (Step 3)');
    if (!driver.serviceOption) missingItems.push('Service Selection (Step 4)');
    if (!driver.vehicle) missingItems.push('Vehicle Details (Step 5)');

    const uploadedFields = new Set(driver.documents.map((d) => d.field));
    if (!uploadedFields.has('fitness_certificate')) missingItems.push('Fitness Certificate (Optional)');
    if (!uploadedFields.has('police_noc')) missingItems.push('Police NOC Certificate (Optional)');
    if (driver.vehicle) {
      if (!uploadedFields.has('insurance_document')) missingItems.push('Insurance Document (Optional)');
      if (!uploadedFields.has('pucc_document')) missingItems.push('PUCC Document (Optional)');
    }
  }

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMessage('');
    setSubmitting(true);

    try {
      const token = await requireSessionToken();
      await apiRequest('/api/drivers/submit', {
        method: 'POST',
        token,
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

        {loadingSummary ? (
          <ActivityIndicator />
        ) : driver ? (
          <View style={styles.infoBlock}>
            <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 6 }]}>
              {driver.fullName} {driver.crewId ? `(${driver.crewId})` : ''}
            </Text>
            {missingItems.length > 0 ? (
              <>
                <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 4 }]}>
                  Incomplete / Pending Items:
                </Text>
                {missingItems.map((item) => (
                  <Text key={item} style={styles.infoText}>
                    • {item}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.successText}>All onboarding steps are complete.</Text>
            )}
          </View>
        ) : null}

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
