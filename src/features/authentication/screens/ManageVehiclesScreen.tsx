import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppHeader } from '../../../components/common/AppHeader';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { OwnershipType, VehicleCategory, VehicleField } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ManageVehicles'>;

type SavedVehicleItem = {
  id: string;
  vehicleNumber?: number | null;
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
  hasInsurance?: boolean | null;
  insuranceAcknowledgement?: boolean;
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
  kycStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
};

function formatIsoToDdMmYyyy(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

const CATEGORY_LABEL_KEYS: Record<string, TranslationKey> = {
  two_wheeler: 'serviceTwoWheelerCard',
  three_wheeler: 'serviceThreeWheelerCard',
  four_wheeler: 'serviceFourWheelerCard',
  passenger_goods_auto: 'autoType',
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
  const { t } = useLang();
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
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [vehicleToDelete, setVehicleToDelete] = useState<{ item: SavedVehicleItem; index: number } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const token = await requireSessionToken();
          const { driver } = await apiRequest<{
            driver: {
              isBlocked?: boolean;
              blockReason?: string;
              vehicles?: SavedVehicleItem[];
              vehicle?: SavedVehicleItem | null;
            };
          }>('/api/drivers/me', { token });
          if (!active) return;

          setIsBlocked(Boolean(driver.isBlocked));
          setBlockReason(driver.blockReason ?? '');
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

  const openSavedVehicle = (item: SavedVehicleItem) => {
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
    if (typeof item.hasInsurance === 'boolean') {
      updateVehicle('hasInsurance', item.hasInsurance ? 'yes' : 'no');
    }
    if (item.insuranceAcknowledgement) {
      updateVehicle('insuranceAcknowledgement', 'yes');
    }

    navigation.navigate('VehicleDetails', {
      fromManage: true,
      readOnly: isBlocked || item.kycStatus !== 'rejected',
      vehicleId: item.id,
      rejectionReason: item.kycStatus === 'rejected' ? (item.rejectionReason ?? null) : null,
    });
  };

  const handleConfirmDelete = async () => {
    if (!vehicleToDelete || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const token = await requireSessionToken();
      await apiRequest(`/api/drivers/vehicles/${encodeURIComponent(vehicleToDelete.item.id)}`, {
        method: 'DELETE',
        token,
      });
      setSavedVehicles((prev) => prev.filter((v) => v.id !== vehicleToDelete.item.id));
      setVehicleToDelete(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete vehicle');
      setVehicleToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddVehicle = () => {
    if (isBlocked) return;
    resetVehicleDetails();
    setServiceOption(null);
    setServiceTier(null);
    navigation.navigate('ServiceSelection', { fromManage: true });
  };

  return (
    <ScreenContainer style={styles.screen}>
      <AppHeader title={t('manageVehicleAndKycTitle')} showAudio={false} />

      <ScrollView style={styles.body} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 20 }}>
        {isBlocked ? (
          <View style={{ borderWidth: 1.5, borderColor: '#DC2626', padding: 12 }}>
            <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>
              {blockReason
                ? `${t('accountBlockedReasonPrefix')} ${blockReason} — ${t('accountBlockedBody')}`
                : t('accountBlockedBody')}
            </Text>
          </View>
        ) : null}
        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} />
        ) : savedVehicles.length > 0 ? (
          savedVehicles.map((item, idx) => {
            const status = item.kycStatus ?? 'pending';
            const displayNumber = item.vehicleNumber ?? idx + 1;
            const canDelete = !isBlocked && (status === 'approved' || status === 'rejected');
            const statusLabel =
              status === 'approved'
                ? t('statusApproved')
                : status === 'rejected'
                  ? t('rejectedTapToResubmit')
                  : t('statusPending');
            const statusColor =
              status === 'approved'
                ? '#16A34A'
                : status === 'rejected'
                  ? '#DC2626'
                  : palette.mutedText;
            const categoryLabel = CATEGORY_LABEL_KEYS[item.category]
              ? t(CATEGORY_LABEL_KEYS[item.category])
              : item.category;

            return (
              <View
                key={item.id}
                style={[
                  styles.vehicleCard,
                  { borderColor: status === 'rejected' ? '#DC2626' : palette.border, backgroundColor: palette.surface },
                ]}
              >
                <Pressable
                  style={({ pressed }) => [styles.vehicleCardMain, pressed && styles.pressed]}
                  onPress={() => openSavedVehicle(item)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.vehicleCardText, { color: palette.text }]}>
                    {`${t('vehicleLabel')} ${displayNumber} [${categoryLabel}]`}
                  </Text>
                  <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                    {statusLabel}
                  </Text>
                  {status === 'rejected' && item.rejectionReason ? (
                    <Text style={{ color: '#DC2626', fontSize: 12, marginTop: 4 }}>
                      {`${t('accountBlockedReasonPrefix')} ${item.rejectionReason}`}
                    </Text>
                  ) : null}
                </Pressable>
                {canDelete ? (
                  <Pressable
                    style={({ pressed }) => [
                      styles.deleteButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setDeleteError('');
                      setVehicleToDelete({ item, index: displayNumber });
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })
        ) : (
          <Text style={[styles.emptyText, { color: palette.mutedText }]}>
            {t('noVehiclesAdded')}
          </Text>
        )}
        {deleteError ? (
          <Text style={{ color: '#DC2626', fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
            {deleteError}
          </Text>
        ) : null}
      </ScrollView>

      <Modal
        visible={Boolean(vehicleToDelete)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setVehicleToDelete(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>Delete Vehicle?</Text>
            <Text style={[styles.modalBody, { color: palette.mutedText }]}>
              {vehicleToDelete
                ? `Are you sure you want to delete Vehicle ${vehicleToDelete.index} [${
                    CATEGORY_LABEL_KEYS[vehicleToDelete.item.category]
                      ? t(CATEGORY_LABEL_KEYS[vehicleToDelete.item.category])
                      : vehicleToDelete.item.category
                  }]?`
                : ''}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.modalBtn,
                  { borderColor: palette.border },
                  pressed && styles.pressed,
                ]}
                onPress={() => setVehicleToDelete(null)}
                disabled={deleting}
                accessibilityRole="button"
              >
                <Text style={[styles.modalBtnText, { color: palette.text }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.modalBtn,
                  { borderColor: '#DC2626', backgroundColor: '#DC2626' },
                  pressed && styles.pressed,
                ]}
                onPress={handleConfirmDelete}
                disabled={deleting}
                accessibilityRole="button"
              >
                {deleting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Pressable
        style={({ pressed }) => [
          styles.addButton,
          { borderColor: palette.border, backgroundColor: palette.surface },
          isBlocked && { opacity: 0.4 },
          pressed && styles.pressed,
        ]}
        onPress={handleAddVehicle}
        disabled={isBlocked}
        accessibilityRole="button"
      >
        <Text style={[styles.addButtonText, { color: palette.text }]}>{t('addVehicle')}</Text>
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
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  vehicleCardMain: {
    flex: 1,
  },
  deleteButton: {
    borderWidth: 1.5,
    borderColor: '#DC2626',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  deleteButtonText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalBtn: {
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 18,
    minWidth: 84,
    alignItems: 'center',
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  vehicleCardText: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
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
