import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { BackButton } from '../../../components/icons/HeaderIcons';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ReferralDetails'>;

const ReferralDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();

  useAudioScreen(t('referralDetailsBody'));

  return (
    <ScreenContainer>
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <BackButton
          onPress={() => navigation.goBack()}
          accessibilityLabel={t('back')}
        />
        <Text style={[styles.title, { color: palette.text }]}>
          {t('referralDetailsTitle')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>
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
