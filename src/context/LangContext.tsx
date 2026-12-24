import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTranslation, LangCode, TranslationKey } from '../localization';

const LANGUAGE_STORAGE_KEY = 'happy-crew.language';

interface LangContextValue {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: (key: TranslationKey) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: 'en',
  setLang: () => { },
  t: (key) => getTranslation('en', key),
});

export const LangProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>('en');
  const languageWasChanged = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((storedLanguage) => {
        if (
          active &&
          !languageWasChanged.current &&
          storedLanguage &&
          storedLanguage in { en: true, te: true, hi: true, ta: true, kn: true }
        ) {
          setLangState(storedLanguage as LangCode);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const setLang = (nextLanguage: LangCode) => {
    languageWasChanged.current = true;
    setLangState(nextLanguage);
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage).catch(() => undefined);
  };
  const t = (key: TranslationKey) => getTranslation(lang, key);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
};

export const useLang = () => useContext(LangContext);
