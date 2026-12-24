import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { LANGUAGES } from '../../../localization';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Terms'>;
type Route = RouteProp<AuthStackParamList, 'Terms'>;

interface TermsSection {
  heading: string;
  body: string;
}

interface BackendTermsResponse {
  title?: string;
  subtitle?: string;
  version?: string;
  updatedAt?: string;
  footer?: string;
  content?: string;
  sections?: TermsSection[];
}

const TermsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<Route>();
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const { setTermsAccepted } = useSignUp();
  const s = useThemedStyles(baseStyles);

  const fromSignUp = Boolean(route.params?.fromSignUp);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [termsData, setTermsData] = useState<BackendTermsResponse | null>(null);

  useAudioScreen(t('termsInstructions'));

  const languageLabel = LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';

  const loadTerms = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const response = await apiRequest<BackendTermsResponse>('/api/terms');
      setTermsData(response);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Unable to load Terms & Conditions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await apiRequest<BackendTermsResponse>('/api/terms');
        if (active) {
          setTermsData(response);
          setFetchError('');
        }
      } catch (err) {
        if (active) {
          setFetchError(err instanceof Error ? err.message : 'Unable to load Terms & Conditions.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(fromSignUp ? 'SignUp' : 'Login');
    }
  };

  const handleAccept = () => {
    setTermsAccepted(true);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('SignUp');
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { backgroundColor: palette.inverseBackground }]}>
        <BackButton onPress={handleBack} accessibilityLabel={t('goBackAccessibility')} />
        <Text style={[s.headerTitle, { color: palette.inverseText }]} numberOfLines={1}>
          {termsData?.title || t('termsTitle')}
        </Text>
        <Pressable
          style={[s.languageButton, { backgroundColor: palette.surface }]}
          onPress={() => setShowLanguageModal(true)}
          accessibilityRole="button"
          accessibilityLabel={t('selectLanguageAccessibility')}
        >
          <Text style={[s.languageText, { color: palette.text }]}>{languageLabel}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={s.scrollView}
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={s.centerBox}>
            <ActivityIndicator color={palette.text} />
          </View>
        ) : fetchError ? (
          <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            <Text style={s.heading}>{t('termsHeading')}</Text>
            <Text style={s.errorText}>{fetchError}</Text>
            <Text style={s.sub}>{t('termsMessage')}</Text>
            <Pressable
              style={[s.retryButton, { borderColor: palette.border }]}
              onPress={() => void loadTerms()}
              accessibilityRole="button"
            >
              <Text style={[s.retryText, { color: palette.text }]}>{t('retry').toUpperCase()}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[s.card, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            <Text style={s.heading}>{termsData?.title || t('termsHeading')}</Text>
            {termsData?.subtitle ? (
              <Text style={[s.meta, { color: palette.text, fontWeight: '700', marginBottom: 4 }]}>
                {termsData.subtitle}
              </Text>
            ) : null}
            {termsData?.version ? (
              <Text style={[s.meta, { color: palette.mutedText }]}>
                {`Version ${termsData.version}${termsData.updatedAt ? ` • Updated ${termsData.updatedAt}` : ''}`}
              </Text>
            ) : null}
            {termsData?.sections && termsData.sections.length > 0 ? (
              termsData.sections.map((section) => (
                <View key={section.heading} style={s.section}>
                  <Text style={s.sectionHeading}>{section.heading}</Text>
                  <Text style={s.sectionBody}>{section.body}</Text>
                </View>
              ))
            ) : (
              <Text style={s.sectionBody}>{termsData?.content || t('termsMessage')}</Text>
            )}
            {termsData?.footer ? (
              <Text style={[s.meta, { color: palette.mutedText, marginTop: 12, textAlign: 'center' }]}>
                {termsData.footer}
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>

      {fromSignUp ? (
        <View style={[s.footerBar, { borderTopColor: palette.border, backgroundColor: palette.background }]}>
          <Pressable
            style={({ pressed }) => [
              s.acceptButton,
              { backgroundColor: palette.inverseBackground },
              pressed && s.pressed,
            ]}
            onPress={handleAccept}
            accessibilityRole="button"
            accessibilityLabel="Accept Terms & Conditions"
          >
            <Text style={[s.acceptButtonText, { color: palette.inverseText }]}>
              {t('accept').toUpperCase()}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable style={s.modalBackdrop} onPress={() => setShowLanguageModal(false)}>
          <View
            style={[
              s.languageSheet,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            <Text style={[s.modalTitle, { color: palette.text }]}>{t('selectLanguage')}</Text>
            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[
                  s.languageRow,
                  { borderBottomColor: palette.subtleSurface },
                  lang === language.code && { backgroundColor: palette.subtleSurface },
                ]}
                onPress={() => {
                  setLang(language.code);
                  setShowLanguageModal(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: lang === language.code }}
              >
                <Text style={[s.languageAbbreviation, { color: palette.text }]}>
                  {language.abbreviation}
                </Text>
                <Text style={[s.languageName, { color: palette.text }]}>{t(language.label)}</Text>
                {lang === language.code ? (
                  <Text style={[s.languageTick, { color: palette.text }]}>✓</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  languageButton: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: { fontSize: 13, fontWeight: '700' },
  scrollView: { flex: 1 },
  body: { flexGrow: 1, padding: 16 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  card: {
    borderWidth: 2,
    borderRadius: 10,
    padding: 16,
  },
  heading: { fontSize: 18, fontWeight: '800', color: '#000000', marginBottom: 6 },
  meta: { fontSize: 11, fontWeight: '600', marginBottom: 14 },
  section: { marginBottom: 14 },
  sectionHeading: { fontSize: 13, fontWeight: '800', color: '#000000', marginBottom: 4 },
  sectionBody: { fontSize: 12, color: '#555555', lineHeight: 19 },
  sub: { fontSize: 12, color: '#555555', lineHeight: 20, marginBottom: 12 },
  errorText: { fontSize: 12, color: '#C62828', marginBottom: 8, fontWeight: '600' },
  retryButton: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryText: { fontSize: 11, fontWeight: '800' },
  footerBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  acceptButton: {
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButtonText: { fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  pressed: { opacity: 0.75 },
  modalBackdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  languageSheet: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    padding: 18,
    borderWidth: 2,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  languageRow: {
    minHeight: 46,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  languageAbbreviation: { width: 42, fontSize: 15, fontWeight: '700' },
  languageName: { flex: 1, fontSize: 14 },
  languageTick: { fontWeight: '800' },
});

export default TermsScreen;
