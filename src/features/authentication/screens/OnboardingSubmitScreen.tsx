import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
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

type OnboardingMediaConfig = {
  audioTitle: string;
  audioUrl: string | null;
  audioDurationSeconds: number;
  requireAudioCompletion: boolean;
  videoTitle: string;
  videoUrl: string | null;
  videoDurationSeconds: number;
  requireVideoCompletion: boolean;
  isDemo: boolean;
};

const OnboardingSubmitScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [driver, setDriver] = useState<DriverSummary | null>(null);
  const [media, setMedia] = useState<OnboardingMediaConfig | null>(null);
  const [audioCompleted, setAudioCompleted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await requireSessionToken();
        const [driverRes, mediaRes] = await Promise.allSettled([
          apiRequest<{ driver: DriverSummary }>('/api/drivers/me', { token }),
          apiRequest<{ media: OnboardingMediaConfig }>('/api/drivers/onboarding-media', { token }),
        ]);
        if (!active) return;
        if (driverRes.status === 'fulfilled') setDriver(driverRes.value.driver);
        if (mediaRes.status === 'fulfilled') setMedia(mediaRes.value.media);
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
    if (!driver.kyc) missingItems.push(t('kycStepSummary'));
    if (!driver.bank) missingItems.push(t('bankStepSummary'));
    if (!driver.serviceOption) missingItems.push(t('serviceStepSummary'));
    if (!driver.vehicle) missingItems.push(t('vehicleStepSummary'));
  }

  const audioGateBlocked = Boolean(
    media?.audioUrl && media?.requireAudioCompletion && !audioCompleted,
  );

  const handleSubmit = async () => {
    if (submitting || audioGateBlocked) return;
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

        {media ? (
          <>
            <View style={styles.infoBlock}>
              <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 6 }]}>
                {media.audioTitle}
              </Text>
              {media.audioUrl ? (
                Platform.OS === 'web' ? (
                  <View style={{ marginBottom: 6 }}>
                    <audio
                      controls
                      src={media.audioUrl}
                      onEnded={() => setAudioCompleted(true)}
                      style={{ width: '100%' }}
                    />
                  </View>
                ) : (
                  <Pressable
                    style={[styles.uploadButton, { marginBottom: 6 }]}
                    onPress={() => {
                      void Linking.openURL(media.audioUrl!);
                      setAudioCompleted(true);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.uploadButtonText}>
                      {audioCompleted ? 'Audio Completed ✓' : 'Play Onboarding Audio'}
                    </Text>
                  </Pressable>
                )
              ) : (
                <Text style={styles.infoText}>
                  Sample Demo — Training audio is not added in the database yet. Once uploaded, you
                  will need to listen to the full audio before Finish Registration is enabled.
                </Text>
              )}
              {audioGateBlocked ? (
                <Text style={[styles.errorText, { marginTop: 4 }]}>
                  Please listen to the complete audio to enable Finish Registration.
                </Text>
              ) : null}
            </View>

            <View style={styles.infoBlock}>
              <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 6 }]}>
                {media.videoTitle}
              </Text>
              {media.videoUrl ? (
                Platform.OS === 'web' ? (
                  <video
                    controls
                    src={media.videoUrl}
                    style={{ width: '100%', maxHeight: 220, borderRadius: 8, backgroundColor: '#000' }}
                  />
                ) : (
                  <Pressable
                    style={styles.uploadButton}
                    onPress={() => void Linking.openURL(media.videoUrl!)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.uploadButtonText}>Watch Onboarding Video</Text>
                  </Pressable>
                )
              ) : (
                <Text style={styles.infoText}>
                  Sample Demo — Training video is not ready yet; the official walkthrough video will
                  appear here from the database later.
                </Text>
              )}
            </View>
          </>
        ) : null}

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
                  {t('incompletePendingItems')}
                </Text>
                {missingItems.map((item) => (
                  <Text key={item} style={styles.infoText}>
                    • {item}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.successText}>{t('allOnboardingComplete')}</Text>
            )}
          </View>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            (submitting || audioGateBlocked) && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleSubmit}
          disabled={submitting || audioGateBlocked}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color={palette.inverseText} />
          ) : (
            <Text style={styles.continueButtonText}>{t('finishRegistration').toUpperCase()}</Text>
          )}
        </Pressable>
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </View>
    </SignUpShell>
  );
};

export default OnboardingSubmitScreen;
