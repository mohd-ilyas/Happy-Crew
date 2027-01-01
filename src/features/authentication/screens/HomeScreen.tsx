
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';

import { AudioButton } from '../../../components/icons/HeaderIcons';
import { useAudioScreen } from '../../../context/AudioContext';
import { useLang } from '../../../context/LangContext';
import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, showAlert } from '../../../services/api';
import {
  presentLocalDeviceNotification,
  registerDeviceForPushNotifications,
} from '../../../services/deviceNotifications';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { supabase } from './supabase';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Home'>;

type TabKey = 'home' | 'schedule' | 'profile';

type KycStatus = 'pending' | 'approved' | 'rejected' | null;

let homeChannelSeq = 0;

function formatNotificationDateTime(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// ------------------------------------------------------
// Notification Icon
// ------------------------------------------------------

const BellIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9ZM13.73 21a2 2 0 0 1-3.46 0"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ------------------------------------------------------
// Bottom Navigation Icons
// ------------------------------------------------------

const BottomIcon: React.FC<{
  type: TabKey;
  active?: boolean;
  inactiveColor: string;
}> = ({ type, active = false, inactiveColor }) => {
  const color = active ? '#1686F8' : inactiveColor;

  if (type === 'home') {
    return (
      <Svg width={27} height={27} viewBox="0 0 24 24" fill="none">
        <Path d="m2 11 10-8 10 8v10h-7v-7H9v7H2V11Z" fill={color} />
        <Path d="M17 4h3v4l-3-2.4V4Z" fill={color} />
      </Svg>
    );
  }

  if (type === 'schedule') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={28} height={27} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9v-2a8 8 0 0 1 16 0v2H4Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {active ? <Path d="M4 19h16v2H4z" fill={color} /> : null}
    </Svg>
  );
};

