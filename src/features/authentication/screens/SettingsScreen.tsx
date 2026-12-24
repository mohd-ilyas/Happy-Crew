import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { LANGUAGES } from '../../../localization';

const SettingsScreen: React.FC = () => {
  const { mode, palette, toggleTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const [showLanguageModal, setShowLanguageModal] = useState(false);

  const currentLanguage = LANGUAGES.find((item) => item.code === lang);
  const languageCodeLabel = currentLanguage?.abbreviation ?? 'EN';
  const currentLanguageName = currentLanguage ? t(currentLanguage.label) : 'English';

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title={t('settingsTitle')} showAudio={false} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cards}>
          <View
            style={[
              styles.card,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{t('themeLabel')}</Text>
              <Text style={[styles.cardSubtitle, { color: palette.mutedText }]}>
                {mode === 'dark' ? t('darkThemeEnabled') : t('lightThemeEnabled')}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.actionChip,
                { backgroundColor: palette.inverseBackground },
                pressed && styles.pressed,
              ]}
              onPress={toggleTheme}
              accessibilityRole="switch"
              accessibilityState={{ checked: mode === 'dark' }}
              accessibilityLabel={t(mode === 'light' ? 'switchToDarkTheme' : 'switchToLightTheme')}
            >
              <Text style={[styles.actionChipText, { color: palette.inverseText }]}>
                {mode === 'dark' ? t('themeDarkLabel') : t('themeLightLabel')}
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.card,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{t('appLanguage')}</Text>
              <Text style={[styles.cardSubtitle, { color: palette.mutedText }]}>
                {currentLanguageName}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.actionChip,
                {
                  backgroundColor: palette.surface,
                  borderWidth: 2,
                  borderColor: palette.border,
                },
                pressed && styles.pressed,
              ]}
              onPress={() => setShowLanguageModal(true)}
              accessibilityRole="button"
              accessibilityLabel={t('selectLanguage')}
            >
              <Text style={[styles.actionChipText, { color: palette.text }]}>
                {languageCodeLabel}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.bottomSection}>
          <Pressable
            style={({ pressed }) => [
              styles.deleteButton,
              { backgroundColor: palette.surface },
              pressed && styles.pressed,
            ]}
            onPress={() => {}}
            accessibilityRole="button"
            accessibilityLabel={t('deleteAccount')}
          >
            <Text style={styles.deleteButtonText}>{t('deleteAccount')}</Text>
          </Pressable>

          <Text style={[styles.footer, { color: palette.mutedText }]}>
            {'\u00A9'} {t('companyFooterLlp')}
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setShowLanguageModal(false)}>
          <View
            style={[
              styles.sheet,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              {t('selectLanguage')}
            </Text>
            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[
                  styles.languageRow,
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
                <Text style={[styles.languageAbbreviation, { color: palette.text }]}>
                  {language.abbreviation}
                </Text>
                <Text style={[styles.languageName, { color: palette.text }]}>
                  {t(language.label)}
                </Text>
                {lang === language.code ? (
                  <Text style={[styles.selectedMark, { color: palette.text }]}>✓</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 20,
  },
  cards: {
    gap: 14,
  },
  card: {
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  actionChip: {
    minWidth: 70,
    height: 36,
    borderRadius: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  bottomSection: {
    marginTop: 24,
  },
  deleteButton: {
    height: 48,
    borderWidth: 2,
    borderColor: '#C62828',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: '#C62828',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.72,
  },
  footer: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 11,
  },
  backdrop: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    padding: 18,
    borderWidth: 2,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  languageRow: {
    minHeight: 46,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  languageAbbreviation: {
    width: 42,
    fontSize: 15,
    fontWeight: '700',
  },
  languageName: {
    flex: 1,
    fontSize: 14,
  },
  selectedMark: {
    fontWeight: '800',
  },
});

export default SettingsScreen;
