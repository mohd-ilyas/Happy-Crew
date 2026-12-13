import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { SignUpShell } from '../components/SignUpShell';
import { signUpStyles } from '../components/signUpShared';

const OnboardingSubmitScreen: React.FC = () => {
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const [submitMessage, setSubmitMessage] = useState<TranslationKey | ''>('');

  return (
    <SignUpShell step={6}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('onboardingInstructionsTitle')}</Text>
        <Text style={styles.otpNotice}>{t('onboardingNotConnected')}</Text>
        <View style={styles.infoBlock}>
          <Text style={styles.infoText}>{t('onboardingInstructionsBody')}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
          onPress={() => setSubmitMessage('registrationSubmitUnavailable')}
          accessibilityRole="button"
        >
          <Text style={styles.continueButtonText}>{t('submitRegistration').toUpperCase()}</Text>
        </Pressable>
        {submitMessage === 'registrationSubmitUnavailable' ? (
          <Text style={styles.errorText}>{t(submitMessage)}</Text>
        ) : null}
      </View>
    </SignUpShell>
  );
};

export default OnboardingSubmitScreen;