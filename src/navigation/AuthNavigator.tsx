import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useSignUp } from '../context/SignUpContext';
import { useTheme } from '../context/ThemeContext';
import { hydrateDriverFromSession } from '../features/authentication/components/hydrateDriverProfile';
import { supabase } from '../features/authentication/screens/supabase';
import { registerDeviceForPushNotifications } from '../services/deviceNotifications';
import LoginScreen from '../features/authentication/screens/LoginScreen';
import OtpVerifyScreen from '../features/authentication/screens/OtpVerifyScreen';
import SignUpScreen from '../features/authentication/screens/SignUpScreen';
import KycDetailsScreen from '../features/authentication/screens/KycDetailsScreen';
import BankDetailsScreen from '../features/authentication/screens/BankDetailsScreen';
import ServiceSelectionScreen from '../features/authentication/screens/ServiceSelectionScreen';
import VehicleDetailsScreen from '../features/authentication/screens/VehicleDetailsScreen';
import OnboardingSubmitScreen from '../features/authentication/screens/OnboardingSubmitScreen';
import ForgotPasswordScreen from '../features/authentication/screens/ForgotPasswordScreen';
import ForgotPasswordOtpScreen from '../features/authentication/screens/ForgotPasswordOtpScreen';
import ResetPasswordScreen from '../features/authentication/screens/ResetPasswordScreen';
import TermsScreen from '../features/authentication/screens/TermsScreen';
import HelpScreen from '../features/authentication/screens/HelpScreen';
import ReferralDetailsScreen from '../features/authentication/screens/ReferralDetailsScreen';
import HomeScreen from '../features/authentication/screens/HomeScreen';
import ProfileScreen from '../features/authentication/screens/ProfileScreen';
import AccountScreen from '../features/authentication/screens/AccountScreen';
import SettingsScreen from '../features/authentication/screens/SettingsScreen';
import KycHubScreen from '../features/authentication/screens/KycHubScreen';
import PersonalKycViewScreen from '../features/authentication/screens/PersonalKycViewScreen';
import ManageVehiclesScreen from '../features/authentication/screens/ManageVehiclesScreen';
import BankKycViewScreen from '../features/authentication/screens/BankKycViewScreen';
import AboutScreen from '../features/authentication/screens/AboutScreen';
import FeaturePlaceholderScreen from '../features/authentication/screens/FeaturePlaceholderScreen';
import { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

const AuthNavigator: React.FC = () => {
  const { palette } = useTheme();
  const {
    setForm,
    setCrewId,
    setGender,
    setIdentity,
    setBank,
    setServiceOption,
    setServiceTier,
    setVehicleCategory,
    setOwnershipType,
    setOwnerConsent,
    setVehicleValues,
    setDocuments,
    setUploadedDocuments,
  } = useSignUp();

  const [initialRoute, setInitialRoute] = useState<keyof AuthStackParamList | null>(null);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        void AsyncStorage.removeItem('homeStatusCache');
        return;
      }
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.access_token) {
        void registerDeviceForPushNotifications(session.access_token, session.user?.id);
      }
    });
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) {
          if (active) setInitialRoute('Login');
          return;
        }

        void registerDeviceForPushNotifications(token, data.session?.user?.id);

        const hydratePromise = hydrateDriverFromSession(token, {
          setForm,
          setCrewId,
          setGender,
          setIdentity,
          setBank,
          setServiceOption,
          setServiceTier,
          setVehicleCategory,
          setOwnershipType,
          setOwnerConsent,
          setVehicleValues,
          setDocuments,
          setUploadedDocuments,
        });

        const timeoutPromise = new Promise<'Home'>((resolve) => {
          setTimeout(() => resolve('Home'), 6000);
        });

        const route = await Promise.race([hydratePromise, timeoutPromise]);

        if (active) setInitialRoute(route);
      } catch {
        if (active) setInitialRoute('Login');
      }
    })();

    return () => {
      active = false;
    };
  }, [
    setBank,
    setCrewId,
    setDocuments,
    setForm,
    setGender,
    setIdentity,
    setOwnerConsent,
    setOwnershipType,
    setServiceOption,
    setServiceTier,
    setUploadedDocuments,
    setVehicleCategory,
    setVehicleValues,
  ]);

  if (!initialRoute) {
    return <View style={{ flex: 1, backgroundColor: palette.background }} />;
  }

  return (
    <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="OtpVerify" component={OtpVerifyScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="KycDetails" component={KycDetailsScreen} />
      <Stack.Screen name="BankDetails" component={BankDetailsScreen} />
      <Stack.Screen name="ServiceSelection" component={ServiceSelectionScreen} />
      <Stack.Screen name="VehicleDetails" component={VehicleDetailsScreen} />
      <Stack.Screen name="OnboardingSubmit" component={OnboardingSubmitScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ForgotPasswordOtp" component={ForgotPasswordOtpScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="ReferralDetails" component={ReferralDetailsScreen} />
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="Account" component={AccountScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="KycHub" component={KycHubScreen} />
      <Stack.Screen name="PersonalKycView" component={PersonalKycViewScreen} />
      <Stack.Screen name="ManageVehicles" component={ManageVehiclesScreen} />
      <Stack.Screen name="BankKycView" component={BankKycViewScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="FeaturePlaceholder" component={FeaturePlaceholderScreen} />
    </Stack.Navigator>
  );
};

export default AuthNavigator;
