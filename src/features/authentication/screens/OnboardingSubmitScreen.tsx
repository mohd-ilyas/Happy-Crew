import React, { useState } from 'react';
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

const OnboardingSubmitScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
