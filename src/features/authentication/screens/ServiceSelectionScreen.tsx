import React, { useState } from 'react';
import { ActivityIndicator, Image, ImageSourcePropType, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';

import { useAudio, useStopAudioOnBlur } from '../../../context/AudioContext';
import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken, showAlert } from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import { useOnboardingDraftAutosave } from '../components/useOnboardingDraftAutosave';
import {
  ServiceOption,
  ServiceTier,
  signUpStyles,
  VehicleCategory,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ServiceSelection'>;

const VEHICLE_TYPE_CARDS: readonly {
  option: ServiceOption;
  labelKey: TranslationKey;
  category: VehicleCategory;
}[] = [
  { option: '2W', labelKey: 'serviceTwoWheelerCard', category: 'twoWheeler' },
  { option: '3W', labelKey: 'serviceThreeWheelerCard', category: 'threeWheeler' },
  { option: '4W', labelKey: 'serviceFourWheelerCard', category: 'fourWheeler' },
];

const FOUR_WHEELER_TIERS: readonly {
  tier: ServiceTier;
  labelKey: TranslationKey;
}[] = [
  { tier: 'commercialVehicle', labelKey: 'commercialVehicleCard' },
  { tier: 'privateVehicle', labelKey: 'privateVehicleCard' },
];

const SERVICE_CARD_IMAGES: Record<ServiceOption | ServiceTier, ImageSourcePropType> = {
  '2W': require('../../../../public/Bike.png'),
  '3W': require('../../../../public/auto.png'),
  '4W': require('../../../../public/Car Taxi.png'),
  commercialVehicle: require('../../../../public/Car Taxi.png'),
  privateVehicle: require('../../../../public/Car Taxi.png'),
};

const ServiceCardIcon: React.FC<{ kind: ServiceOption | ServiceTier; tintColor: string }> = ({
  kind,
  tintColor,
}) => (
  <Image
    source={SERVICE_CARD_IMAGES[kind]}
    style={{ width: 64, height: 64, marginBottom: 8, tintColor }}
    resizeMode="contain"
  />
);

const ServiceSelectionScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<AuthStackParamList, 'ServiceSelection'>>();
  const fromManage = Boolean(route.params?.fromManage);
  const { lang, t } = useLang();
  const { playRecording } = useAudio();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const {
    serviceOption,
    setServiceOption,
    serviceTier,
    setServiceTier,
    setVehicleCategory,
    resetVehicleDetails,
    setVehicleStepError,
  } = useSignUp();

  const [showFourWheelerTier, setShowFourWheelerTier] = useState(
    serviceOption === '4W' && serviceTier !== null,
  );
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useStopAudioOnBlur();

  useOnboardingDraftAutosave(
    4,
    { serviceOption, serviceTier },
    !fromManage,
  );

  const canContinue = showFourWheelerTier
    ? serviceTier !== null
    : serviceOption !== null;

  const handleContinue = async () => {
    if (saving) return;
    if (!serviceOption) {
      showAlert('Missing Details', 'Please select a vehicle service (2 Wheeler, 3 Wheeler, or 4 Wheeler).');
      return;
    }
    if (!showFourWheelerTier && serviceOption === '4W') {
      setShowFourWheelerTier(true);
      return;
    }
    if (showFourWheelerTier && !serviceTier) {
      showAlert('Missing Details', 'Please select Commercial Vehicle or Private Vehicle.');
      return;
    }

    setSubmitError('');
    setSaving(true);
    try {
      const token = await requireSessionToken();
      await apiRequest('/api/drivers/service', {
        method: 'PUT',
        token,
        body: {
          serviceOption,
          serviceTier: serviceOption === '4W' ? serviceTier : null,
        },
      });
      navigation.navigate('VehicleDetails', fromManage ? { fromManage: true } : undefined);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save service selection');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SignUpShell step={4} showSkip manageMode={fromManage}>
      <View style={styles.form}>
        <View style={styles.serviceSelectionHeader}>
          {showFourWheelerTier ? (
            <Pressable
              style={styles.serviceSelectionBackButton}
              onPress={() => {
                setShowFourWheelerTier(false);
                setServiceTier(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('back')}
            >
              <Text style={styles.serviceSelectionBackText}>← {t('back').toUpperCase()}</Text>
            </Pressable>
          ) : (
            <View style={styles.serviceSelectionSpacer} />
          )}
          <Text style={styles.serviceSelectionTitle}>{t('serviceSelection')}</Text>
          <View style={styles.serviceSelectionSpacer} />
        </View>

        {showFourWheelerTier ? (
          <View style={styles.driverServiceCards}>
            {FOUR_WHEELER_TIERS.map(({ tier, labelKey }) => {
              const label = t(labelKey);
              return (
                <Pressable
                  key={tier}
                  style={[
                    styles.driverServiceCard,
                    serviceTier === tier && styles.driverServiceCardSelected,
                  ]}
                  onPress={() => {
                    if (lang === 'te') playRecording('vehicleSelection.serviceSelection');
                    setServiceTier(tier);
                    setVehicleStepError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: serviceTier === tier }}
                  accessibilityLabel={label}
                >
                  <ServiceCardIcon kind={tier} tintColor={palette.text} />
                  <Text style={styles.driverServiceCardText}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.driverServiceCards}>
            {VEHICLE_TYPE_CARDS.map(({ option, labelKey, category }) => {
              const label = t(labelKey);
              return (
                <Pressable
                  key={option}
                  style={[
                    styles.driverServiceCard,
                    serviceOption === option && styles.driverServiceCardSelected,
                  ]}
                  onPress={() => {
                    if (lang === 'te') playRecording('vehicleSelection.serviceSelection');
                    if (serviceOption !== option) {
                      resetVehicleDetails();
                      setServiceTier(null);
                    }
                    setServiceOption(option);
                    setVehicleCategory(category);
                    setVehicleStepError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: serviceOption === option }}
                  accessibilityLabel={label}
                >
                  <ServiceCardIcon kind={option} tintColor={palette.text} />
                  <Text style={styles.driverServiceCardText}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            pressed && styles.pressed,
            (!canContinue || saving) && styles.continueButtonDisabled,
          ]}
          onPress={handleContinue}
          disabled={saving}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator color={palette.inverseText} />
          ) : (
            <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
          )}
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default ServiceSelectionScreen;