// ------------------------------------------------------
// Home Screen
// ------------------------------------------------------

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();

  const { palette } = useTheme();
  const themedStyles = useThemedStyles(styles);
  const { lang, t } = useLang();
  const { width } = useWindowDimensions();

  const isCompactWidth = width < 380;
  const isTabletOrDesktop = width >= 768;
  const toggleTrackWidth = isCompactWidth ? 46 : isTabletOrDesktop ? 60 : 52;
  const toggleTrackHeight = isCompactWidth ? 26 : isTabletOrDesktop ? 32 : 28;
  const toggleThumbSize = isCompactWidth ? 18 : isTabletOrDesktop ? 22 : 20;
  const toggleLabelSize = isCompactWidth ? 10 : isTabletOrDesktop ? 12 : 11;

  const {
    form,
    setForm,
    setCrewId: setContextCrewId,
  } = useSignUp();

  // ----------------------------------------------------
  // State Management
  // ----------------------------------------------------

  const [activeTab, setActiveTab] = useState<TabKey>('home');

  const [isOnline, setIsOnline] = useState(false);
  const [isTogglingOnline, setIsTogglingOnline] = useState(false);

  const [showNotificationsModal, setShowNotificationsModal] =
    useState(false);

  const [driverId, setDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState(form.fullName || '');

  const [allKycReady, setAllKycReady] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);

  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState('');

  const [personalStatus, setPersonalStatus] =
    useState<KycStatus>(null);

  const [bankStatus, setBankStatus] =
    useState<KycStatus>(null);

  const [hasRejectedVehicle, setHasRejectedVehicle] =
    useState(false);

  const [rejectionReasons, setRejectionReasons] = useState<string[]>([]);
  const [personalRejectionReason, setPersonalRejectionReason] = useState('');
  const [personalReviewedAt, setPersonalReviewedAt] = useState<string | null>(null);
  const [bankRejectionReason, setBankRejectionReason] = useState('');
  const [bankReviewedAt, setBankReviewedAt] = useState<string | null>(null);
  const [blockTimestamp, setBlockTimestamp] = useState<string | null>(null);
  const [vehicleSummaries, setVehicleSummaries] = useState<
    {
      id: string;
      vehicleNumber?: number | null;
      kycStatus: Exclude<KycStatus, null>;
      rejectionReason?: string | null;
      reviewedAt?: string | null;
    }[]
  >([]);
  const [dbNotifications, setDbNotifications] = useState<
    { id: string; type: string; title: string; message: string; createdAt?: string }[]
  >([]);
  const [seenNotificationSignature, setSeenNotificationSignature] = useState('');
  const [seenSignatureLoaded, setSeenSignatureLoaded] = useState(false);

  const notificationKeys = [
    isBlocked ? `blocked:${blockReason}` : null,
    personalStatus === 'approved' || personalStatus === 'rejected'
      ? `personal:${personalStatus}:${personalRejectionReason}`
      : null,
    bankStatus === 'approved' || bankStatus === 'rejected'
      ? `bank:${bankStatus}:${bankRejectionReason}`
      : null,
    ...vehicleSummaries
      .filter((v) => v.kycStatus === 'approved' || v.kycStatus === 'rejected')
      .map((v) => `vehicle:${v.id}:${v.kycStatus}:${v.rejectionReason ?? ''}`),
    ...dbNotifications.map((n) => `db:${n.id}`),
  ].filter((item): item is string => Boolean(item));

  const notificationSignature = notificationKeys.join('|');
  const hasUnreadNotifications =
    seenSignatureLoaded &&
    notificationKeys.length > 0 &&
    notificationSignature !== seenNotificationSignature;

  useEffect(() => {
    if (!driverId) return;
    let active = true;
    AsyncStorage.getItem(`happy_crew_seen_notifications_${driverId}`)
      .then((stored) => {
        if (!active) return;
        setSeenNotificationSignature(stored ?? '');
        setSeenSignatureLoaded(true);
      })
      .catch(() => {
        if (active) setSeenSignatureLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [driverId]);

  useAudioScreen(t('homeAudioInstructions'));

  // ----------------------------------------------------
  // Synchronize Driver Information
  // ----------------------------------------------------

  const syncDriverSummary = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();

    const token = sessionData.session?.access_token;

    const userId = sessionData.session?.user?.id ?? null;

    if (userId) {
      setDriverId(userId);
    }

    if (!token) return;

    void registerDeviceForPushNotifications(token, userId);

    const { driver } = await apiRequest<{
      driver: {
        fullName: string;
        crewId: string | null;
        onboardingStatus: string;
        isOnline: boolean;
        isBlocked?: boolean;
        blockReason?: string;
        blockTime?: string | null;

        kyc?: {
          verified?: boolean;
          kycStatus?: KycStatus;
          rejectionReason?: string | null;
          reviewedAt?: string | null;
        } | null;

        bank?: {
          id: string;
          kycStatus?: KycStatus;
          rejectionReason?: string | null;
          reviewedAt?: string | null;
        } | null;

        vehicles?: {
          id: string;
          vehicleNumber?: number | null;
          kycStatus?: Exclude<KycStatus, null>;
          rejectionReason?: string | null;
          reviewedAt?: string | null;
        }[];

        vehicle?: {
          id: string;
          vehicleNumber?: number | null;
          kycStatus?: Exclude<KycStatus, null>;
          rejectionReason?: string | null;
          reviewedAt?: string | null;
        } | null;

        notifications?: {
          id: string;
          type: string;
          title: string;
          message: string;
          createdAt?: string;
        }[];
      };
    }>('/api/drivers/me', { token });

    // Driver name
    if (driver.fullName) {
      setDriverName(driver.fullName);

      setForm((prev) => ({
        ...prev,
        fullName: driver.fullName,
      }));
    }

    // Crew ID
    if (driver.crewId) {
      setContextCrewId(driver.crewId);
    }

    // Account blocking
    setIsBlocked(Boolean(driver.isBlocked));

    setBlockReason(driver.blockReason ?? '');
    setBlockTimestamp(driver.blockTime ?? null);

    // Personal KYC status
    const pStatus: KycStatus = driver.kyc?.verified
      ? 'approved'
      : (driver.kyc?.kycStatus ?? (driver.kyc ? 'pending' : null));

    // Bank KYC status
    const bStatus: KycStatus =
      driver.bank?.kycStatus ??
      (driver.bank ? 'pending' : null);

    // Vehicle KYC status
    const vehicleList =
      driver.vehicles ??
      (driver.vehicle ? [driver.vehicle] : []);

    const approvedVehicle = vehicleList.some(
      (vehicle) => vehicle.kycStatus === 'approved'
    );

    const rejectedVehicle = vehicleList.some(
      (vehicle) => vehicle.kycStatus === 'rejected'
    );

    // Update KYC states
    setPersonalStatus(pStatus);

    setBankStatus(bStatus);

    setHasRejectedVehicle(rejectedVehicle);
    setPersonalRejectionReason(
      pStatus === 'rejected' ? (driver.kyc?.rejectionReason ?? '') : ''
    );
    setPersonalReviewedAt(driver.kyc?.reviewedAt ?? null);
    setBankRejectionReason(
      bStatus === 'rejected' ? (driver.bank?.rejectionReason ?? '') : ''
    );
    setBankReviewedAt(driver.bank?.reviewedAt ?? null);
    setVehicleSummaries(
      vehicleList.map((v) => ({
        id: v.id,
        vehicleNumber: v.vehicleNumber,
        kycStatus: v.kycStatus ?? 'pending',
        rejectionReason: v.rejectionReason ?? null,
        reviewedAt: v.reviewedAt ?? null,
      }))
    );
    setDbNotifications(driver.notifications ?? []);

    if (userId) {
      const alertItems: { key: string; title: string; body: string; data?: Record<string, unknown> }[] = [];
      if (driver.isBlocked) {
        alertItems.push({
          key: `blocked:${driver.blockReason ?? ''}`,
          title: 'Account Blocked',
          body: driver.blockReason
            ? `Your account has been blocked. Reason: ${driver.blockReason}`
            : 'Your account has been blocked by Happy Crew support.',
          data: { type: 'account_status', status: 'BLOCKED' },
        });
      }
      if (pStatus === 'approved' || pStatus === 'rejected') {
        const pReason = pStatus === 'rejected' ? (driver.kyc?.rejectionReason ?? '') : '';
        alertItems.push({
          key: `personal:${pStatus}:${pReason}`,
          title: pStatus === 'approved' ? 'Personal KYC Approved' : 'Personal KYC Rejected',
          body:
            pStatus === 'approved'
              ? 'Your Personal KYC has been approved.'
              : pReason
                ? `Reason: ${pReason}`
                : 'Your Personal KYC was rejected. Please review and resubmit.',
          data: { type: 'kyc', section: 'personal', status: pStatus },
        });
      }
      if (bStatus === 'approved' || bStatus === 'rejected') {
        const bReason = bStatus === 'rejected' ? (driver.bank?.rejectionReason ?? '') : '';
        alertItems.push({
          key: `bank:${bStatus}:${bReason}`,
          title: bStatus === 'approved' ? 'Bank KYC Approved' : 'Bank KYC Rejected',
          body:
            bStatus === 'approved'
              ? 'Your Bank KYC has been approved.'
              : bReason
                ? `Reason: ${bReason}`
                : 'Your Bank KYC was rejected. Please review and resubmit.',
          data: { type: 'kyc', section: 'bank', status: bStatus },
        });
      }
      for (const v of vehicleList) {
        if (v.kycStatus === 'approved' || v.kycStatus === 'rejected') {
          const vNum = `Vehicle ${String(v.vehicleNumber ?? 1).padStart(2, '0')}`;
          alertItems.push({
            key: `vehicle:${v.id}:${v.kycStatus}:${v.rejectionReason ?? ''}`,
            title: `${vNum} KYC ${v.kycStatus === 'approved' ? 'Approved' : 'Rejected'}`,
            body:
              v.kycStatus === 'approved'
                ? `${vNum} KYC has been approved.`
                : v.rejectionReason
                  ? `Reason: ${v.rejectionReason}`
                  : `${vNum} KYC was rejected.`,
            data: { type: 'vehicle', vehicleId: v.id, status: v.kycStatus },
          });
        }
      }
      for (const n of driver.notifications ?? []) {
        alertItems.push({
          key: `db:${n.id}`,
          title: n.title,
          body: n.message,
          data: { type: n.type, notificationId: n.id },
        });
      }

      const storageKey = `happy_crew_device_notified_${userId}`;
      void AsyncStorage.getItem(storageKey)
        .then(async (raw) => {
          const currentKeys = alertItems.map((item) => item.key);
          if (raw === null) {
            await AsyncStorage.setItem(storageKey, JSON.stringify(currentKeys));
            return;
          }
          let knownKeys: string[] = [];
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) knownKeys = parsed.map(String);
          } catch {
            knownKeys = [];
          }
          const knownSet = new Set(knownKeys);
          const unseenItems = alertItems.filter((item) => !knownSet.has(item.key));
          if (unseenItems.length > 0) {
            const merged = Array.from(new Set([...knownKeys, ...currentKeys]));
            await AsyncStorage.setItem(storageKey, JSON.stringify(merged));
            if (AppState.currentState === 'active') {
              for (const item of unseenItems) {
                await presentLocalDeviceNotification(item);
              }
            }
          }
        })
        .catch(() => {});
    }

    const reasons: string[] = [];
    if (pStatus === 'rejected' && driver.kyc?.rejectionReason) {
      reasons.push(`Personal: ${driver.kyc.rejectionReason}`);
    }
    if (bStatus === 'rejected' && driver.bank?.rejectionReason) {
      reasons.push(`Bank: ${driver.bank.rejectionReason}`);
    }
    for (const v of vehicleList) {
      if (v.kycStatus === 'rejected' && v.rejectionReason) {
        reasons.push(`Vehicle: ${v.rejectionReason}`);
      }
    }
    setRejectionReasons(reasons);

    // Check whether all KYC requirements are completed
    const nextAllKycReady =
      !driver.isBlocked &&
      pStatus === 'approved' &&
      bStatus === 'approved' &&
      approvedVehicle;
    setAllKycReady(nextAllKycReady);

    const nextIsOnline = Boolean(driver.isOnline) && nextAllKycReady;
    setIsOnline(nextIsOnline);
    setStatusLoaded(true);

    void AsyncStorage.setItem(
      'homeStatusCache',
      JSON.stringify({
        driverName: driver.fullName ?? '',
        onboardingStatus: driver.onboardingStatus ?? 'pending_verification',
        allKycReady: nextAllKycReady,
        isBlocked: Boolean(driver.isBlocked),
        blockReason: driver.blockReason ?? '',
        personalStatus: pStatus,
        bankStatus: bStatus,
        hasRejectedVehicle: rejectedVehicle,
        rejectionReasons: reasons,
        isOnline: nextIsOnline,
      }),
    );
  }, [setContextCrewId, setForm]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('homeStatusCache');
        if (!active || !raw) return;
        const cached = JSON.parse(raw) as {
          driverId?: string;
          driverName?: string;
          onboardingStatus?: string;
          allKycReady?: boolean;
          isBlocked?: boolean;
          blockReason?: string;
          personalStatus?: KycStatus;
          bankStatus?: KycStatus;
          hasRejectedVehicle?: boolean;
          rejectionReasons?: string[];
          isOnline?: boolean;
        };
        if (cached.driverId) setDriverId(cached.driverId);
        if (cached.driverName) setDriverName(cached.driverName);
        if (typeof cached.allKycReady === 'boolean') setAllKycReady(cached.allKycReady);
        if (typeof cached.isBlocked === 'boolean') setIsBlocked(cached.isBlocked);
        if (typeof cached.blockReason === 'string') setBlockReason(cached.blockReason);
        if (cached.personalStatus !== undefined) setPersonalStatus(cached.personalStatus);
        if (cached.bankStatus !== undefined) setBankStatus(cached.bankStatus);
        if (typeof cached.hasRejectedVehicle === 'boolean') {
          setHasRejectedVehicle(cached.hasRejectedVehicle);
        }
        if (Array.isArray(cached.rejectionReasons)) {
          setRejectionReasons(cached.rejectionReasons);
        }
        if (typeof cached.isOnline === 'boolean') {
          setIsOnline(cached.isOnline && Boolean(cached.allKycReady) && !Boolean(cached.isBlocked));
        }
        setStatusLoaded(true);
      } catch {
        // Ignore corrupt cache
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // ----------------------------------------------------
  // Supabase Realtime Subscription
  // ----------------------------------------------------

  useEffect(() => {
    if (!driverId) return;

    let active = true;

    const channelName =
      `driver-profile-${driverId}-${++homeChannelSeq}`;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      channel = supabase.channel(channelName);

      // Driver profile updates
      channel
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'driver_profiles',
            filter: `id=eq.${driverId}`,
          },
          (payload) => {
            if (!active) return;

            const updated = payload.new as {
              full_name?: string;
              crew_id?: string | null;
              onboarding_status?: string;
              is_online?: boolean;
              is_blocked?: boolean;
              block_reason?: string | null;
            };

            // Update driver name
            if (updated.full_name) {
              setDriverName(updated.full_name);

              setForm((prev) => ({
                ...prev,
                fullName: updated.full_name!,
              }));
            }

            // Update crew ID
            if (updated.crew_id) {
              setContextCrewId(updated.crew_id);
            }

            // Update blocked status
            if (typeof updated.is_blocked === 'boolean') {
              setIsBlocked(updated.is_blocked);

              if (updated.is_blocked) {
                setIsOnline(false);
              }
            }

            if (typeof updated.block_reason === 'string') {
              setBlockReason(updated.block_reason);
            }

            // Update online status
            if (typeof updated.is_online === 'boolean') {
              setIsOnline(
                updated.is_online &&
                !Boolean(updated.is_blocked)
              );
            }

            // Refresh complete driver summary
            void syncDriverSummary().catch(() => { });
          }
        )

        // KYC review updates
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'cs_kyc_reviews',
            filter: `driver_id=eq.${driverId}`,
          },
          () => {
            if (!active) return;

            void syncDriverSummary().catch(() => { });
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'driver_kyc',
            filter: `driver_id=eq.${driverId}`,
          },
          () => {
            if (!active) return;

            void syncDriverSummary().catch(() => { });
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'driver_bank_details',
            filter: `driver_id=eq.${driverId}`,
          },
          () => {
            if (!active) return;

            void syncDriverSummary().catch(() => { });
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'driver_vehicles',
            filter: `driver_id=eq.${driverId}`,
          },
          () => {
            if (!active) return;

            void syncDriverSummary().catch(() => { });
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'driver_notifications',
            filter: `driver_id=eq.${driverId}`,
          },
          () => {
            if (!active) return;

            void syncDriverSummary().catch(() => { });
          }
        )

        .subscribe((status, err) => {
          if (!active) return;

          if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT'
          ) {
            console.warn(
              '[Realtime] Driver profile subscription issue:',
              status,
              err?.message ?? ''
            );
          }
        });
    } catch (err) {
      console.warn(
        '[Realtime] Failed to subscribe to driver profile updates:',
        err
      );
    }

    // Cleanup subscription
    return () => {
      active = false;

      if (channel) {
        const channelToRemove = channel;

        void supabase
          .removeChannel(channelToRemove)
          .catch(() => { });
      }
    };
  }, [
    driverId,
    setContextCrewId,
    setForm,
    syncDriverSummary,
  ]);

  // ----------------------------------------------------
  // Online / Offline Toggle
  // ----------------------------------------------------

  const canToggleOnline = statusLoaded && allKycReady && !isBlocked;

  const handleToggleOnline = async () => {
    if (isTogglingOnline || !canToggleOnline) return;

    const nextOnline = !isOnline;

    // Optimistic UI update
    setIsOnline(nextOnline);

    setIsTogglingOnline(true);

    try {
      const { data: sessionData } =
        await supabase.auth.getSession();

      const token = sessionData.session?.access_token;

      if (!token) {
        throw new Error(
          'Session expired. Please log in again.'
        );
      }

      await apiRequest('/api/drivers/me', {
        method: 'PATCH',
        token,
        body: {
          isOnline: nextOnline,
        },
      });
    } catch (error) {
      // Revert UI if API request fails
      setIsOnline(!nextOnline);

      const message =
        error instanceof Error
          ? error.message
          : 'Could not update online status';

      showAlert('Status Update Failed', message);
    } finally {
      setIsTogglingOnline(false);
    }
  };

  // ----------------------------------------------------
  // Refresh Driver Information on Screen Focus
  // ----------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      setActiveTab('home');

      let active = true;

      const refreshDriverSummary = async () => {
        try {
          if (!active) return;

          await syncDriverSummary();
        } catch (error) {
          console.warn(
            '[HomeScreen] Failed to refresh driver summary:',
            error
          );
        }
      };

      void refreshDriverSummary();

      return () => {
        active = false;
      };
    }, [syncDriverSummary])
  );

  // ----------------------------------------------------
  // Bottom Navigation
  // ----------------------------------------------------

  const handleTabPress = (tab: TabKey) => {
    if (tab === 'schedule') return;
    if (tab === 'profile') {
      navigation.navigate('Profile');
      return;
    }

    setActiveTab(tab);
  };

  // ----------------------------------------------------
  // Render UI
  // ----------------------------------------------------

  return (
    <SafeAreaView
      style={[
        styles.screen,
        { backgroundColor: palette.background },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: palette.inverseBackground },
        ]}
      >
        <View style={styles.headerSpacerLeft} />

        <View style={styles.brandArea}>
          <View
            style={[
              styles.brandBox,
              {
                backgroundColor: palette.inverseBackground,
                borderColor: palette.inverseText,
              },
            ]}
          >
            <Text
              style={[
                styles.brand,
                { color: palette.inverseText },
                lang === 'te' && { lineHeight: 18 },
              ]}
            >
              {t('brandLogoLines')}
            </Text>
          </View>

          <Text
            style={[
              styles.tagline,
              { color: palette.inverseText },
            ]}
          >
            {t('tagline').toUpperCase()}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <AudioButton />

          <Pressable
            style={[
              styles.bellFrame,
              { backgroundColor: palette.surface },
            ]}
            onPress={() => {
              setShowNotificationsModal(true);
              if (notificationSignature) {
                setSeenNotificationSignature(notificationSignature);
                if (driverId) {
                  void AsyncStorage.setItem(
                    `happy_crew_seen_notifications_${driverId}`,
                    notificationSignature,
                  ).catch(() => { });
                }
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <BellIcon color={palette.text} />

            {hasUnreadNotifications ? (
              <View
                style={[
                  styles.bellDot,
                  { backgroundColor: '#DC2626' },
                ]}
              />
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: isCompactWidth ? 12 : isTabletOrDesktop ? 28 : 16,
            maxWidth: isTabletOrDesktop ? 640 : undefined,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Section */}
        <View
          style={[
            styles.welcomeRow,
            {
              flexWrap: isCompactWidth ? 'wrap' : 'nowrap',
              alignItems: isCompactWidth ? 'flex-start' : 'center',
              rowGap: 10,
              columnGap: 12,
            },
          ]}
        >
          <View style={styles.welcome}>
            <Text
              style={[
                styles.greeting,
                { color: palette.text, fontSize: isCompactWidth ? 13 : isTabletOrDesktop ? 16 : 14 },
              ]}
            >
              {driverName
                ? t('heyNameGreeting').replace('{name}', driverName.split(' ')[0])
                : t('welcomeGreeting')}
            </Text>

            <Text
              style={[
                styles.greeting,
                { color: palette.text, fontSize: isCompactWidth ? 13 : isTabletOrDesktop ? 16 : 14 },
              ]}
            >
              {t('welcomeBack')}
            </Text>
          </View>

          {/* Online / Offline Toggle */}
          <View style={[styles.toggleRow, !canToggleOnline && { opacity: 0.4 }]}>
            <Pressable
              onPress={() => {
                if (!isOnline && !isTogglingOnline && canToggleOnline) {
                  void handleToggleOnline();
                }
              }}
              hitSlop={6}
              disabled={isTogglingOnline || !canToggleOnline}
            >
              <Text
                style={[
                  styles.toggleLabel,
                  {
                    fontSize: toggleLabelSize,
                    color: isOnline ? palette.text : palette.mutedText,
                  },
                  isOnline && styles.toggleLabelActive,
                ]}
                numberOfLines={1}
              >
                {t('onlineLabel')}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.toggleTrack,
                {
                  width: toggleTrackWidth,
                  height: toggleTrackHeight,
                  borderRadius: toggleTrackHeight / 2,
                  borderColor: palette.border,
                  backgroundColor: isOnline
                    ? palette.background
                    : palette.subtleSurface,
                },
              ]}
              onPress={handleToggleOnline}
              hitSlop={8}
              disabled={isTogglingOnline || !canToggleOnline}
              accessibilityRole="switch"
              accessibilityState={{
                checked: isOnline,
                disabled: isTogglingOnline || !canToggleOnline,
              }}
              accessibilityLabel="Online or Offline status"
            >
              <View
                style={[
                  styles.toggleThumb,
                  {
                    width: toggleThumbSize,
                    height: toggleThumbSize,
                    borderRadius: toggleThumbSize / 2,
                    borderColor: palette.border,
                    backgroundColor: isOnline
                      ? palette.text
                      : palette.surface,
                  },
                  isOnline
                    ? styles.toggleThumbLeft
                    : styles.toggleThumbRight,
                ]}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                if (isOnline && !isTogglingOnline && canToggleOnline) {
                  void handleToggleOnline();
                }
              }}
              hitSlop={6}
              disabled={isTogglingOnline || !canToggleOnline}
            >
              <Text
                style={[
                  styles.toggleLabel,
                  {
                    fontSize: toggleLabelSize,
                    color: !isOnline ? palette.text : palette.mutedText,
                  },
                  !isOnline && styles.toggleLabelActive,
                ]}
                numberOfLines={1}
              >
                {t('offlineLabel')}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Status / Verification Card */}
        <View style={styles.messageContainer}>
          <View
            style={[
              styles.statusCard,
              {
                borderColor: palette.border,
                backgroundColor: palette.surface,
              },
            ]}
          >
            {!statusLoaded ? (
              <ActivityIndicator color={palette.text} />
            ) : isBlocked ? (
              /* Blocked Account */
              <>
                <Text
                  style={[
                    styles.verificationTitle,
                    { color: '#DC2626' },
                  ]}
                >
                  {t('accountBlockedTitle')}
                </Text>

                <Text
                  style={[
                    styles.verificationSubtext,
                    { color: palette.text },
                  ]}
                >
                  {blockReason
                    ? `${t('accountBlockedReasonPrefix')} ${blockReason}\n\n${t('accountBlockedBody')}`
                    : t('accountBlockedBody')}
                </Text>
              </>
            ) : allKycReady ? (
              /* All KYC Approved */
              <>
                <Text
                  style={[
                    styles.verificationTitle,
                    { color: palette.text },
                  ]}
                >
                  {t('allSetFirstRide')}
                </Text>

                {!isOnline ? (
                  <Text
                    style={[
                      styles.verificationSubtext,
                      { color: palette.text },
                    ]}
                  >
                    {t('goOnlineForRequests')}
                  </Text>
                ) : null}
              </>
            ) : (
              personalStatus === 'rejected' ||
              bankStatus === 'rejected' ||
              hasRejectedVehicle
            ) ? (
              /* Rejected KYC */
              <>
                {personalStatus === 'approved' ? (
                  <Text
                    style={[
                      styles.verificationSubtext,
                      { color: '#16A34A', fontWeight: '700', marginBottom: 4 },
                    ]}
                  >
                    {t('personalKycApproved')}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.verificationTitle,
                    { color: '#DC2626' },
                  ]}
                >
                  {[
                    personalStatus === 'rejected'
                      ? t('personalKycRejected')
                      : null,

                    bankStatus === 'rejected'
                      ? t('bankKycRejected')
                      : null,

                    hasRejectedVehicle
                      ? t('vehicleKycRejected')
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' • ') || t('profileNeedsAttention')}
                </Text>

                <Text
                  style={[
                    styles.verificationSubtext,
                    { color: palette.text },
                  ]}
                >
                  {rejectionReasons.length > 0
                    ? `${rejectionReasons.join('\n')}\n${t('openProfileKycToEdit')}`
                    : t('openProfileKycToEdit')}
                </Text>
              </>
            ) : (
              /* Pending Verification */
              <>
                <Text
                  style={[
                    styles.verificationTitle,
                    { color: palette.text },
                  ]}
                >
                  {personalStatus === 'approved'
                    ? t('personalKycApproved')
                    : t('profileUnderVerification')}
                </Text>

                <Text
                  style={[
                    styles.verificationSubtext,
                    { color: palette.text },
                  ]}
                >
                  {personalStatus === 'approved'
                    ? t('bankOrVehicleUnderVerification')
                    : t('verificationNotifyLater')}
                </Text>
              </>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View
        style={[
          styles.bottomArea,
          { backgroundColor: palette.background },
        ]}
      >
        <View
          style={[
            styles.bottomNav,
            { borderColor: palette.border },
          ]}
        >
          {/* Home */}
          <Pressable
            style={styles.navItem}
            onPress={() => handleTabPress('home')}
            accessibilityRole="button"
            accessibilityLabel="Home"
            accessibilityState={{
              selected: activeTab === 'home',
            }}
          >
            <BottomIcon
              type="home"
              active={activeTab === 'home'}
              inactiveColor={palette.text}
            />
          </Pressable>

          {/* Schedule (Disabled) */}
          <Pressable
            style={[styles.navItem, { opacity: 0.35 }]}
            disabled
            accessibilityRole="button"
            accessibilityLabel="Schedule"
            accessibilityState={{
              disabled: true,
              selected: false,
            }}
          >
            <BottomIcon
              type="schedule"
              active={false}
              inactiveColor={palette.mutedText}
            />
          </Pressable>

          {/* Profile */}
          <Pressable
            style={styles.navItem}
            onPress={() => handleTabPress('profile')}
            accessibilityRole="button"
            accessibilityLabel="Profile"
            accessibilityState={{
              selected: activeTab === 'profile',
            }}
          >
            <BottomIcon
              type="profile"
              active={activeTab === 'profile'}
              inactiveColor={palette.text}
            />
          </Pressable>
        </View>

        <Text
          style={[
            styles.footer,
            { color: palette.text },
          ]}
        >
          {'\u00A9'} {t('companyFooterLlp')}
        </Text>
      </View>

      {/* Notifications Modal */}
      <Modal
        visible={showNotificationsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotificationsModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowNotificationsModal(false)}
        >
          <View
            style={[
              styles.notificationSheet,
              {
                backgroundColor: palette.background,
                borderColor: palette.border,
              },
            ]}
          >
            <Text
              style={[
                styles.notificationTitle,
                { color: palette.text },
              ]}
            >
              {t('notificationsTitle')}
            </Text>

            <ScrollView
              style={{ maxHeight: 420 }}
              showsVerticalScrollIndicator={false}
            >
              {!statusLoaded ? (
                <ActivityIndicator color={palette.text} />
              ) : isBlocked ? (
                <View
                  style={[
                    styles.notificationItem,
                    { borderColor: '#DC2626', marginBottom: 10 },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationItemTitle,
                      { color: '#DC2626' },
                    ]}
                  >
                    Account Blocked [BLOCKED]
                  </Text>
                  <Text
                    style={[
                      styles.notificationItemBody,
                      { color: palette.text },
                    ]}
                  >
                    {blockReason
                      ? `Reason: ${blockReason}`
                      : 'Your account has been paused by support.'}
                  </Text>
                  {formatNotificationDateTime(blockTimestamp) ? (
                    <Text
                      style={{
                        fontSize: 10,
                        color: palette.mutedText,
                        marginTop: 4,
                      }}
                    >
                      {formatNotificationDateTime(blockTimestamp)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {dbNotifications.map((notif) => (
                <View
                  key={notif.id}
                  style={[
                    styles.notificationItem,
                    { borderColor: palette.border, marginBottom: 10 },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationItemTitle,
                      { color: '#16A34A' },
                    ]}
                  >
                    {notif.title}
                  </Text>
                  <Text
                    style={[
                      styles.notificationItemBody,
                      { color: palette.text },
                    ]}
                  >
                    {notif.message}
                  </Text>
                  {formatNotificationDateTime(notif.createdAt) ? (
                    <Text
                      style={{
                        fontSize: 10,
                        color: palette.mutedText,
                        marginTop: 4,
                      }}
                    >
                      {formatNotificationDateTime(notif.createdAt)}
                    </Text>
                  ) : null}
                </View>
              ))}

              {personalStatus === 'approved' || personalStatus === 'rejected' ? (
                <View
                  style={[
                    styles.notificationItem,
                    {
                      borderColor:
                        personalStatus === 'rejected'
                          ? '#DC2626'
                          : palette.border,
                      marginBottom: 10,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationItemTitle,
                      {
                        color:
                          personalStatus === 'approved'
                            ? '#16A34A'
                            : '#DC2626',
                      },
                    ]}
                  >
                    {`Personal KYC — ${personalStatus.toUpperCase()}`}
                  </Text>
                  <Text
                    style={[
                      styles.notificationItemBody,
                      { color: palette.text },
                    ]}
                  >
                    {personalStatus === 'approved'
                      ? 'Personal KYC has been approved.'
                      : personalRejectionReason
                        ? `Reason: ${personalRejectionReason}`
                        : 'Personal KYC was rejected. Please edit and resubmit.'}
                  </Text>
                  {formatNotificationDateTime(personalReviewedAt) ? (
                    <Text
                      style={{
                        fontSize: 10,
                        color: palette.mutedText,
                        marginTop: 4,
                      }}
                    >
                      {formatNotificationDateTime(personalReviewedAt)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {bankStatus === 'approved' || bankStatus === 'rejected' ? (
                <View
                  style={[
                    styles.notificationItem,
                    {
                      borderColor:
                        bankStatus === 'rejected'
                          ? '#DC2626'
                          : palette.border,
                      marginBottom: 10,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationItemTitle,
                      {
                        color:
                          bankStatus === 'approved'
                            ? '#16A34A'
                            : '#DC2626',
                      },
                    ]}
                  >
                    {`Bank KYC — ${bankStatus.toUpperCase()}`}
                  </Text>
                  <Text
                    style={[
                      styles.notificationItemBody,
                      { color: palette.text },
                    ]}
                  >
                    {bankStatus === 'approved'
                      ? 'Bank KYC has been approved.'
                      : bankRejectionReason
                        ? `Reason: ${bankRejectionReason}`
                        : 'Bank KYC was rejected. Please edit and resubmit.'}
                  </Text>
                  {formatNotificationDateTime(bankReviewedAt) ? (
                    <Text
                      style={{
                        fontSize: 10,
                        color: palette.mutedText,
                        marginTop: 4,
                      }}
                    >
                      {formatNotificationDateTime(bankReviewedAt)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {vehicleSummaries
                .filter((v) => v.kycStatus === 'approved' || v.kycStatus === 'rejected')
                .map((v, idx) => {
                  const label = `Vehicle ${v.vehicleNumber ?? idx + 1} KYC — ${v.kycStatus.toUpperCase()}`;
                  const vTime = formatNotificationDateTime(v.reviewedAt);
                  return (
                    <View
                      key={v.id}
                      style={[
                        styles.notificationItem,
                        {
                          borderColor:
                            v.kycStatus === 'rejected'
                              ? '#DC2626'
                              : palette.border,
                          marginBottom: 10,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.notificationItemTitle,
                          {
                            color:
                              v.kycStatus === 'approved'
                                ? '#16A34A'
                                : '#DC2626',
                          },
                        ]}
                      >
                        {label}
                      </Text>
                      <Text
                        style={[
                          styles.notificationItemBody,
                          { color: palette.text },
                        ]}
                      >
                        {v.kycStatus === 'approved'
                          ? `Vehicle ${v.vehicleNumber ?? idx + 1} KYC has been approved.`
                          : v.rejectionReason
                            ? `Reason: ${v.rejectionReason}`
                            : `Vehicle ${v.vehicleNumber ?? idx + 1} KYC was rejected. Please edit and resubmit.`}
                      </Text>
                      {vTime ? (
                        <Text
                          style={{
                            fontSize: 10,
                            color: palette.mutedText,
                            marginTop: 4,
                          }}
                        >
                          {vTime}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}

              {!isBlocked &&
                personalStatus !== 'approved' &&
                personalStatus !== 'rejected' &&
                bankStatus !== 'approved' &&
                bankStatus !== 'rejected' &&
                !vehicleSummaries.some(
                  (v) => v.kycStatus === 'approved' || v.kycStatus === 'rejected',
                ) &&
                dbNotifications.length === 0 ? (
                <View
                  style={[
                    styles.notificationItem,
                    { borderColor: palette.border },
                  ]}
                >
                  <Text
                    style={[
                      styles.notificationItemTitle,
                      { color: palette.text },
                    ]}
                  >
                    No Notifications
                  </Text>

                  <Text
                    style={[
                      styles.notificationItemBody,
                      { color: palette.text },
                    ]}
                  >
                    You have no notifications yet.
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <Pressable
              style={themedStyles.notificationCloseButton}
              onPress={() => setShowNotificationsModal(false)}
              accessibilityRole="button"
            >
              <Text style={themedStyles.notificationCloseText}>
                {t('close').toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

// ------------------------------------------------------
// Styles
// ------------------------------------------------------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
  },

  // Header
  header: {
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerSpacerLeft: {
    width: 96,
  },

  brandArea: {
    alignItems: 'center',
  },

  brandBox: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 6,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },

  brand: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 14,
    fontWeight: '800',
    textAlign: 'center',
  },

  tagline: {
    marginTop: 4,
    color: '#FFFFFF',
    fontSize: 6.5,
    lineHeight: 8,
    fontWeight: '700',
    letterSpacing: 0.7,
    textAlign: 'center',
  },

  headerActions: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    columnGap: 8,
  },

  bellFrame: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Welcome
  welcomeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 10,
    marginBottom: 20,
  },

  welcome: {
    flex: 1,
    minWidth: 140,
    gap: 4,
  },

  greeting: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },

  // Online / Offline Toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    columnGap: 8,
    marginTop: 2,
  },

  toggleLabel: {
    fontSize: 10,
    fontWeight: '600',
  },

  toggleLabelActive: {
    fontWeight: '800',
  },

  toggleTrack: {
    width: 46,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },

  toggleThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },

  toggleThumbLeft: {
    alignSelf: 'flex-start',
  },

  toggleThumbRight: {
    alignSelf: 'flex-end',
  },

  // Status Card
  messageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },

  statusCard: {
    width: '100%',
    borderWidth: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 22,
    borderRadius: 8,
    alignItems: 'center',
    gap: 10,
  },

  verificationTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
  },

  verificationSubtext: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 250,
  },

  // Bottom Navigation
  bottomArea: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
  },

  bottomNav: {
    height: 48,
    borderWidth: 1.5,
    borderRadius: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },

  navItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footer: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 13,
  },

  // Notifications Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  notificationSheet: {
    width: '100%',
    maxWidth: 320,
    borderWidth: 2,
    padding: 16,
  },

  notificationTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },

  notificationItem: {
    borderWidth: 1.5,
    padding: 12,
    marginBottom: 14,
  },

  notificationItemTitle: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 4,
  },

  notificationItemBody: {
    fontSize: 10,
    lineHeight: 15,
  },

  notificationCloseButton: {
    minHeight: 36,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },

  notificationCloseText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
});

export default HomeScreen;
