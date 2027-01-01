import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { LANGUAGES } from '../../../localization';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { unregisterDevicePushToken } from '../../../services/deviceNotifications';
import { supabase } from './supabase';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Settings'>;

const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { mode, palette, toggleTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const { resetAllSignUp } = useSignUp();
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'password'>('confirm');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleConfirmDeleteAccount = async () => {
    if (deleting) return;
    if (!deletePassword.trim()) {
      setDeleteError('Please enter your password.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      const token = await requireSessionToken();
      await apiRequest('/api/drivers/me', {
        method: 'DELETE',
        token,
        body: { password: deletePassword },
      });
      await unregisterDevicePushToken(token);
      await supabase.auth.signOut().catch(() => {});
      resetAllSignUp();
      setShowDeleteModal(false);
      setDeletePassword('');
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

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
            onPress={() => {
              setDeleteStep('confirm');
              setDeletePassword('');
              setShowDeletePassword(false);
              setDeleteError('');
              setShowDeleteModal(true);
            }}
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

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setShowDeleteModal(false);
        }}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              { borderColor: palette.border, backgroundColor: palette.surface, borderRadius: 12 },
            ]}
          >
            {deleteStep === 'confirm' ? (
              <>
                <Text style={[styles.sheetTitle, { color: '#C62828', textAlign: 'center' }]}>
                  Delete Account?
                </Text>
                <Text
                  style={{
                    color: palette.text,
                    fontSize: 13,
                    lineHeight: 19,
                    textAlign: 'center',
                    marginBottom: 16,
                  }}
                >
                  Deleting account won&apos;t clear your ride history, vehicles information with us
                  and will clear out the pending wallet balance.
                  {'\n\n'}
                  Are you sure?
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        height: 42,
                        borderWidth: 1.5,
                        borderColor: palette.border,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setShowDeleteModal(false)}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        height: 42,
                        backgroundColor: '#C62828',
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setDeleteError('');
                      setDeletePassword('');
                      setDeleteStep('password');
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                      Yes
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.sheetTitle, { color: '#C62828', textAlign: 'center' }]}>
                  Enter Password
                </Text>
                <Text
                  style={{
                    color: palette.mutedText,
                    fontSize: 12,
                    lineHeight: 17,
                    textAlign: 'center',
                    marginBottom: 12,
                  }}
                >
                  Enter your account password to confirm deletion and log out.
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderWidth: 1.5,
                    borderColor: deleteError ? '#C62828' : palette.border,
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    marginBottom: 10,
                    backgroundColor: palette.surface,
                  }}
                >
                  <TextInput
                    style={{
                      flex: 1,
                      height: 42,
                      color: palette.text,
                      fontSize: 14,
                    }}
                    value={deletePassword}
                    onChangeText={(value) => {
                      setDeletePassword(value);
                      if (deleteError) setDeleteError('');
                    }}
                    placeholder="Enter password"
                    placeholderTextColor={palette.mutedText}
                    secureTextEntry={!showDeletePassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!deleting}
                  />
                  <Pressable
                    onPress={() => setShowDeletePassword((prev) => !prev)}
                    accessibilityRole="button"
                    accessibilityLabel={showDeletePassword ? 'Hide password' : 'Show password'}
                  >
                    <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                      {showDeletePassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
                {deleteError ? (
                  <Text
                    style={{
                      color: '#C62828',
                      fontSize: 12,
                      fontWeight: '700',
                      textAlign: 'center',
                      marginBottom: 10,
                    }}
                  >
                    {deleteError}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        height: 42,
                        borderWidth: 1.5,
                        borderColor: palette.border,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setShowDeleteModal(false)}
                    disabled={deleting}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        height: 42,
                        backgroundColor: '#C62828',
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => void handleConfirmDeleteAccount()}
                    disabled={deleting}
                    accessibilityRole="button"
                  >
                    {deleting ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                        Delete
                      </Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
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
