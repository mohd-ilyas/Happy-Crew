import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { supabase } from './supabase';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Home'>;
type TabKey = 'home' | 'history' | 'profile';

let homeChannelSeq = 0;

const AUDIO_ANNOUNCEMENT =
  'Happy Crew. Welcome back. Your profile is under verification. We will let you know once your verification is completed.';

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

  if (type === 'history') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 7v5l3 2m5-2a8 8 0 1 1-2.34-5.66M20 4v5h-5"
          stroke={color}
          strokeWidth={2}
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

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { palette } = useTheme();
  const { t } = useLang();
  const { form, setForm, crewId: contextCrewId, setCrewId: setContextCrewId } = useSignUp();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [isOnline, setIsOnline] = useState(true);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [driverId, setDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState(form.fullName || '');
  const [crewId, setCrewId] = useState(contextCrewId);
  const [onboardingStatus, setOnboardingStatus] = useState<string>('pending_verification');
  const [allKycReady, setAllKycReady] = useState(false);
  const [canGoOnline, setCanGoOnline] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockReason, setBlockReason] = useState<string | null>(null);
  const [isTogglingOnline, setIsTogglingOnline] = useState(false);

  useAudioScreen(AUDIO_ANNOUNCEMENT);

  const refreshDriverState = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const userId = sessionData.session?.user?.id ?? null;
      if (userId) setDriverId(userId);
      if (!token) return;
      const { driver } = await apiRequest<{
        driver: {
          fullName: string;
          crewId: string | null;
          onboardingStatus: string;
          isOnline: boolean;
          isBlocked?: boolean;
          blockReason?: string | null;
          allKycApproved?: boolean;
          canGoOnline?: boolean;
          kyc?: { verified?: boolean } | null;
          bank?: { id: string } | null;
          vehicles?: { id: string }[];
          vehicle?: { id: string } | null;
        };
      }>('/api/drivers/me', { token });
      if (driver.fullName) {
        setDriverName(driver.fullName);
        setForm((prev) => ({ ...prev, fullName: driver.fullName }));
      }
      if (driver.crewId) {
        setCrewId(driver.crewId);
        setContextCrewId(driver.crewId);
      }
      setOnboardingStatus(driver.onboardingStatus);
      const blocked = Boolean(driver.isBlocked);
      setIsBlocked(blocked);
      setBlockReason(driver.blockReason ?? null);
      const hasKycVerified = Boolean(driver.kyc?.verified);
      const hasBank = Boolean(driver.bank);
      const hasVehicle =
        (driver.vehicles && driver.vehicles.length > 0) || Boolean(driver.vehicle);
      const ready =
        typeof driver.allKycApproved === 'boolean'
          ? driver.allKycApproved
          : hasKycVerified && hasBank && hasVehicle;
      setAllKycReady(ready);
      const onlineEligible =
        typeof driver.canGoOnline === 'boolean' ? driver.canGoOnline : !blocked && ready;
      setCanGoOnline(onlineEligible);
      setIsOnline(onlineEligible ? driver.isOnline : false);
    } catch {
      // Keep context values if offline
    }
  }, [setContextCrewId, setForm]);

  useEffect(() => {
    if (!driverId) return;

    let active = true;
    const channelName = `driver-profile-${driverId}-${++homeChannelSeq}`;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      channel = supabase.channel(channelName);
      channel
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'driver_profiles',
            filter: `id=eq.${driverId}`,
          },
          () => {
            if (!active) return;
            void refreshDriverState();
          },
        )
        .subscribe((status, err) => {
          if (!active) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('[Realtime] Driver profile subscription issue:', status, err?.message ?? '');
          }
        });
    } catch (err) {
      console.warn('[Realtime] Failed to subscribe to driver profile updates:', err);
    }

    return () => {
      active = false;
      if (channel) {
        const channelToRemove = channel;
        void supabase.removeChannel(channelToRemove).catch(() => {});
      }
    };
  }, [driverId, refreshDriverState]);

  const handleToggleOnline = async () => {
    if (isTogglingOnline) return;
    if (isBlocked) {
      showAlert(
        'Account Blocked',
        blockReason
          ? `Your account is blocked: ${blockReason}`
          : 'Your account is blocked by an administrator.',
      );
      return;
    }
    if (!isOnline && !canGoOnline) {
      showAlert(
        'Verification Incomplete',
        'Personal KYC, Bank KYC, and at least one Vehicle KYC must be approved before going online.',
      );
      return;
    }
    const nextOnline = !isOnline;
    setIsOnline(nextOnline);
    setIsTogglingOnline(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        throw new Error('Session expired. Please log in again.');
      }
      await apiRequest('/api/drivers/me', {
        method: 'PATCH',
        token,
        body: { isOnline: nextOnline },
      });
    } catch (error) {
      setIsOnline(!nextOnline);
      const message = error instanceof Error ? error.message : 'Could not update online status';
      showAlert('Status Update Failed', message);
    } finally {
      setIsTogglingOnline(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setActiveTab('home');
      void refreshDriverState();
    }, [refreshDriverState])
  );

  const handleTabPress = (tab: TabKey) => {
    if (tab === 'profile') {
      navigation.navigate('Profile');
      return;
    }
    setActiveTab(tab);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brandArea}>
            <View style={[styles.brandBox, { borderColor: palette.border }]}>
              <Text style={styles.brand}>Happy{'\n'}Crew</Text>
            </View>
            <Text style={[styles.tagline, { color: palette.text }]}>
              {t('tagline').toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View style={[styles.speakerFrame, { borderColor: palette.border }]}>
              <View style={styles.speakerButton}>
                <AudioButton />
              </View>
            </View>
            <Pressable
              style={[styles.bellFrame, { borderColor: palette.border }]}
              onPress={() => setShowNotificationsModal(true)}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <BellIcon color={palette.text} />
              <View style={[styles.bellDot, { backgroundColor: palette.text }]} />
            </Pressable>
          </View>
        </View>

        <View style={styles.welcomeRow}>
          <View style={styles.welcome}>
            <Text style={[styles.greeting, { color: palette.text }]}>
              {driverName ? `Hey ${driverName.split(' ')[0]}!` : 'Welcome!'}
            </Text>
            <Text style={[styles.greeting, { color: palette.text }]}>Welcome Back</Text>
            {crewId ? (
              <Text style={[styles.verificationSubtext, { color: palette.text, marginTop: 4 }]}>
                Crew ID: {crewId}
              </Text>
            ) : null}
          </View>

          <View style={styles.toggleRow}>
            <Text
              style={[
                styles.toggleLabel,
                { color: isOnline ? palette.text : '#777777' },
                isOnline && styles.toggleLabelActive,
              ]}
            >
              Online
            </Text>
            <Pressable
              style={[
                styles.toggleTrack,
                {
                  borderColor: palette.border,
                  backgroundColor: isOnline ? palette.background : '#E5E5E5',
                },
              ]}
              onPress={handleToggleOnline}
              disabled={isTogglingOnline}
              accessibilityRole="switch"
              accessibilityState={{ checked: isOnline }}
              accessibilityLabel="Online or Offline status"
            >
              <View
                style={[
                  styles.toggleThumb,
                  {
                    borderColor: palette.border,
                    backgroundColor: isOnline ? palette.text : '#FFFFFF',
                  },
                  isOnline ? styles.toggleThumbLeft : styles.toggleThumbRight,
                ]}
              />
            </Pressable>
            <Text
              style={[
                styles.toggleLabel,
                { color: !isOnline ? palette.text : '#777777' },
                !isOnline && styles.toggleLabelActive,
              ]}
            >
              Offline
            </Text>
          </View>
        </View>

        <View style={styles.messageContainer}>
          <View style={[styles.statusCard, { borderColor: palette.border }]}>
            {activeTab === 'history' ? (
              <>
                <Text style={[styles.verificationTitle, { color: palette.text }]}>
                  No ride history yet
                </Text>
                <Text style={[styles.verificationSubtext, { color: palette.text }]}>
                  Your completed trips will appear here once verification finishes
                </Text>
              </>
            ) : isBlocked ? (
              <>
                <Text style={[styles.verificationTitle, { color: '#DC2626' }]}>
                  ACCOUNT BLOCKED
                </Text>
                <Text style={[styles.verificationSubtext, { color: palette.text }]}>
                  {blockReason
                    ? `Reason: ${blockReason}`
                    : 'Your account has been blocked by an administrator. Business actions are disabled.'}
                </Text>
              </>
            ) : (
              <>
                <Text style={[styles.verificationTitle, { color: palette.text }]}>
                  {allKycReady
                    ? "You're all set for your first ride in Happy Crew!"
                    : onboardingStatus === 'rejected'
                      ? 'Your Profile Needs Attention'
                      : 'Your Profile is under verification'}
                </Text>
                <Text style={[styles.verificationSubtext, { color: palette.text }]}>
                  {allKycReady
                    ? !isOnline
                      ? 'Go online to receive ride requests.'
                      : 'You are online and ready to receive ride requests.'
                    : onboardingStatus === 'rejected'
                      ? 'Please review your KYC and vehicle documents and resubmit'
                      : 'We will let you know once your verification is completed'}
                </Text>
              </>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomArea, { backgroundColor: palette.background }]}>
        <View style={[styles.bottomNav, { borderColor: palette.border }]}>
          <Pressable
            style={styles.navItem}
            onPress={() => handleTabPress('home')}
            accessibilityRole="button"
            accessibilityLabel="Home"
            accessibilityState={{ selected: activeTab === 'home' }}
          >
            <BottomIcon
              type="home"
              active={activeTab === 'home'}
              inactiveColor={palette.text}
            />
          </Pressable>
          <Pressable
            style={styles.navItem}
            onPress={() => handleTabPress('history')}
            accessibilityRole="button"
            accessibilityLabel="History"
            accessibilityState={{ selected: activeTab === 'history' }}
          >
            <BottomIcon
              type="history"
              active={activeTab === 'history'}
              inactiveColor={palette.text}
            />
          </Pressable>
          <Pressable
            style={styles.navItem}
            onPress={() => handleTabPress('profile')}
            accessibilityRole="button"
            accessibilityLabel="Profile"
            accessibilityState={{ selected: activeTab === 'profile' }}
          >
            <BottomIcon
              type="profile"
              active={activeTab === 'profile'}
              inactiveColor={palette.text}
            />
          </Pressable>
        </View>
        <Text style={[styles.footer, { color: palette.text }]}>
          {'\u00A9'} All Rights Reserved with EvoRES Technology LLP
        </Text>
      </View>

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
              { backgroundColor: palette.background, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.notificationTitle, { color: palette.text }]}>
              Notifications
            </Text>
            <View style={[styles.notificationItem, { borderColor: palette.border }]}>
              <Text style={[styles.notificationItemTitle, { color: palette.text }]}>
                Profile Verification Pending
              </Text>
              <Text style={[styles.notificationItemBody, { color: palette.text }]}>
                Your documents are under review. You will be notified once approved.
              </Text>
            </View>
            <Pressable
              style={styles.notificationCloseButton}
              onPress={() => setShowNotificationsModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.notificationCloseText}>CLOSE</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 16,
  },
  header: {
    minHeight: 56,
    marginTop: 12,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  brandArea: {
    alignItems: 'center',
  },
  brandBox: {
    width: 76,
    height: 46,
    borderWidth: 2,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  tagline: {
    width: 100,
    marginTop: 4,
    fontSize: 6,
    lineHeight: 7,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  headerActions: {
    position: 'absolute',
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
  },
  speakerFrame: {
    width: 38,
    height: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  speakerButton: {
    transform: [{ scale: 0.72 }],
  },
  bellFrame: {
    width: 38,
    height: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  welcome: {
    gap: 4,
  },
  greeting: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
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
  bottomArea: {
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