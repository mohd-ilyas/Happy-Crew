import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken, showAlert } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { OwnershipType, VehicleCategory, VehicleField } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ManageVehicles'>;

type SavedVehicleItem = {
  id: string;
  category: string;
  ownershipType: string;
  ownerConsent: boolean;
  rcNumber?: string | null;
  chassisNumber?: string | null;
  makerClass?: string | null;
  brandName?: string | null;
  bikeModel?: string | null;
  autoType?: string | null;
  carCategory?: string | null;
  commercialServiceType?: string | null;
  vehicleColor?: string | null;
  fuelType?: string | null;
  acAvailable?: string | null;
  passengerCapacity?: string | null;
  registrationState?: string | null;
  dateOfManufacture?: string | null;
  registrationDate?: string | null;
  insuranceProvider?: string | null;
  insurancePolicyNumber?: string | null;
  insuranceExpiryDate?: string | null;
  puccNumber?: string | null;
  puccExpiryDate?: string | null;
  permitName?: string | null;
  permitNumber?: string | null;
  permitIssuer?: string | null;
  permitCategory?: string | null;
  permitExpiryDate?: string | null;
  ownerName?: string | null;
  ownerAadhaar?: string | null;
  ownerMobile?: string | null;
  ownerRelationship?: string | null;
  ownerRelationshipOther?: string | null;
  rentalAgencyName?: string | null;
  rentalManagerName?: string | null;
  rentalAgencyNumber?: string | null;
  rentalAgencyAddress?: string | null;
  agreementExpiryDate?: string | null;
};

function formatIsoToDdMmYyyy(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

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
  const [savedVehicles, setSavedVehicles] = useState<SavedVehicleItem[]>([]);
  const [onboardingStatus, setOnboardingStatus] = useState<string>('draft');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const token = await requireSessionToken();
          const { driver } = await apiRequest<{
            driver: {
              onboardingStatus: string;
              vehicles?: SavedVehicleItem[];
              vehicle?: SavedVehicleItem | null;
            };
          }>('/api/drivers/me', { token });
          if (!active) return;

          setOnboardingStatus(driver.onboardingStatus);
          const list = driver.vehicles ?? (driver.vehicle ? [driver.vehicle] : []);
          setSavedVehicles(list);
        } catch {
          // Keep current state
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const isApproved = onboardingStatus === 'approved';
  const isRejected = onboardingStatus === 'rejected';
  const isPending = onboardingStatus === 'pending_verification';
  const isVehicleLocked = isApproved || isPending;

  const openSavedVehicle = (item: SavedVehicleItem) => {
    if (isVehicleLocked) {
      showAlert(
        isApproved ? 'Vehicle Approved' : 'Verification Pending',
        isApproved
          ? 'Your vehicle details have been approved and cannot be edited.'
          : 'Your vehicle details are under verification and cannot be edited until reviewed.',
      );
      return;
    }
    resetVehicleDetails();
    const cat = CATEGORY_TO_FRONT[item.category] ?? 'twoWheeler';
    const own = OWNERSHIP_TO_FRONT[item.ownershipType] ?? 'own';
    setVehicleCategory(cat);
    setOwnershipType(own);
    setOwnerConsent(Boolean(item.ownerConsent));

    const dateFields: (keyof SavedVehicleItem & VehicleField)[] = [
      'dateOfManufacture',
      'registrationDate',
      'insuranceExpiryDate',
      'puccExpiryDate',
      'permitExpiryDate',
      'agreementExpiryDate',
    ];
    const stringFields: (keyof SavedVehicleItem & VehicleField)[] = [
      'rcNumber',
      'chassisNumber',
      'makerClass',
      'brandName',
      'bikeModel',
      'autoType',
      'carCategory',
      'commercialServiceType',
      'vehicleColor',
      'fuelType',
      'acAvailable',
      'passengerCapacity',
      'registrationState',
      'insuranceProvider',
      'insurancePolicyNumber',
      'puccNumber',
      'permitName',
      'permitNumber',
      'permitIssuer',
      'permitCategory',
      'ownerName',
      'ownerAadhaar',
      'ownerMobile',
      'ownerRelationship',
      'ownerRelationshipOther',
      'rentalAgencyName',
      'rentalManagerName',
      'rentalAgencyNumber',
      'rentalAgencyAddress',
    ];

    for (const f of stringFields) {
      const val = item[f];
      if (typeof val === 'string' && val) updateVehicle(f, val);
    }
    for (const f of dateFields) {
      const formatted = formatIsoToDdMmYyyy(item[f] as string | null | undefined);
      if (formatted) updateVehicle(f, formatted);
    }

    navigation.navigate('VehicleDetails', { fromManage: true });
  };

  const handleAddVehicle = () => {
    resetVehicleDetails();
    setServiceOption(null);
    setServiceTier(null);
    navigation.navigate('ServiceSelection', { fromManage: true });
  };

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title="Manage Vehicle & KYC" />

      <ScrollView style={styles.body} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 20 }}>
        {isApproved ? (
          <View style={[styles.vehicleCard, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            <Text style={[styles.vehicleCardText, { color: palette.text, fontSize: 13 }]}>
              Vehicle KYC Approved — Vehicle details are locked and cannot be edited.
            </Text>
          </View>
        ) : isPending ? (
          <View style={[styles.vehicleCard, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            <Text style={[styles.vehicleCardText, { color: palette.text, fontSize: 13 }]}>
              Vehicle KYC Under Verification — Details are locked until reviewed.
            </Text>
          </View>
        ) : isRejected ? (
          <View style={[styles.vehicleCard, { borderColor: '#DC2626', backgroundColor: palette.surface }]}>
            <Text style={[styles.vehicleCardText, { color: '#DC2626', fontSize: 13 }]}>
              Vehicle KYC Rejected — Tap a vehicle below to edit and resubmit for KYC.
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} />
        ) : savedVehicles.length > 0 ? (
          savedVehicles.map((item, idx) => (
            <Pressable
              key={item.id}
              style={({ pressed }) => [
                styles.vehicleCard,
                { borderColor: palette.border, backgroundColor: palette.surface },
                pressed && !isVehicleLocked && styles.pressed,
              ]}
              onPress={() => openSavedVehicle(item)}
              accessibilityRole="button"
            >
              <Text style={[styles.vehicleCardText, { color: palette.text }]}>
                Vehicle {idx + 1} [{CATEGORY_LABELS[item.category] ?? item.category}]
                {isRejected
                  ? ' — Tap to Resubmit for KYC'
                  : isApproved
                    ? ' (Approved)'
                    : isPending
                      ? ' (Under Verification)'
                      : ''}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: palette.mutedText }]}>
            No vehicle added yet. Tap Add Vehicle below to register your vehicle.
          </Text>
        )}
      </ScrollView>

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
    marginHorizontal: 20,
    borderWidth: 2,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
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
