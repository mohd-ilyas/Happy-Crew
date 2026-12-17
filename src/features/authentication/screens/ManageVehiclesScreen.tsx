import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BackButton } from '../../../components/icons/HeaderIcons';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { OwnershipType, VehicleCategory } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ManageVehicles'>;

const CATEGORY_LABELS: Record<string, string> = {
  two_wheeler: '2 Wheeler',
  three_wheeler: '3 Wheeler',
  four_wheeler: '4 Wheeler',
  passenger_goods_auto: 'Passenger / Goods Auto',
};

const CATEGORY_TO_FRONT: Record<string, VehicleCategory> = {
  two_wheeler: 'twoWheeler',
  three_wheeler: 'threeWheeler',
  four_wheeler: 'fourWheeler',
  passenger_goods_auto: 'passengerGoodsAuto',
};

const SERVICE_TO_FRONT: Record<string, { option: '2W' | '3W' | '4W'; category: VehicleCategory }> = {
  two_wheeler: { option: '2W', category: 'twoWheeler' },
  three_wheeler: { option: '3W', category: 'threeWheeler' },
  four_wheeler: { option: '4W', category: 'fourWheeler' },
};

const TIER_TO_FRONT: Record<string, 'commercialVehicle' | 'privateVehicle'> = {
  commercial_vehicle: 'commercialVehicle',
  private_vehicle: 'privateVehicle',
};

const OWNERSHIP_TO_FRONT: Record<string, OwnershipType> = {
  own: 'own',
  friends_family: 'friendsFamily',
  rent: 'rent',
};

const ManageVehiclesScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const {
    setVehicleCategory,
    setOwnershipType,
    setOwnerConsent,
    updateVehicle,
    resetVehicleDetails,
    setServiceOption,
    setServiceTier,
  } = useSignUp();

  const [loading, setLoading] = useState(true);
  const [savedVehicle, setSavedVehicle] = useState<{
    category: string;
    ownershipType: string;
    ownerConsent: boolean;
    rcNumber?: string | null;
    brandName?: string | null;
    bikeModel?: string | null;
    carCategory?: string | null;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const token = await requireSessionToken();
          const { driver } = await apiRequest<{
            driver: {
              serviceOption: string | null;
              serviceTier: string | null;
              vehicle: typeof savedVehicle;
            };
          }>('/api/drivers/me', { token });
          if (!active) return;

          if (!driver.vehicle && driver.serviceOption) {
            const mapped = SERVICE_TO_FRONT[driver.serviceOption];
            if (mapped) {
              setServiceOption(mapped.option);
              setVehicleCategory(mapped.category);
            }
            if (driver.serviceTier && TIER_TO_FRONT[driver.serviceTier]) {
              setServiceTier(TIER_TO_FRONT[driver.serviceTier]);
            }
            navigation.replace('VehicleDetails');
            return;
          }

          setSavedVehicle(driver.vehicle ?? null);
        } catch {
          // Keep current state
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [navigation, setServiceOption, setServiceTier, setVehicleCategory]),
  );

  const openSavedVehicle = () => {
    if (!savedVehicle) return;
    const cat = CATEGORY_TO_FRONT[savedVehicle.category] ?? 'twoWheeler';
    const own = OWNERSHIP_TO_FRONT[savedVehicle.ownershipType] ?? 'own';
    setVehicleCategory(cat);
    setOwnershipType(own);
    setOwnerConsent(Boolean(savedVehicle.ownerConsent));
    if (savedVehicle.rcNumber) updateVehicle('rcNumber', savedVehicle.rcNumber);
    if (savedVehicle.brandName) updateVehicle('brandName', savedVehicle.brandName);
    if (savedVehicle.bikeModel) updateVehicle('bikeModel', savedVehicle.bikeModel);
    if (savedVehicle.carCategory) updateVehicle('carCategory', savedVehicle.carCategory);
    navigation.navigate('VehicleDetails');
  };

  const handleAddVehicle = () => {
    resetVehicleDetails();
    setServiceOption(null);
    setServiceTier(null);
    navigation.navigate('ServiceSelection');
  };

  return (
    <ScreenContainer style={styles.screen}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <Text style={[styles.title, { color: palette.text }]}>Manage Vehicle & KYC</Text>
        <View style={styles.spacer} />
      </View>

      <View style={styles.body}>
        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} />
        ) : savedVehicle ? (
          <Pressable
            style={({ pressed }) => [
              styles.vehicleCard,
              { borderColor: palette.border, backgroundColor: palette.surface },
              pressed && styles.pressed,
            ]}
            onPress={openSavedVehicle}
            accessibilityRole="button"
          >
            <Text style={[styles.vehicleCardText, { color: palette.text }]}>
              Vehicle 1 [{CATEGORY_LABELS[savedVehicle.category] ?? savedVehicle.category}]
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.emptyText, { color: palette.mutedText }]}>
            No vehicle added yet. Tap Add Vehicle below to register your vehicle.
          </Text>
        )}
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.addButton,
          { borderColor: palette.border, backgroundColor: palette.surface },
          pressed && styles.pressed,
        ]}
        onPress={handleAddVehicle}
        accessibilityRole="button"
      >
        <Text style={[styles.addButtonText, { color: palette.text }]}>Add Vehicle</Text>
      </Pressable>
    </ScreenContainer>
  );
};

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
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
  },
  vehicleCard: {
    borderWidth: 2,
    borderRadius: 10,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  vehicleCardText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 24,
  },
  addButton: {
    borderWidth: 2,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});

export default ManageVehiclesScreen;
