import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken } from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import {
  ServiceOption,
  ServiceTier,
  signUpStyles,
  VehicleCategory,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ServiceSelection'>;

const VEHICLE_TYPE_CARDS: readonly {
  option: ServiceOption;
  label: string;
  category: VehicleCategory;
}[] = [
  { option: '2W', label: '2W', category: 'twoWheeler' },
  { option: '3W', label: '3W', category: 'threeWheeler' },
  { option: '4W', label: '4W', category: 'fourWheeler' },
];

const FOUR_WHEELER_TIERS: readonly {
  tier: ServiceTier;
  label: string;
}[] = [
  { tier: 'commercialVehicle', label: 'Commercial Vehicle' },
  { tier: 'privateVehicle', label: 'Private Vehicle' },
];

const ServiceSelectionScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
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

  const canContinue = showFourWheelerTier
    ? serviceTier !== null
    : serviceOption !== null;

  const handleContinue = async () => {
    if (saving || !serviceOption) return;
    if (!showFourWheelerTier && serviceOption === '4W') {
      setShowFourWheelerTier(true);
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
      navigation.navigate('VehicleDetails');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save service selection');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SignUpShell step={4} showSkip>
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
            {FOUR_WHEELER_TIERS.map(({ tier, label }) => (
              <Pressable
                key={tier}
                style={[
                  styles.driverServiceCard,
                  serviceTier === tier && styles.driverServiceCardSelected,
                ]}
                onPress={() => {
                  setServiceTier(tier);
                  setVehicleStepError('');
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: serviceTier === tier }}
                accessibilityLabel={label}
              >
                <Text style={styles.driverServiceCardText}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.driverServiceCards}>
            {VEHICLE_TYPE_CARDS.map(({ option, label, category }) => (
              <Pressable
                key={option}
                style={[
                  styles.driverServiceCard,
                  serviceOption === option && styles.driverServiceCardSelected,
                ]}
                onPress={() => {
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
                <Text style={styles.driverServiceCardText}>{label}</Text>
              </Pressable>
            ))}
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
          disabled={!canContinue || saving}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
          )}
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default ServiceSelectionScreen;