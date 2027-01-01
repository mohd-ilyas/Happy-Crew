import React, { useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import ScreenContainer from '../../../components/layout/ScreenContainer';
import { AudioButton, BackButton, ThemeButton } from '../../../components/icons/HeaderIcons';
import { LANGUAGES, TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useAudioScreen } from '../../../context/AudioContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { unregisterDevicePushToken } from '../../../services/deviceNotifications';
import { supabase } from '../screens/supabase';
import { signUpStyles } from './signUpShared';

interface SignUpShellProps {
  step: 1 | 2 | 3 | 4 | 5 | 6;
  showSkip?: boolean;
  manageMode?: boolean;
  children: React.ReactNode;
}

const STEP_LABELS: readonly TranslationKey[] = [
  'stepOneOfSix',
  'stepTwoOfSix',
  'stepThreeOfSix',
  'stepFourOfSix',
  'stepFiveOfSix',
  'stepSixOfSix',
];

export const SignUpShell: React.FC<SignUpShellProps> = ({
  step,
  showSkip = false,
  manageMode = false,
  children,
}) => {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const keyboardHeight = useKeyboardHeight();
  const {
    form,
    vehicleValues,
    showDatePicker,
    setShowDatePicker,
    calendarTarget,
    calendarDropdown,
    setCalendarDropdown,
    calendarMonth,
    setCalendarMonth,
    calendarYear,
    setCalendarYear,
    selectCalendarDay,
    resetAllSignUp,
  } = useSignUp();

  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [scrollContentHeight, setScrollContentHeight] = useState(0);
  const [scrollVisibleHeight, setScrollVisibleHeight] = useState(0);
  const [scrollY] = useState(() => new Animated.Value(0));

  useAudioScreen(
    t('signupInstructions'),
    lang === 'te' && (step === 1 || step === 2 || step === 3),
  );

  const languageLabel = LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';
  const scrollThumbHeight =
    scrollContentHeight > scrollVisibleHeight && scrollVisibleHeight > 0
      ? Math.min(
          scrollVisibleHeight,
          Math.max(20, (scrollVisibleHeight * scrollVisibleHeight) / scrollContentHeight),
        )
      : 0;
  const scrollThumbPosition = scrollY.interpolate({
    inputRange: [0, Math.max(scrollContentHeight - scrollVisibleHeight, 1)],
    outputRange: [0, Math.max(scrollVisibleHeight - scrollThumbHeight, 0)],
    extrapolate: 'clamp',
  });

  const handleBack = () => {
    if (step === 5 && !manageMode) {
      navigation.navigate('ServiceSelection');
      return;
    }
    if (!manageMode && (step === 2 || step === 3 || step === 4 || step === 6)) {
      setShowLogoutModal(true);
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      await unregisterDevicePushToken(data.session?.access_token);
      await supabase.auth.signOut().catch(() => {});
      resetAllSignUp();
      setShowLogoutModal(false);
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } finally {
      setLoggingOut(false);
    }
  };

  const calendarDaysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const calendarStartWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
  const calendarDays: (number | null)[] = [
    ...Array.from({ length: calendarStartWeekday }, () => null),
    ...Array.from({ length: calendarDaysInMonth }, (_, index) => index + 1),
  ];
  while (calendarDays.length % 7 !== 0) calendarDays.push(null);

  const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(2024, 0, 7 + index)),
  );
  const currentDate = new Date();
  const latestSelectableDate = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate(),
  );
  const monthLabels = Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(calendarYear, month, 1)),
  );
  const selectableYears = Array.from(
    { length: currentDate.getFullYear() + 21 - 1899 },
    (_, index) => currentDate.getFullYear() + 20 - index,
  );
  const activeCalendarDateText =
    calendarTarget?.type === 'dob'
      ? form.dob
      : calendarTarget?.type === 'vehicle'
        ? vehicleValues[calendarTarget.field] ?? ''
        : '';
  const selectedCalendarParts = activeCalendarDateText.split('/').map(Number);
  const selectedCalendarDay =
    selectedCalendarParts[1] === calendarMonth + 1 && selectedCalendarParts[2] === calendarYear
      ? selectedCalendarParts[0]
      : null;

  return (
    <ScreenContainer style={styles.screen}>
      <KeyboardAvoidingView
        style={[styles.keyboardArea, keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerLeading}>
            <BackButton
              onPress={handleBack}
              accessibilityLabel={t('goBackAccessibility')}
            />
            {!manageMode ? (
              <>
                <Pressable
                  style={[styles.languageButton, { backgroundColor: palette.surface }]}
                  onPress={() => setShowLanguageModal(true)}
                  accessibilityLabel={t('selectLanguageAccessibility')}
                >
                  <Text style={[styles.languageText, { color: palette.text }]}>{languageLabel}</Text>
                </Pressable>
                <View style={styles.themeFrame}>
                  <ThemeButton />
                </View>
              </>
            ) : null}
          </View>

          <View style={styles.headerSpacer} />

          <View style={styles.headerActions}>
            {showSkip && !manageMode ? (
              <Pressable
                style={styles.skipButton}
                onPress={() => {
                  void (async () => {
                    try {
                      const token = await requireSessionToken();
                      await apiRequest('/api/drivers/onboarding-skip', {
                        method: 'POST',
                        token,
                      });
                    } catch {
                      // Keep navigation responsive even if offline
                    }
                  })();
                  navigation.navigate('OnboardingSubmit');
                }}
                accessibilityRole="button"
                accessibilityLabel={t('skip')}
              >
                <Text style={styles.skipButtonText}>{t('skip')}</Text>
              </Pressable>
            ) : null}
            {!manageMode ? (
              <View style={styles.audioFrame}>
                <AudioButton />
              </View>
            ) : null}
          </View>
        </View>

        <View
          style={styles.scrollArea}
          onLayout={(event) => setScrollVisibleHeight(event.nativeEvent.layout.height)}
        >
          <Animated.ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, height) => setScrollContentHeight(height)}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: false },
            )}
            scrollEventThrottle={16}
          >

            {!manageMode ? (
              <View style={styles.progressSection} accessibilityRole="summary">
                <Text style={styles.progressLabel}>
                  {t(STEP_LABELS[step - 1]).toUpperCase()}
                </Text>
                <View style={styles.progressTrack}>
                  {Array.from({ length: 6 }, (_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.progressSegment,
                        step > index + 1 && styles.progressSegmentComplete,
                      ]}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {children}
          </Animated.ScrollView>

          {scrollThumbHeight > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.scrollThumb,
                {
                  height: scrollThumbHeight,
                  transform: [{ translateY: scrollThumbPosition }],
                },
              ]}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowLanguageModal(false)}>
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('selectLanguage')}</Text>
            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[styles.languageRow, lang === language.code && styles.languageRowActive]}
                onPress={() => {
                  setLang(language.code);
                  setShowLanguageModal(false);
                }}
              >
                <Text style={styles.languageNative}>{language.abbreviation}</Text>
                <Text style={styles.languageName}>{t(language.label)}</Text>
                {lang === language.code ? <Text style={styles.languageTick}>✓</Text> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowDatePicker(false)}>
          <View style={styles.datePickerSheet}>
            <View style={styles.datePickerHeader}>
              <Text style={styles.languageTitle}>
                {calendarTarget?.type === 'vehicle'
                  ? t(calendarTarget.labelKey)
                  : t('dateOfBirth')}
              </Text>
              <Pressable
                onPress={() => setShowDatePicker(false)}
                accessibilityRole="button"
                accessibilityLabel={t('close')}
              >
                <Text style={styles.datePickerClose}>×</Text>
              </Pressable>
            </View>
            <View style={styles.calendarSelectors}>
              <Pressable
                style={styles.calendarSelector}
                onPress={() => setCalendarDropdown(calendarDropdown === 'month' ? null : 'month')}
                accessibilityRole="button"
              >
                <Text style={styles.calendarSelectorText}>{monthLabels[calendarMonth]}</Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
              <Pressable
                style={styles.calendarSelector}
                onPress={() => setCalendarDropdown(calendarDropdown === 'year' ? null : 'year')}
                accessibilityRole="button"
              >
                <Text style={styles.calendarSelectorText}>{calendarYear}</Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
            </View>
            {calendarDropdown === 'month' ? (
              <ScrollView style={styles.calendarDropdownList}>
                {monthLabels.map((month, index) => (
                  <Pressable
                    key={month}
                    style={[
                      styles.calendarDropdownItem,
                      index === calendarMonth && styles.calendarDropdownItemSelected,
                    ]}
                    onPress={() => {
                      setCalendarMonth(index);
                      setCalendarDropdown(null);
                    }}
                  >
                    <Text style={styles.calendarDropdownText}>{month}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : calendarDropdown === 'year' ? (
              <ScrollView style={styles.calendarDropdownList}>
                {selectableYears.map((year) => (
                  <Pressable
                    key={year}
                    style={[
                      styles.calendarDropdownItem,
                      year === calendarYear && styles.calendarDropdownItemSelected,
                    ]}
                    onPress={() => {
                      setCalendarYear(year);
                      setCalendarDropdown(null);
                    }}
                  >
                    <Text style={styles.calendarDropdownText}>{year}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <ScrollView style={styles.calendarDaysScroll}>
                <View style={styles.calendarWeekRow}>
                  {weekdayLabels.map((weekday, index) => (
                    <Text key={`${weekday}-${index}`} style={styles.calendarWeekday}>
                      {weekday}
                    </Text>
                  ))}
                </View>
                <View style={styles.calendarGrid}>
                  {calendarDays.map((day, index) => {
                    if (day === null) {
                      return <View key={`empty-${index}`} style={styles.calendarDayCell} />;
                    }
                    const futureDate =
                      calendarTarget?.type === 'dob' &&
                      new Date(calendarYear, calendarMonth, day) > latestSelectableDate;
                    const selected = day === selectedCalendarDay;
                    return (
                      <Pressable
                        key={`day-${day}`}
                        style={[
                          styles.calendarDayCell,
                          selected && styles.calendarDaySelected,
                          futureDate && styles.calendarDayDisabled,
                        ]}
                        onPress={() => selectCalendarDay(day, latestSelectableDate)}
                        disabled={futureDate}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: futureDate, selected }}
                      >
                        <Text
                          style={[
                            styles.calendarDayText,
                            selected && styles.calendarDayTextSelected,
                          ]}
                        >
                          {day}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loggingOut) setShowLogoutModal(false);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (!loggingOut) setShowLogoutModal(false);
          }}
        >
          <View style={[styles.languageSheet, { padding: 20 }]} onStartShouldSetResponder={() => true}>
            <Text style={styles.languageTitle}>{t('logoutConfirmTitle')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Pressable
                style={[
                  styles.continueButton,
                  { flex: 1, backgroundColor: palette.surface, borderWidth: 1.5, borderColor: palette.border },
                ]}
                onPress={() => setShowLogoutModal(false)}
                disabled={loggingOut}
                accessibilityRole="button"
                accessibilityLabel={t('cancel')}
              >
                <Text style={[styles.continueButtonText, { color: palette.text }]}>
                  {t('cancel').toUpperCase()}
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  { flex: 1 },
                  pressed && styles.pressed,
                ]}
                onPress={() => void handleConfirmLogout()}
                disabled={loggingOut}
                accessibilityRole="button"
                accessibilityLabel={t('logout')}
              >
                <Text style={styles.continueButtonText}>
                  {loggingOut ? t('loggingOut').toUpperCase() : t('logout').toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
};