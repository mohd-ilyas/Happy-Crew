import en from './translations/en.json';
import te from './translations/te.json';
import hi from './translations/hi.json';
import ta from './translations/ta.json';
import kn from './translations/kn.json';

export const translations = { en, te, hi, ta, kn } as const;
export type LangCode = keyof typeof translations;
export type TranslationKey = keyof typeof en;

export const LANGUAGES: { code: LangCode; label: TranslationKey; abbreviation: string }[] = [
  { code: 'en', label: 'languageEnglish', abbreviation: 'EN' },
  { code: 'te', label: 'languageTelugu', abbreviation: 'తె' },
  { code: 'hi', label: 'languageHindi', abbreviation: 'हि' },
  { code: 'ta', label: 'languageTamil', abbreviation: 'த' },
  { code: 'kn', label: 'languageKannada', abbreviation: 'ಕ' },
];

export const SPEECH_LOCALES: Record<LangCode, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
};

export function getTranslation(lang: LangCode, key: TranslationKey): string {
  const localizedCatalog = translations[lang] as Partial<Record<TranslationKey, string>>;
  return localizedCatalog[key] ?? translations.en[key] ?? key;
}