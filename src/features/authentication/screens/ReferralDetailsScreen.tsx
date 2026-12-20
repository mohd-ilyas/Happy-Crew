import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { AppHeader } from '../../../components/common/AppHeader';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';

const ReferralDetailsScreen: React.FC = () => {
  const { t } = useLang();
  const { palette } = useTheme();

  useAudioScreen(t('referralDetailsBody'));

  return (
    <ScreenContainer>
      <AppHeader title={t('referralDetailsTitle')} />
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={[styles.detailsCard, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={[styles.detailsText, { color: palette.text }]}>
            {t('referralDetailsBody')}
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  title: {
    flex: 1,
    marginHorizontal: 12,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 20,
  },
  detailsCard: {
    borderWidth: 1,
    padding: 16,
  },
  detailsText: {
    fontSize: 14,
    lineHeight: 22,
  },
});

export default ReferralDetailsScreen;
