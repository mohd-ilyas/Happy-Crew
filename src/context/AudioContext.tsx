import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { LangCode, SPEECH_LOCALES } from '../localization';
import { useLang } from './LangContext';

const AUDIO_STORAGE_KEY = 'happy-crew.audio-enabled';

interface AudioContextValue {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
  speak: (text: string) => void;
  focusField: (label: string, sensitive?: boolean) => void;
  stop: () => void;
}

const AudioContext = createContext<AudioContextValue>({
  enabled: true,
  ready: false,
  toggle: () => undefined,
  speak: () => undefined,
  focusField: () => undefined,
  stop: () => undefined,
});

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang } = useLang();
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  const speechSequence = useRef(0);

  useEffect(() => {
    let active = true;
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
      void Speech.stop();
    };
  }, []);

  const stop = useCallback(() => {
    speechSequence.current += 1;
    void Speech.stop();
  }, []);

  const toggle = useCallback(() => {
    setEnabled((currentValue) => {
      const nextValue = !currentValue;
      if (!nextValue) stop();
      AsyncStorage.setItem(AUDIO_STORAGE_KEY, String(nextValue)).catch(() => undefined);
      return nextValue;
    });
  }, [stop]);

  const speak = useCallback((text: string) => {
    if (!enabled || !ready || !text.trim()) return;

    const requestId = ++speechSequence.current;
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
  }, [enabled, lang, ready]);

  const focusField = useCallback((label: string, sensitive = false) => {
    if (!sensitive) speak(label);
  }, [speak]);

  return (
    <AudioContext.Provider value={{ enabled, ready, toggle, speak, focusField, stop }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);

export const useAudioScreen = (instructions: string) => {
  const { enabled, ready, speak, stop } = useAudio();

  useEffect(() => {
    if (enabled && ready) speak(instructions);
    return stop;
  }, [enabled, instructions, ready, speak, stop]);
};