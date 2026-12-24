
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { AudioButton } from '../icons/HeaderIcons';
import { LANGUAGES } from '../../localization';
import { useLang } from '../../context/LangContext';
import { useTheme } from '../../context/ThemeContext';
import { useThemedStyles } from '../../theme/useThemedStyles';

interface LanguageAudioHeaderProps {
  showAudioButton?: boolean;
}

const LanguageAudioHeader: React.FC<LanguageAudioHeaderProps> = ({
  showAudioButton = true,
}) => {
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const themedStyles = useThemedStyles(styles);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const abbreviation =
    LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';

  return (
    <>
      <View style={themedStyles.header}>
        <Pressable
          style={[themedStyles.languageButton, { backgroundColor: palette.surface }]}
          onPress={() => setLanguagePickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={t('selectLanguageAccessibility')}
        >
          <Text style={[themedStyles.languageText, { color: palette.text }]}>
            {abbreviation}
          </Text>
        </Pressable>

        <View style={styles.spacer} />

        {showAudioButton && (
          <View style={themedStyles.audioButton}>
            <AudioButton />
          </View>
        )}
      </View>

      <Modal
        visible={languagePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguagePickerVisible(false)}
      >
        <Pressable
          style={themedStyles.backdrop}
          onPress={() => setLanguagePickerVisible(false)}
        >
          <View
            style={[
              themedStyles.sheet,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[themedStyles.title, { color: palette.text }]}>
              {t('selectLanguage')}
            </Text>

            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[
                  themedStyles.languageRow,
                  { borderBottomColor: palette.subtleSurface },
                  lang === language.code && {
                    backgroundColor: palette.subtleSurface,
                  },
                ]}
                onPress={() => {
                  setLang(language.code);
                  setLanguagePickerVisible(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: lang === language.code }}
                accessibilityLabel={`${language.abbreviation}, ${t(language.label)}`}
              >
                <Text
                  style={[
                    themedStyles.languageAbbreviation,
                    { color: palette.text },
                  ]}
                >
                  {language.abbreviation}
                </Text>

                <Text
                  style={[themedStyles.languageName, { color: palette.text }]}
                >
                  {t(language.label)}
                </Text>

                {lang === language.code ? (
                  <Text style={[themedStyles.selected, { color: palette.text }]}>
                    ✓
                  </Text>
                ) : null}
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
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  languageButton: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: {
    color: '#111111',
    fontSize: 13,
    fontWeight: '700',
  },
  spacer: { flex: 1 },
  audioButton: {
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
  title: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  languageRow: {
    minHeight: 48,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#DDDDDD',
  },
  languageRowActive: { backgroundColor: '#F1F1F1' },
  languageAbbreviation: {
    width: 42,
    fontSize: 15,
    fontWeight: '700',
  },
  languageName: {
    flex: 1,
    fontSize: 14,
  },
  selected: { fontWeight: '800' },
});

export default LanguageAudioHeader;