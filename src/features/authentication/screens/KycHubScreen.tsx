import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { useThemedStyles } from '../../../theme/useThemedStyles';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'KycHub'>;

const KycHubScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);

  const items: { label: string; route: 'PersonalKycView' | 'ManageVehicles' | 'BankKycView' }[] = [
    { label: t('personalKycTitle'), route: 'PersonalKycView' },
    { label: t('manageVehiclesAndKyc'), route: 'ManageVehicles' },
    { label: t('bankAccountKycTitle'), route: 'BankKycView' },
  ];

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title={t('kycTitle')} showAudio={false} />

      <View style={styles.body}>
        {items.map((item) => (
          <Pressable
            key={item.route}
            style={({ pressed }) => [
              styles.cardButton,
              { borderColor: palette.border, backgroundColor: palette.surface },
              pressed && styles.pressed,
            ]}
            onPress={() => navigation.navigate(item.route)}
            accessibilityRole="button"
          >
            <Text style={[styles.cardButtonText, { color: palette.text }]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.footer, { color: palette.mutedText }]}>
        © {t('companyFooterLlp')}
      </Text>
    </ScreenContainer>
  );
};

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 28,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
  },
  spacer: {
    width: 36,
  },
  body: {
    flex: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  cardButton: {
    borderWidth: 2,
    borderRadius: 10,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardButtonText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
  },
});

export default KycHubScreen;
