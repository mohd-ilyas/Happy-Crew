import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';
import { Asset } from 'expo-asset';
import { AudioSource, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { TELUGU_REGISTRATION_AUDIO } from '../../../audio/teluguRegistrationAudio';
import { useAudio, useStopAudioOnBlur } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, resolveApiUrl } from '../../../services/api';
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
  language?: string;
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

function formatTimeSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const NativeAudioPlayer: React.FC<{
  audioSource: AudioSource;
  autoPlay: boolean;
  completed: boolean;
  onBeforePlay?: () => void;
  onComplete: () => void;
}> = ({ audioSource, autoPlay, completed, onBeforePlay, onComplete }) => {
  const styles = useThemedStyles(signUpStyles);
  const isFocused = useIsFocused();
  const [resolvedNativeAsset, setResolvedNativeAsset] = useState<{
    moduleId: number;
    source: AudioSource;
  } | null>(null);
  const resolvedSource =
    typeof audioSource !== 'number'
      ? audioSource
      : resolvedNativeAsset?.moduleId === audioSource
        ? resolvedNativeAsset.source
        : null;
  const player = useAudioPlayer(resolvedSource);
  const status = useAudioPlayerStatus(player);
  const autoPlayedRef = useRef(false);

  useEffect(() => {
    let active = true;
    autoPlayedRef.current = false;

    if (typeof audioSource !== 'number') {
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        let asset = Asset.fromModule(audioSource);
        if (!asset.localUri || asset.localUri.startsWith('file:///android_res/')) {
          if (!asset.type) {
            asset = new Asset({
              name: asset.name,
              type: 'mpeg',
              hash: asset.hash,
              uri: asset.uri,
            });
          }
          await asset.downloadAsync();
        }
        const uri = asset.localUri ?? asset.uri;
        if (active) {
          setResolvedNativeAsset({
            moduleId: audioSource,
            source: uri ? { uri, assetId: audioSource } : audioSource,
          });
        }
      } catch {
        if (active) {
          setResolvedNativeAsset({ moduleId: audioSource, source: audioSource });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [audioSource]);

  useEffect(() => {
    if (!isFocused || !autoPlay) {
      try {
        player.pause();
      } catch {
        // Ignore pause cleanup errors
      }
    }
  }, [autoPlay, isFocused, player]);

  useEffect(() => {
    if (!autoPlay || !isFocused || autoPlayedRef.current || !status.isLoaded) return;
    autoPlayedRef.current = true;
    onBeforePlay?.();
    player.play();
  }, [autoPlay, isFocused, onBeforePlay, player, status.isLoaded]);

  useEffect(() => {
    if (completed) return;
    if (status.didJustFinish) {
      onComplete();
    }
  }, [completed, onComplete, status.didJustFinish]);

  const duration = Number.isFinite(status.duration) ? status.duration : 0;
  const currentTime = Number.isFinite(status.currentTime) ? status.currentTime : 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <View style={{ gap: 8 }}>
      <Pressable
        style={styles.uploadButton}
        onPress={() => {
          if (status.playing) {
            player.pause();
          } else {
            onBeforePlay?.();
            if (duration > 0 && currentTime >= duration - 0.3) {
              void player.seekTo(0);
            }
            player.play();
          }
        }}
        accessibilityRole="button"
      >
        <Text style={styles.uploadButtonText}>
          {status.isBuffering || !resolvedSource
            ? 'Loading Audio...'
            : status.playing
              ? 'Pause Onboarding Audio'
              : completed
                ? 'Replay Onboarding Audio ✓'
                : 'Play Onboarding Audio'}
        </Text>
      </Pressable>
      <View
        style={{
          height: 6,
          width: '100%',
          backgroundColor: '#E5E7EB',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: '100%',
            width: `${completed ? 100 : progressPct}%`,
            backgroundColor: '#111111',
          }}
        />
      </View>
      <Text style={[styles.infoText, { fontSize: 12 }]}>
        {formatTimeSeconds(currentTime)} / {duration > 0 ? formatTimeSeconds(duration) : '--:--'}
      </Text>
    </View>
  );
};

const OnboardingSubmitScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { lang, t } = useLang();
  const { enabled: audioEnabled, stop: stopAudio } = useAudio();
  const isFocused = useIsFocused();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [driver, setDriver] = useState<DriverSummary | null>(null);
  const [media, setMedia] = useState<OnboardingMediaConfig | null>(null);
  const [mediaLoadError, setMediaLoadError] = useState('');
  const [audioLoadError, setAudioLoadError] = useState('');
  const [audioCompleted, setAudioCompleted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const maxPlayedWebTimeRef = useRef(0);
  const webAudioRef = useRef<HTMLAudioElement | null>(null);

  useStopAudioOnBlur();

  useEffect(() => {
    const el = webAudioRef.current;
    if (!el) return;
    if (!audioEnabled || !isFocused) {
      el.pause();
    }
  }, [audioEnabled, isFocused]);

  useEffect(() => {
    let active = true;
    maxPlayedWebTimeRef.current = 0;

    (async () => {
      try {
        const token = await requireSessionToken();
        const [driverRes, mediaRes] = await Promise.allSettled([
          apiRequest<{ driver: DriverSummary }>('/api/drivers/me', { token }),
          apiRequest<{ media: OnboardingMediaConfig }>(
            `/api/drivers/onboarding-media?lang=${encodeURIComponent(lang)}`,
            { token },
          ),
          apiRequest('/api/drivers/onboarding-skip', { method: 'POST', token }),
        ]);
        if (!active) return;
        if (driverRes.status === 'fulfilled') setDriver(driverRes.value.driver);
        if (mediaRes.status === 'fulfilled') {
          setMedia(mediaRes.value.media);
          setAudioCompleted(false);
          setAudioLoadError('');
          setMediaLoadError('');
        } else {
          setMediaLoadError(
            mediaRes.reason instanceof Error
              ? mediaRes.reason.message
              : 'Unable to load onboarding audio configuration.',
          );
        }
      } catch {
        // Ignore if not loaded yet
      } finally {
        if (active) setLoadingSummary(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [lang]);

  const missingItems: string[] = [];
  if (driver) {
    if (!driver.kyc) missingItems.push(t('kycStepSummary'));
    if (!driver.bank) missingItems.push(t('bankStepSummary'));
    if (!driver.serviceOption) missingItems.push(t('serviceStepSummary'));
    if (!driver.vehicle) missingItems.push(t('vehicleStepSummary'));
  }

  const resolvedAudioUrl = resolveApiUrl(media?.audioUrl);
  const resolvedVideoUrl = resolveApiUrl(media?.videoUrl);
  const useBundledTeluguAudio =
    lang === 'te' && (!resolvedAudioUrl || media?.language !== 'te');
  const effectiveAudioSource: AudioSource | null = useBundledTeluguAudio
    ? TELUGU_REGISTRATION_AUDIO['step6.onboarding']
    : resolvedAudioUrl;
  const effectiveAudioTitle = useBundledTeluguAudio
    ? 'హ్యాపీ క్రూ ఆన్‌బోర్డింగ్ ఆడియో (తెలుగు)'
    : media?.audioTitle ?? 'Happy Crew Onboarding Audio Briefing';
  const webAudioSrc = useMemo(() => {
    if (!effectiveAudioSource) return null;
    if (typeof effectiveAudioSource === 'string') return effectiveAudioSource;
    if (typeof effectiveAudioSource === 'number') {
      return Asset.fromModule(effectiveAudioSource).uri;
    }
    return effectiveAudioSource.uri ?? null;
  }, [effectiveAudioSource]);

  const audioGateBlocked = Boolean(
    effectiveAudioSource && media?.requireAudioCompletion && !audioCompleted,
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

        {mediaLoadError && !effectiveAudioSource ? (
          <View style={styles.infoBlock}>
            <Text style={styles.errorText}>{mediaLoadError}</Text>
          </View>
        ) : null}

        {effectiveAudioSource ? (
          <View style={styles.infoBlock}>
            <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 8 }]}>
              {effectiveAudioTitle}
            </Text>
            {Platform.OS === 'web' && webAudioSrc ? (
              <View style={{ width: '100%', minHeight: 48, marginBottom: 6 }}>
                <audio
                  ref={webAudioRef}
                  key={webAudioSrc}
                  controls
                  autoPlay={lang === 'te' && audioEnabled && isFocused}
                  preload="metadata"
                  controlsList="nodownload noplaybackrate"
                  src={webAudioSrc}
                  onPlay={() => stopAudio()}
                  onCanPlay={() => setAudioLoadError('')}
                  onError={() =>
                    setAudioLoadError(
                      'Unable to play audio stream. Please ensure the latest backend is running/deployed.',
                    )
                  }
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    if (!el.seeking && el.currentTime > maxPlayedWebTimeRef.current) {
                      maxPlayedWebTimeRef.current = el.currentTime;
                    }
                  }}
                  onSeeking={(e) => {
                    const el = e.currentTarget;
                    if (!audioCompleted && el.currentTime > maxPlayedWebTimeRef.current + 1.5) {
                      el.currentTime = maxPlayedWebTimeRef.current;
                    }
                  }}
                  onEnded={() => setAudioCompleted(true)}
                  style={{ width: '100%', height: 48, minHeight: 48, display: 'block' }}
                />
              </View>
            ) : (
              <NativeAudioPlayer
                key={typeof effectiveAudioSource === 'string' ? effectiveAudioSource : 'te-step6-local'}
                audioSource={effectiveAudioSource}
                autoPlay={lang === 'te' && audioEnabled}
                completed={audioCompleted}
                onBeforePlay={stopAudio}
                onComplete={() => setAudioCompleted(true)}
              />
            )}
            {audioLoadError ? (
              <Text style={[styles.errorText, { marginTop: 4 }]}>{audioLoadError}</Text>
            ) : null}
            {audioGateBlocked ? (
              <Text style={[styles.errorText, { marginTop: 6 }]}>
                Please listen to the complete audio to enable Finish Registration.
              </Text>
            ) : audioCompleted ? (
              <Text style={[styles.successText, { marginTop: 6 }]}>
                Audio completed ✓ You can now finish registration.
              </Text>
            ) : null}
          </View>
        ) : null}

        {media && resolvedVideoUrl ? (
          <View style={styles.infoBlock}>
            <Text style={[styles.infoText, { fontWeight: '700', marginBottom: 6 }]}>
              {media.videoTitle}
            </Text>
            {Platform.OS === 'web' ? (
              <video
                controls
                src={resolvedVideoUrl}
                style={{ width: '100%', maxHeight: 220, borderRadius: 8, backgroundColor: '#000' }}
              />
            ) : (
              <Pressable
                style={styles.uploadButton}
                onPress={() => void Linking.openURL(resolvedVideoUrl)}
                accessibilityRole="button"
              >
                <Text style={styles.uploadButtonText}>Watch Onboarding Video</Text>
              </Pressable>
            )}
          </View>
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
            (submitting || loadingSummary || audioGateBlocked) && styles.continueButtonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleSubmit}
          disabled={submitting || loadingSummary || audioGateBlocked}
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
