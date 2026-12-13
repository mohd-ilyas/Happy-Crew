import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AudioButton, ThemeButton } from '../icons/HeaderIcons';
import { LANGUAGES } from '../../localization';
import { useLang } from '../../context/LangContext';
import { useTheme } from '../../context/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';

const LanguageAudioHeader: React.FC = () => {
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const themedStyles = useThemedStyles(styles);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const abbreviation = LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';

  return (
    <>
      <View style={themedStyles.header}>
        <Pressable
          style={themedStyles.languageButton}
          onPress={() => setLanguagePickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={t('selectLanguageAccessibility')}
        >
          <Text style={[themedStyles.languageText, { color: palette.text }]}>{abbreviation}</Text>
        </Pressable>
        <View style={[themedStyles.themeButton, { borderColor: palette.border }]}>
          <ThemeButton />
        </View>
        <View style={styles.spacer} />
        <View style={[themedStyles.audioButton, { borderColor: palette.border }]}>
          <AudioButton />
        </View>
      </View>

      <Modal
        visible={languagePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguagePickerVisible(false)}
      >
        <Pressable style={themedStyles.backdrop} onPress={() => setLanguagePickerVisible(false)}>
          <View style={[themedStyles.sheet, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[themedStyles.title, { color: palette.text }]}>{t('selectLanguage')}</Text>
            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[
                  themedStyles.languageRow,
                  { borderBottomColor: palette.subtleSurface },
                  lang === language.code && { backgroundColor: palette.subtleSurface },
                ]}
                onPress={() => {
                  setLang(language.code);
                  setLanguagePickerVisible(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: lang === language.code }}
                accessibilityLabel={`${language.abbreviation}, ${t(language.label)}`}
              >
                <Text style={[themedStyles.languageAbbreviation, { color: palette.text }]}>{language.abbreviation}</Text>
                <Text style={[themedStyles.languageName, { color: palette.text }]}>{t(language.label)}</Text>
                {lang === language.code ? <Text style={[themedStyles.selected, { color: palette.text }]}>✓</Text> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  languageButton: {
    minWidth: 43,
    height: 38,
    paddingHorizontal: 8,
    borderWidth: 2,
    borderColor: '#111111',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeButton: {
    width: 42,
    height: 38,
    marginLeft: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: { color: '#000000', fontSize: 13, fontWeight: '700' },
  spacer: { flex: 1 },
  audioButton: {
    width: 42,
    height: 42,
    borderWidth: 2,
    borderColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    padding: 18,
    borderWidth: 2,
    borderColor: '#111111',
    backgroundColor: '#FFFFFF',
  },
  title: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  languageRow: {
    minHeight: 48,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#DDDDDD',
  },
  languageRowActive: { backgroundColor: '#F1F1F1' },
  languageAbbreviation: { width: 42, fontSize: 15, fontWeight: '700' },
  languageName: { flex: 1, fontSize: 14 },
  selected: { fontWeight: '800' },
});

export default LanguageAudioHeader;