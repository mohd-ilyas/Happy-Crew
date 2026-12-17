import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { useThemedStyles } from '../../../theme/useThemedStyles';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'KycHub'>;

const KycHubScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);

  const items: { label: string; route: 'PersonalKycView' | 'ManageVehicles' | 'BankKycView' }[] = [
    { label: 'Personal KYC', route: 'PersonalKycView' },
    { label: 'Manage Vehicles & KYC', route: 'ManageVehicles' },
    { label: 'Bank Account KYC', route: 'BankKycView' },
  ];

  return (
    <ScreenContainer style={styles.screen}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <Text style={[styles.title, { color: palette.text }]}>KYC</Text>
        <View style={styles.spacer} />
      </View>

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
        © All Rights Reserved with EvoRES Technology LLP
      </Text>
    </ScreenContainer>
  );
};

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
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
