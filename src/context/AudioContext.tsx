import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { Asset } from 'expo-asset';
import type { EventSubscription } from 'expo-modules-core';
import { AudioPlayer, AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import {
  TELUGU_REGISTRATION_AUDIO,
  TeluguRegistrationAudioKey,
} from '../audio/teluguRegistrationAudio';
import { LangCode, SPEECH_LOCALES } from '../localization';
import { useLang } from './LangContext';

const AUDIO_STORAGE_KEY = 'happy-crew.audio-enabled';
const NATIVE_ASSET_DOWNLOAD_CACHE = new Map<number, string>();
const NATIVE_ASSET_INFLIGHT_CACHE = new Map<number, Promise<string | null>>();

function isPlayerActivelyPlaying(player: AudioPlayer | null): boolean {
  if (!player) return false;
  try {
    const status = player.currentStatus;
    if (!status) return Boolean(player.playing);
    if (status.error || status.didJustFinish) return false;
    if (
      Platform.OS === 'web' &&
      status.duration > 0 &&
      status.currentTime >= status.duration - 0.05
    ) {
      return false;
    }
    return Boolean(player.playing || status.playing);
  } catch {
    return false;
  }
}

async function resolveNativeAudioSource(source: number): Promise<AudioSource | null> {
  const cachedUri = NATIVE_ASSET_DOWNLOAD_CACHE.get(source);
  if (cachedUri) {
    return { uri: cachedUri, assetId: source };
  }

  let inflight = NATIVE_ASSET_INFLIGHT_CACHE.get(source);
  if (!inflight) {
    inflight = (async () => {
      try {
        let asset = Asset.fromModule(source);
        if (asset.localUri && !asset.localUri.startsWith('file:///android_res/')) {
          NATIVE_ASSET_DOWNLOAD_CACHE.set(source, asset.localUri);
          return asset.localUri;
        }
        // Native players (especially iOS AVPlayer) require an explicit type/extension when loading
        // Metro dev server URLs that serve assets from query strings (?unstable_path=...).
        if (!asset.type) {
          asset = new Asset({
            name: asset.name,
            type: 'mp3',
            hash: asset.hash,
            uri: asset.uri,
          });
        }
        await asset.downloadAsync();
        const resolved = asset.localUri || asset.uri || null;
        if (asset.localUri && !asset.localUri.startsWith('file:///android_res/')) {
          NATIVE_ASSET_DOWNLOAD_CACHE.set(source, asset.localUri);
        }
        return resolved;
      } catch {
        const fallback = Asset.fromModule(source);
        return fallback.localUri ?? fallback.uri ?? null;
      } finally {
        NATIVE_ASSET_INFLIGHT_CACHE.delete(source);
      }
    })();
    NATIVE_ASSET_INFLIGHT_CACHE.set(source, inflight);
  }

  const uri = await inflight;
  return uri ? { uri, assetId: source } : null;
}

interface AudioContextValue {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
  speak: (text: string) => void;
  playRecording: (key: TeluguRegistrationAudioKey) => void;
  focusField: (
    label: string,
    sensitive?: boolean,
    teluguAudioKey?: TeluguRegistrationAudioKey | null,
  ) => void;
  stop: () => void;
}

const AudioContext = createContext<AudioContextValue>({
  enabled: true,
  ready: false,
  toggle: () => undefined,
  speak: () => undefined,
  playRecording: () => undefined,
  focusField: () => undefined,
  stop: () => undefined,
});

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang } = useLang();
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  const speechSequence = useRef(0);
  const playerGenerationRef = useRef(0);
  const activePlayerRef = useRef<AudioPlayer | null>(null);
  const activeSubscriptionRef = useRef<EventSubscription | null>(null);
  const activeRecordingKeyRef = useRef<TeluguRegistrationAudioKey | null>(null);
  const playbackEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioModeConfiguredRef = useRef(false);
  const audioModePromiseRef = useRef<Promise<void> | null>(null);
  const enabledRef = useRef(true);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const clearPlaybackEndTimer = useCallback(() => {
    if (playbackEndTimerRef.current) {
      clearTimeout(playbackEndTimerRef.current);
      playbackEndTimerRef.current = null;
    }
  }, []);

  const ensureAudioMode = useCallback((): Promise<void> => {
    if (audioModeConfiguredRef.current) {
      return Promise.resolve();
    }
    if (!audioModePromiseRef.current) {
      audioModePromiseRef.current = setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'doNotMix',
      })
        .then(() => {
          audioModeConfiguredRef.current = true;
        })
        .catch(() => {
          audioModePromiseRef.current = null;
        });
    }
    return audioModePromiseRef.current;
  }, []);

  const stopRecording = useCallback(() => {
    playerGenerationRef.current += 1;
    activeRecordingKeyRef.current = null;
    clearPlaybackEndTimer();

    const subscription = activeSubscriptionRef.current;
    activeSubscriptionRef.current = null;
    if (subscription) {
      try {
        subscription.remove();
      } catch {
        // Ignore listener cleanup errors
      }
    }

    const player = activePlayerRef.current;
    activePlayerRef.current = null;
    if (!player) return;
    try {
      player.pause();
    } catch {
      // Ignore cleanup errors if player was already stopped or unloaded
    }
    try {
      player.remove();
    } catch {
      // Ignore native/web disposal errors
    }
  }, [clearPlaybackEndTimer]);

  const stop = useCallback(() => {
    speechSequence.current += 1;
    try {
      void Speech.stop();
    } catch {
      // Ignore speech stop errors
    }
    stopRecording();
  }, [stopRecording]);

  useEffect(() => {
    let active = true;
    void ensureAudioMode();
    AsyncStorage.getItem(AUDIO_STORAGE_KEY)
      .then((storedValue) => {
        if (active) {
          if (storedValue === 'true' || storedValue === 'false') {
            setEnabled(storedValue === 'true');
          }
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
      speechSequence.current += 1;
      try {
        void Speech.stop();
      } catch {
        // Ignore speech stop errors on unmount
      }
      stopRecording();
    };
  }, [ensureAudioMode, stopRecording]);

  // Preload Telugu registration MP3 assets on native so Expo Go / mobile playback is instant
  useEffect(() => {
    if (Platform.OS === 'web' || !ready || !enabled || lang !== 'te') return;

    let cancelled = false;
    void (async () => {
      for (const source of Object.values(TELUGU_REGISTRATION_AUDIO)) {
        if (cancelled) return;
        if (typeof source === 'number') {
          await resolveNativeAudioSource(source);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, lang, ready]);

  // Stop prior audio before child passive effects (e.g. Telugu landing playback) run on lang/toggle changes
  useLayoutEffect(() => {
    stop();
  }, [enabled, lang, stop]);

  const toggle = useCallback(() => {
    const nextValue = !enabledRef.current;
    enabledRef.current = nextValue;
    if (!nextValue) {
      stop();
    }
    setEnabled(nextValue);
    AsyncStorage.setItem(AUDIO_STORAGE_KEY, String(nextValue)).catch(() => undefined);
  }, [stop]);

  const speak = useCallback((text: string) => {
    // Telugu strictly uses prerecorded MP3s and never falls back to TTS
    if (!enabled || !ready || lang === 'te' || !text.trim()) return;

    const requestId = ++speechSequence.current;
    stopRecording();
    void (async () => {
      try {
        await Speech.stop();
        if (requestId !== speechSequence.current) return;

        const locale = SPEECH_LOCALES[lang as LangCode];
        const voices = await Speech.getAvailableVoicesAsync();
        if (requestId !== speechSequence.current) return;

        const voice = voices.find((candidate) =>
          candidate.language.toLowerCase().startsWith(locale.toLowerCase().split('-')[0])
        );

        Speech.speak(text, {
          language: voice ? locale : undefined,
          voice: voice?.identifier,
          rate: 0.9,
          onError: () => undefined,
        });
      } catch {
        if (requestId === speechSequence.current) {
          try {
            Speech.speak(text, { rate: 0.9, onError: () => undefined });
          } catch {
            return;
          }
        }
      }
    })();
  }, [enabled, lang, ready, stopRecording]);

  const startPlayer = useCallback(
    (
      key: TeluguRegistrationAudioKey,
      playerSource: AudioSource,
      requestId: number,
    ) => {
      if (requestId !== speechSequence.current) return;

      try {
        const generation = playerGenerationRef.current;
        const player = createAudioPlayer(playerSource);
        activePlayerRef.current = player;
        activeRecordingKeyRef.current = key;
        activeSubscriptionRef.current = player.addListener('playbackStatusUpdate', (status) => {
          if (generation !== playerGenerationRef.current || activePlayerRef.current !== player) {
            return;
          }
          const finishedByPosition =
            status.duration > 0 &&
            status.currentTime >= status.duration - 0.05 &&
            !status.playing;
          if (status.didJustFinish || status.error || finishedByPosition) {
            stopRecording();
            return;
          }
          // Web AudioPlayerWeb.onended does not emit didJustFinish; arm a completion check
          if (
            Platform.OS === 'web' &&
            status.duration > 0 &&
            status.playing &&
            !playbackEndTimerRef.current
          ) {
            const remainingMs = Math.max(100, (status.duration - status.currentTime) * 1000 + 250);
            playbackEndTimerRef.current = setTimeout(() => {
              playbackEndTimerRef.current = null;
              if (generation !== playerGenerationRef.current || activePlayerRef.current !== player) {
                return;
              }
              if (!isPlayerActivelyPlaying(player)) {
                stopRecording();
              }
            }, remainingMs);
          }
        });
        player.play();
      } catch {
        stopRecording();
      }
    },
    [stopRecording],
  );

  const playRecording = useCallback((key: TeluguRegistrationAudioKey) => {
    if (!enabled || !ready || lang !== 'te') return;

    const source = TELUGU_REGISTRATION_AUDIO[key];
    if (!source) return;

    // Avoid recreating player only while this exact recording is actively playing
    if (
      activeRecordingKeyRef.current === key &&
      isPlayerActivelyPlaying(activePlayerRef.current)
    ) {
      return;
    }

    const requestId = ++speechSequence.current;
    try {
      void Speech.stop();
    } catch {
      // Ignore speech stop errors
    }
    stopRecording();

    if (Platform.OS === 'web') {
      void ensureAudioMode();
      startPlayer(key, source, requestId);
      return;
    }

    if (typeof source === 'number') {
      const cachedUri = NATIVE_ASSET_DOWNLOAD_CACHE.get(source);
      if (audioModeConfiguredRef.current && cachedUri) {
        startPlayer(key, { uri: cachedUri, assetId: source }, requestId);
        return;
      }

      void (async () => {
        await ensureAudioMode();
        const resolved = await resolveNativeAudioSource(source);
        if (!resolved || requestId !== speechSequence.current) return;
        startPlayer(key, resolved, requestId);
      })();
      return;
    }

    if (audioModeConfiguredRef.current) {
      startPlayer(key, source, requestId);
      return;
    }

    void (async () => {
      await ensureAudioMode();
      if (requestId !== speechSequence.current) return;
      startPlayer(key, source, requestId);
    })();
  }, [enabled, ensureAudioMode, lang, ready, startPlayer, stopRecording]);

  const focusField = useCallback(
    (
      label: string,
      sensitive = false,
      teluguAudioKey?: TeluguRegistrationAudioKey | null,
    ) => {
      if (lang === 'te') {
        if (teluguAudioKey) {
          playRecording(teluguAudioKey);
        }
        return;
      }
      if (!sensitive) speak(label);
    },
    [lang, playRecording, speak],
  );

  return (
    <AudioContext.Provider value={{ enabled, ready, toggle, speak, playRecording, focusField, stop }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);

export const useStopAudioOnBlur = () => {
  const { stop } = useAudio();
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!isFocused) {
      stop();
    }
  }, [isFocused, stop]);

  useEffect(() => stop, [stop]);
};

export const useAudioScreen = (_instructions: string, _disabled = false) => {
  useStopAudioOnBlur();
};

export const useTeluguLandingAudio = (key?: TeluguRegistrationAudioKey) => {
  const { enabled, ready, playRecording, stop } = useAudio();
  const { lang } = useLang();
  const isFocused = useIsFocused();
  const playedForVisitRef = useRef(false);

  useEffect(() => {
    if (!isFocused) {
      playedForVisitRef.current = false;
      stop();
      return;
    }
    if (!enabled || lang !== 'te') {
      playedForVisitRef.current = false;
      return;
    }
    if (!ready || !key || playedForVisitRef.current) return;

    playedForVisitRef.current = true;
    playRecording(key);
  }, [enabled, isFocused, key, lang, playRecording, ready, stop]);

  useEffect(() => stop, [stop]);
};

export const useStepCompletionAudio = (
  isComplete: boolean,
  key: TeluguRegistrationAudioKey,
) => {
  const { enabled, ready, playRecording } = useAudio();
  const { lang } = useLang();
  const isFocused = useIsFocused();
  const prevCompleteRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (!isFocused) {
      prevCompleteRef.current = null;
      return;
    }
    if (prevCompleteRef.current === null) {
      prevCompleteRef.current = isComplete;
      return;
    }

    const becameComplete = !prevCompleteRef.current && isComplete;
    prevCompleteRef.current = isComplete;

    if (becameComplete && ready && enabled && lang === 'te') {
      playRecording(key);
    }
  }, [enabled, isComplete, isFocused, key, lang, playRecording, ready]);
};
