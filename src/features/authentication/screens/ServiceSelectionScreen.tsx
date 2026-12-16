import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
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

const ServiceCardIcon: React.FC<{ kind: ServiceOption | ServiceTier; color: string }> = ({
  kind,
  color,
}) => {
  if (kind === '2W') {
    return (
      <Svg width={52} height={52} viewBox="0 0 24 24" fill="none" style={{ marginBottom: 8 }}>
        <Circle cx={5.5} cy={17} r={3} stroke={color} strokeWidth={1.8} />
        <Circle cx={18.5} cy={17} r={3} stroke={color} strokeWidth={1.8} />
        <Path
          d="M8.5 17h4l3-7h3M12 10H8.5l-2 4.5M14 6h3"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (kind === '3W') {
    return (
      <Svg width={52} height={52} viewBox="0 0 24 24" fill="none" style={{ marginBottom: 8 }}>
        <Circle cx={6} cy={17.5} r={2.5} stroke={color} strokeWidth={1.8} />
        <Circle cx={18} cy={17.5} r={2.5} stroke={color} strokeWidth={1.8} />
        <Path
          d="M4 15V9a4 4 0 0 1 4-4h6l4 5v5H4Zm6-10v10"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (kind === 'commercialVehicle') {
    return (
      <Svg width={52} height={52} viewBox="0 0 24 24" fill="none" style={{ marginBottom: 8 }}>
        <Rect x={9} y={3} width={6} height={3} rx={0.8} stroke={color} strokeWidth={1.6} />
        <Path
          d="M4 15v-3l2.2-4.5A2 2 0 0 1 8 6.5h8a2 2 0 0 1 1.8 1L20 12v3H4Z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Circle cx={7} cy={17} r={2} stroke={color} strokeWidth={1.8} />
        <Circle cx={17} cy={17} r={2} stroke={color} strokeWidth={1.8} />
      </Svg>
    );
  }

  return (
    <Svg width={52} height={52} viewBox="0 0 24 24" fill="none" style={{ marginBottom: 8 }}>
      <Path
        d="M4 15v-3l2.2-4.5A2 2 0 0 1 8 6.5h8a2 2 0 0 1 1.8 1L20 12v3H4Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx={7} cy={17} r={2} stroke={color} strokeWidth={1.8} />
      <Circle cx={17} cy={17} r={2} stroke={color} strokeWidth={1.8} />
    </Svg>
  );
};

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
                <ServiceCardIcon kind={tier} color="#000000" />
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
                <ServiceCardIcon kind={option} color="#000000" />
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