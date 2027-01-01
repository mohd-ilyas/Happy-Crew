import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';

import { AuthStackParamList } from '../../../navigation/types';
import { useLang } from '../../../context/LangContext';
import { useSignUp } from '../../../context/SignUpContext';
import { useTheme } from '../../../context/ThemeContext';
import { apiRequest } from '../../../services/api';
import { unregisterDevicePushToken } from '../../../services/deviceNotifications';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { supabase } from './supabase';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'Profile'>;
type TabKey = 'home' | 'schedule' | 'profile';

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

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const { form, setForm, crewId: contextCrewId, setCrewId: setContextCrewId, setIdentity, setBank, setServiceOption, setServiceTier, setVehicleCategory, resetAllSignUp } = useSignUp();
  const [driverName, setDriverName] = useState(form.fullName);
  const [crewId, setCrewId] = useState(contextCrewId);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [noVehicleAdded, setNoVehicleAdded] = useState(false);
  const [incompleteSteps, setIncompleteSteps] = useState<{ labelKey: 'completePersonalKyc' | 'completeBankKyc'; route: 'KycDetails' | 'BankDetails' }[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData.session?.access_token;
          if (!token) return;
          const { driver } = await apiRequest<{
            driver: {
              crewId: string | null;
              fullName: string;
              serviceOption: string | null;
              serviceTier: string | null;
              kyc: {
                aadhaarNumber: string;
                panNumber: string;
                drivingLicenseNumber: string;
              } | null;
              bank: {
                upiId: string | null;
                accountHolderName: string;
                accountNumber: string;
                ifscCode: string;
                bankName: string;
                branchName: string | null;
              } | null;
              vehicle: { id: string } | null;
              vehicles?: { id: string }[];
              documents?: { field: string }[];
            };
          }>('/api/drivers/me', { token });
          if (!active) return;
          if (driver.fullName) {
            setDriverName(driver.fullName);
            setForm((prev) => ({ ...prev, fullName: driver.fullName }));
          }
          if (driver.crewId) {
            setCrewId(driver.crewId);
            setContextCrewId(driver.crewId);
          }
          const missing: { labelKey: 'completePersonalKyc' | 'completeBankKyc'; route: 'KycDetails' | 'BankDetails' }[] = [];
          if (!driver.kyc) missing.push({ labelKey: 'completePersonalKyc', route: 'KycDetails' });
          if (!driver.bank) missing.push({ labelKey: 'completeBankKyc', route: 'BankDetails' });
          setIncompleteSteps(missing);
          const hasVehicle = (driver.vehicles && driver.vehicles.length > 0) || Boolean(driver.vehicle);
          setNoVehicleAdded(!hasVehicle);

          const hasProfilePhoto = driver.documents?.some((d) => d.field === 'profile_photo');
          if (hasProfilePhoto) {
            apiRequest<{ viewUrl: string }>('/api/documents/profile_photo/view-url', { token })
              .then((res) => {
                if (active) setProfilePhotoUrl(res.viewUrl);
              })
              .catch(() => { });
          } else {
            setProfilePhotoUrl('');
          }
          if (driver.serviceOption) {
            const map: Record<string, { option: '2W' | '3W' | '4W'; category: 'twoWheeler' | 'threeWheeler' | 'fourWheeler' }> = {
              two_wheeler: { option: '2W', category: 'twoWheeler' },
              three_wheeler: { option: '3W', category: 'threeWheeler' },
              four_wheeler: { option: '4W', category: 'fourWheeler' },
            };
            const matched = map[driver.serviceOption];
            if (matched) {
              setServiceOption(matched.option);
              setVehicleCategory(matched.category);
            }
            if (driver.serviceTier === 'commercial_vehicle') setServiceTier('commercialVehicle');
            else if (driver.serviceTier === 'private_vehicle') setServiceTier('privateVehicle');
          }
          if (driver.kyc) {
            setIdentity({
              aadhaarNumber: driver.kyc.aadhaarNumber,
              panNumber: driver.kyc.panNumber,
              drivingLicenseNumber: driver.kyc.drivingLicenseNumber,
            });
          }
          if (driver.bank) {
            setBank({
              upiId: driver.bank.upiId ?? '',
              bankAccountHolderName: driver.bank.accountHolderName,
              accountNumber: driver.bank.accountNumber,
              ifscCode: driver.bank.ifscCode,
              bankName: driver.bank.bankName,
              branchName: driver.bank.branchName ?? '',
            });
          }
        } catch {
          // Keep default if offline
        }
      })();
      return () => {
        active = false;
      };
    }, [setBank, setContextCrewId, setForm, setIdentity, setServiceOption, setServiceTier, setVehicleCategory]),
  );

  const menu = [
    { key: 'Wallet', label: t('menuWallet') },
    { key: 'History', label: t('menuHistory') },
    { key: 'KYC', label: t('menuKyc') },
    { key: 'Customer Support', label: t('menuCustomerSupport') },
    { key: 'Help', label: t('menuHelp') },
    { key: 'Announcements', label: t('menuAnnouncements') },
    { key: 'Settings', label: t('menuSettings') },
    { key: 'Terms & Conditions', label: t('termsHeading') },
    { key: 'About', label: t('menuAbout') },
  ] as const;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <Pressable
          style={[styles.profileCard, { borderColor: palette.border, backgroundColor: palette.surface }]}
          onPress={() => navigation.navigate('Account')}
          accessibilityRole="button"
        >
          <View style={[styles.profileIcon, { borderColor: palette.border, overflow: 'hidden' }]}>
            {profilePhotoUrl ? (
              <Image
                source={{ uri: profilePhotoUrl }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <Svg width={44} height={44} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21v-2a7.5 7.5 0 0 1 15 0v2"
                  stroke={palette.text}
                  strokeWidth={1.5}
                />
              </Svg>
            )}
          </View>
          <View style={styles.profileDetails}>
            <Text style={[styles.profileName, { color: palette.text }]}>{driverName || ' '}</Text>
            <Text style={[styles.profileMeta, { color: palette.mutedText }]}>
              {t('noRatingsYet')}
            </Text>
          </View>
          <View style={styles.crewIdInfo} accessibilityLabel={`crew ID: ${crewId || 'Not available'}`}>
            <Text style={[styles.crewIdLabel, { color: palette.text }]}>{t('crewIdLabel')}</Text>
            <Text style={[styles.crewIdValue, { color: palette.mutedText }]}>
              {crewId || t('notAvailable')}
            </Text>
          </View>
        </Pressable>
        {incompleteSteps.length > 0 || noVehicleAdded ? (
          <View style={[styles.incompleteBox, { borderColor: palette.border, backgroundColor: palette.surface }]}>
            {incompleteSteps.map((stepItem) => (
              <Pressable
                key={stepItem.route}
                style={[styles.incompleteRow, { borderColor: palette.border }]}
                onPress={() => navigation.navigate(stepItem.route)}
                accessibilityRole="button"
              >
                <Text style={[styles.incompleteLink, { color: palette.text }]}>
                  • {t(stepItem.labelKey)} →
                </Text>
              </Pressable>
            ))}
            {noVehicleAdded ? (
              <Pressable
                style={[styles.incompleteRow, { borderColor: palette.border }]}
                onPress={() => navigation.navigate('KycHub')}
                accessibilityRole="button"
              >
                <Text style={[styles.incompleteLink, { color: palette.text }]}>
                  {t('noVehicleAddedBanner')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {menu.map((item) => (
          <Pressable
            key={item.key}
            style={[styles.menuItem, { borderColor: palette.border, backgroundColor: palette.surface }]}
            onPress={() => {
              if (item.key === 'Settings') navigation.navigate('Settings');
              else if (item.key === 'Help' || item.key === 'Customer Support') navigation.navigate('Help');
              else if (item.key === 'Terms & Conditions') navigation.navigate('Terms');
              else if (item.key === 'KYC') navigation.navigate('KycHub');
              else if (item.key === 'About') navigation.navigate('About');
              else if (item.key === 'Wallet' || item.key === 'History') {
                navigation.navigate('FeaturePlaceholder', { title: item.label });
              }
            }}
            accessibilityRole="button"
          >
            <Text style={[styles.menuText, { color: palette.text }]}>{item.label}</Text>
          </Pressable>
        ))}
        <Pressable
          style={[styles.menuItem, { borderColor: palette.border, backgroundColor: palette.surface }]}
          onPress={async () => {
            const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
            await unregisterDevicePushToken(data.session?.access_token);
            await supabase.auth.signOut().catch(() => { });
            resetAllSignUp();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          }}
          accessibilityRole="button"
        >
          <Text style={[styles.menuText, { color: palette.text }]}>{t('logout')}</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.bottomArea, { backgroundColor: palette.background }]}>
        <View style={[styles.bottomNav, { borderColor: palette.border }]}>
          <Pressable
            style={styles.navItem}
            onPress={() => navigation.navigate('Home')}
            accessibilityRole="button"
            accessibilityLabel="Home"
            accessibilityState={{ selected: false }}
          >
            <BottomIcon type="home" active={false} inactiveColor={palette.text} />
          </Pressable>
          <Pressable
            style={[styles.navItem, { opacity: 0.35 }]}
            disabled
            accessibilityRole="button"
            accessibilityLabel="Schedule"
            accessibilityState={{ disabled: true, selected: false }}
          >
            <BottomIcon type="schedule" active={false} inactiveColor={palette.mutedText} />
          </Pressable>
          <Pressable
            style={styles.navItem}
            accessibilityRole="button"
            accessibilityLabel="Profile"
            accessibilityState={{ selected: true }}
          >
            <BottomIcon type="profile" active={true} inactiveColor={palette.text} />
          </Pressable>
        </View>
        <Text style={[styles.footer, { color: palette.text }]}>
          {'\u00A9'} {t('companyFooterLlp')}
        </Text>
      </View>
    </SafeAreaView>
  );
};

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 16,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 32,
    paddingBottom: 12,
  },
  profileCard: {
    height: 132,
    borderWidth: 2,
    borderColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 16,
  },
  profileIcon: {
    width: 96,
    height: 96,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  profileName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#000',
  },
  profileMeta: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
  },
  profileDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  crewIdInfo: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 8,
  },
  crewIdLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000',
    letterSpacing: 0.5,
  },
  crewIdValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#444',
    marginTop: 2,
  },
  incompleteBox: {
    borderWidth: 2,
    padding: 14,
    marginBottom: 16,
  },
  incompleteTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },
  incompleteRow: {
    paddingVertical: 6,
  },
  incompleteLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  menuItem: {
    height: 56,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  menuText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000',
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
});

export default ProfileScreen;