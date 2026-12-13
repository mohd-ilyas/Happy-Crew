import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';

import { useLang } from '../../../context/LangContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { SignUpShell } from '../components/SignUpShell';
import { signUpStyles } from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'ServiceSelection'>;

const ServiceSelectionScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);
  const {
    serviceOption,
    setServiceOption,
    selectedDriverService,
    setSelectedDriverService,
    setVehicleCategory,
    setVehicleStepError,
  } = useSignUp();

  const serviceOptions =
    selectedDriverService === 'intercity'
      ? ([
          ['commercialCarTaxi', 'serviceCommercialCarTaxi', 'fourWheeler'],
          ['carPooling', 'serviceCarPooling', 'fourWheeler'],
        ] as const)
      : ([
          ['twoWheeler', 'vehicleTwoWheeler', 'twoWheeler'],
          ['threeWheeler', 'vehicleThreeWheeler', 'threeWheeler'],
          ['fourWheeler', 'vehicleFourWheeler', 'fourWheeler'],
        ] as const);

  return (
    <SignUpShell step={4} showSkip>
      <View style={styles.form}>
        <View style={styles.serviceSelectionHeader}>
          {selectedDriverService ? (
            <Pressable
              style={styles.serviceSelectionBackButton}
              onPress={() => {
                setSelectedDriverService(null);
                setServiceOption(null);
                setVehicleCategory(null);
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
        {selectedDriverService ? (
          <>
            <Text style={styles.serviceSelectionSubtitle}>
              {t(selectedDriverService === 'intercity' ? 'serviceIntercity' : 'serviceIntracity')}:
              [{t(selectedDriverService === 'intercity' ? 'serviceLongDistance' : 'serviceInsideCity')}]
            </Text>
            <View style={styles.driverServiceCards}>
              {serviceOptions.map(([option, labelKey, category]) => (
                <Pressable
                  key={option}
                  style={[
                    styles.driverServiceCard,
                    serviceOption === option && styles.driverServiceCardSelected,
                  ]}
                  onPress={() => {
                    setServiceOption(option);
                    setVehicleCategory(category);
                    setVehicleStepError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: serviceOption === option }}
                  accessibilityLabel={t(labelKey)}
                >
                  <Text style={styles.driverServiceCardText}>{t(labelKey)}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.driverServiceCards}>
            {([
              ['intercity', 'serviceIntercity', 'serviceLongDistance'],
              ['intracity', 'serviceIntracity', 'serviceInsideCity'],
            ] as const).map(([service, labelKey, descriptorKey]) => (
              <Pressable
                key={service}
                style={({ pressed }) => [
                  styles.driverServiceCard,
                  pressed && styles.driverServiceCardSelected,
                ]}
                onPress={() => {
                  setSelectedDriverService(service);
                  setServiceOption(null);
                  setVehicleCategory(null);
                  setVehicleStepError('');
                }}
                accessibilityRole="button"
                accessibilityLabel={`${t(labelKey)}: [${t(descriptorKey)}]`}
              >
                <Text style={styles.driverServiceCardText}>{t(labelKey)}</Text>
                <Text style={styles.driverServiceCardDescription}>[{t(descriptorKey)}]</Text>
              </Pressable>
            ))}
          </View>
        )}
        <Pressable
          style={({ pressed }) => [
            styles.continueButton,
            pressed && styles.pressed,
            !serviceOption && styles.continueButtonDisabled,
          ]}
          onPress={() => navigation.navigate('VehicleDetails')}
          disabled={!serviceOption}
          accessibilityRole="button"
        >
          <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
        </Pressable>
      </View>
    </SignUpShell>
  );
};

export default ServiceSelectionScreen;