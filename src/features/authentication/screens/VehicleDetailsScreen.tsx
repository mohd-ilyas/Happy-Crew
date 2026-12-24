import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';

import { TeluguRegistrationAudioKey } from '../../../audio/teluguRegistrationAudio';
import { useAudio, useStopAudioOnBlur } from '../../../context/AudioContext';
import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import {
  apiRequest,
  getAssetMetadata,
  requireSessionToken,
  showAlert,
  uploadSelectedDocuments,
} from '../../../services/api';
import { SignUpShell } from '../components/SignUpShell';
import { useOnboardingDraftAutosave } from '../components/useOnboardingDraftAutosave';
import {
  formatDateInput,
  FormField,
  INDIAN_STATES_AND_UTS,
  signUpStyles,
  VEHICLE_PICKER_OPTIONS,
  VehicleDateField,
  VehiclePickerField,
} from '../components/signUpShared';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'VehicleDetails'>;

function isVehicleOlderThan15Years(dateStr?: string): boolean {
  if (!dateStr) return false;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateStr.trim());
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const mfg = new Date(year, month - 1, day);
  if (Number.isNaN(mfg.getTime())) return false;
  const cutoff = new Date(year + 15, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today > cutoff;
}

const VEHICLE_PICKER_AUDIO_KEYS: Record<VehiclePickerField, TeluguRegistrationAudioKey> = {
  bikeModel: 'vehicle.type2W',
  autoType: 'vehicle.type3W',
  carCategory: 'vehicle.type4W',
  fuelType: 'vehicle.fuelType',
  ownerRelationship: 'owner.relationship',
};

const VEHICLE_DATE_AUDIO_KEYS: Partial<Record<VehicleDateField, TeluguRegistrationAudioKey>> = {
  dateOfManufacture: 'vehicle.manufactureDate',
  registrationDate: 'vehicle.registrationDate',
  agreementExpiryDate: 'owner.agreementExpiryDate',
};

const VEHICLE_TEXT_AUDIO_KEYS: Record<'chassisNumber' | 'makerClass' | 'brandName', TeluguRegistrationAudioKey> = {
  chassisNumber: 'vehicle.chassisNumber',
  makerClass: 'vehicle.makerClass',
  brandName: 'vehicle.brandName',
};

const VehicleDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<AuthStackParamList, 'VehicleDetails'>>();
  const fromManage = Boolean(route.params?.fromManage);
  const readOnly = Boolean(route.params?.readOnly);
  const vehicleId = route.params?.vehicleId;
  const rejectionReason = route.params?.rejectionReason ?? '';
  const { lang, t } = useLang();
  const { playRecording } = useAudio();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const {
    vehicleCategory,
    setVehicleCategory,
    ownershipType,
    setOwnershipType,
    ownerConsent,
    setOwnerConsent,
    vehicleValues,
    documents,
    uploadedDocuments,
    setUploadedDocuments,
    updateVehicle,
    vehicleStepError,
    setVehicleStepError,
    openDatePicker,
    renderDocumentPicker,
    renderCameraPicker,
  } = useSignUp();

  const [vehiclePickerField, setVehiclePickerField] = useState<VehiclePickerField | null>(null);
  const [showRegistrationStateModal, setShowRegistrationStateModal] = useState(false);
  const [registrationStateSearch, setRegistrationStateSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fetchedDocFields, setFetchedDocFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!fromManage || readOnly || !vehicleId) return;
    let active = true;
    (async () => {
      try {
        const token = await requireSessionToken();
        const { driver } = await apiRequest<{
          driver: { documents: { field: string; fileName: string }[] };
        }>('/api/drivers/me', { token });
        if (!active) return;
        const map: Record<string, string> = {};
        for (const doc of driver.documents ?? []) {
          map[doc.field] = doc.fileName || 'Uploaded';
        }
        setFetchedDocFields(map);
      } catch {
        // Ignore transient fetch error
      }
    })();
    return () => {
      active = false;
    };
  }, [fromManage, readOnly, vehicleId]);

  const uploadedDocFields: Record<string, string> = fromManage
    ? vehicleId
      ? fetchedDocFields
      : {}
    : (uploadedDocuments as Record<string, string>);

  const clearUploadedDocField = (apiField: string) => {
    if (fromManage) {
      setFetchedDocFields((prev) => {
        const next = { ...prev };
        delete next[apiField];
        return next;
      });
    } else {
      setUploadedDocuments((prev) => {
        const next = { ...prev };
        delete next[apiField];
        return next;
      });
    }
  };

  useStopAudioOnBlur();

  const playTeluguAudio = (key: TeluguRegistrationAudioKey) => {
    if (lang === 'te') {
      playRecording(key);
    }
  };

  useOnboardingDraftAutosave(
    5,
    {
      vehicleCategory,
      ownershipType,
      ownerConsent,
      vehicleValues,
    },
    !fromManage,
  );

  const selectVehicleOption = (value: TranslationKey) => {
    if (!vehiclePickerField) return;
    if (vehiclePickerField === 'ownerRelationship') {
      updateVehicle('ownerRelationshipOther', '');
    }
    updateVehicle(vehiclePickerField, value);
    setVehiclePickerField(null);
  };

  const continueFromVehicleDetails = async () => {
    if (saving) return;
    setSubmitError('');

    if (!vehicleCategory) {
      setVehicleStepError('selectVehicleCategory');
      showAlert('Missing Details', 'Please select a vehicle category.');
      return;
    }
    if (
      (vehicleCategory === 'twoWheeler' && !vehicleValues.bikeModel) ||
      ((vehicleCategory === 'threeWheeler' || vehicleCategory === 'passengerGoodsAuto') &&
        !vehicleValues.autoType) ||
      (vehicleCategory === 'fourWheeler' && !vehicleValues.carCategory)
    ) {
      setVehicleStepError('selectVehicleType');
      showAlert('Missing Details', 'Please select a vehicle type.');
      return;
    }
    if (!ownershipType) {
      setVehicleStepError('selectOwnershipType');
      showAlert('Missing Details', 'Please select vehicle ownership type.');
      return;
    }
    if (ownershipType === 'friendsFamily' && !ownerConsent) {
      setVehicleStepError('ownerConsentRequired');
      showAlert('Missing Details', 'Owner consent is required.');
      return;
    }

    const vehicleOlderThan15Years = isVehicleOlderThan15Years(vehicleValues.dateOfManufacture);
    const hasVal = (key: keyof typeof vehicleValues) =>
      Boolean(vehicleValues[key] && String(vehicleValues[key]).trim().length > 0);
    const hasDoc = (docKey: keyof typeof documents, apiField: string) =>
      Boolean(documents[docKey]) || Boolean(uploadedDocFields[apiField]);

    const missing: string[] = [];
    if (vehicleOlderThan15Years && !hasDoc('vehicleFitnessCertificate', 'vehicle_fitness_certificate')) {
      missing.push('Vehicle Fitness Certificate (vehicle older than 15 years)');
    }
    if (!vehicleValues.hasInsurance) {
      missing.push('Vehicle Insurance confirmation (Yes / No)');
    }
    if (vehicleValues.insuranceAcknowledgement !== 'yes') {
      missing.push('Insurance responsibility acknowledgement checkbox');
    }
    if (ownershipType === 'rent') {
      if (!hasVal('rentalAgencyName')) missing.push('Rental agency name');
      if (!hasVal('rentalManagerName')) missing.push('Rental agency manager name');
      if (!hasVal('rentalAgencyNumber')) missing.push('Rental agency number');
      if (!hasVal('rentalAgencyAddress')) missing.push('Rental agency address');
    }

    if (fromManage) {
      if (!hasVal('rcNumber')) missing.push('RC Number');
      if (!hasDoc('vehicleRcFront', 'vehicle_rc_front')) missing.push('Vehicle RC Front Upload');
      if (!hasDoc('vehicleRcBack', 'vehicle_rc_back')) missing.push('Vehicle RC Back Upload');
      if (!hasVal('chassisNumber')) missing.push('Chassis Number');
      if (!hasVal('makerClass')) missing.push('Maker Class');
      if (!hasVal('brandName')) missing.push('Brand Name');
      if (!hasVal('dateOfManufacture')) missing.push('Date of Manufacture');
      if (!hasVal('registrationDate')) missing.push('Registration Date');
      if (!hasVal('fuelType')) missing.push('Fuel Type');
      if (!hasVal('registrationState')) missing.push('Registration State');
      if (!hasVal('vehicleColor')) missing.push('Vehicle Color');
      if (
        (vehicleCategory === 'threeWheeler' ||
          vehicleCategory === 'fourWheeler' ||
          vehicleCategory === 'passengerGoodsAuto') &&
        !hasVal('passengerCapacity')
      ) {
        missing.push('Passenger Capacity');
      }
      if (ownershipType === 'friendsFamily') {
        if (!hasVal('ownerName')) missing.push('Owner Name');
        if (!hasVal('ownerAadhaar')) missing.push('Owner Aadhaar');
        if (!hasVal('ownerMobile')) missing.push('Owner Mobile');
        if (!hasVal('ownerRelationship')) missing.push('Owner Relationship');
        if (vehicleValues.ownerRelationship === 'relationshipOther' && !hasVal('ownerRelationshipOther')) {
          missing.push('Specify Relationship');
        }
      }
      if (!hasDoc('numberPlatePhoto', 'number_plate_photo')) {
        missing.push('Vehicle number plate [either front or back]');
      }
      if (!hasDoc('vehicleFront', 'vehicle_front')) missing.push('Vehicle Front Photo');
      if (!hasDoc('vehicleBack', 'vehicle_back')) missing.push('Vehicle Back Photo');
      if (!hasDoc('vehicleLeft', 'vehicle_left')) missing.push('Vehicle Left Photo');
      if (!hasDoc('vehicleRight', 'vehicle_right')) missing.push('Vehicle Right Photo');
      if (!hasDoc('vehicleWithRider', 'vehicle_with_rider')) missing.push('Vehicle With Rider Photo');
      if (
        vehicleCategory === 'fourWheeler' &&
        !hasDoc('vehicleInsidePhoto', 'vehicle_inside_photo')
      ) {
        missing.push('Vehicle Inside Photo');
      }
    }

    if (missing.length > 0) {
      const msg = `Please complete all mandatory fields:\nΓÇó ${missing.join('\nΓÇó ')}`;
      setSubmitError(msg);
      showAlert('Missing Details', msg);
      return;
    }

    setVehicleStepError('');

    setSaving(true);
    try {
      const token = await requireSessionToken();
      const vehicleUploadFields = [
        'vehicleRcFront',
        'vehicleRcBack',
        'vehicleFront',
        'vehicleBack',
        'vehicleLeft',
        'vehicleRight',
        'vehicleWithRider',
        'vehicleInsidePhoto',
        'numberPlatePhoto',
        'rentalAgreement',
        'vehicleFitnessCertificate',
      ] as const;
      await uploadSelectedDocuments(documents, vehicleUploadFields, token);
      if (!fromManage) {
        const synced: Record<string, string> = {};
        const apiFieldMap = {
          vehicleRcFront: 'vehicle_rc_front',
          vehicleRcBack: 'vehicle_rc_back',
          vehicleFront: 'vehicle_front',
          vehicleBack: 'vehicle_back',
          vehicleLeft: 'vehicle_left',
          vehicleRight: 'vehicle_right',
          vehicleWithRider: 'vehicle_with_rider',
          vehicleInsidePhoto: 'vehicle_inside_photo',
          numberPlatePhoto: 'number_plate_photo',
          rentalAgreement: 'rental_agreement',
          vehicleFitnessCertificate: 'vehicle_fitness_certificate',
        } as const;
        for (const f of vehicleUploadFields) {
          const asset = documents[f];
          if (asset) {
            synced[apiFieldMap[f]] = getAssetMetadata(asset).fileName;
          }
        }
        if (Object.keys(synced).length > 0) {
          setUploadedDocuments((prev) => ({ ...prev, ...synced }));
        }
      }
      await apiRequest('/api/drivers/vehicle', {
        method: 'PUT',
        token,
        body: {
          ...(vehicleId ? { vehicleId } : {}),
          category: vehicleCategory,
          ownershipType,
          ownerConsent: ownershipType === 'friendsFamily' ? ownerConsent : false,
          ...vehicleValues,
          hasInsurance: vehicleValues.hasInsurance,
          insuranceAcknowledgement: vehicleValues.insuranceAcknowledgement === 'yes',
        },
      });
      if (fromManage) {
        navigation.popTo('ManageVehicles');
      } else {
        navigation.navigate('OnboardingSubmit');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save vehicle details');
    } finally {
      setSaving(false);
    }
  };

  const renderVehicleDropdown = (
    field: VehiclePickerField,
    labelKey: TranslationKey,
    placeholderKey: TranslationKey,
  ) => {
    const selectedValue = vehicleValues[field];
    return (
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>{t(labelKey).toUpperCase()}</Text>
        <Pressable
          style={styles.fieldBox}
          onPress={() => {
            playTeluguAudio(VEHICLE_PICKER_AUDIO_KEYS[field]);
            setVehiclePickerField(field);
          }}
          accessibilityRole="button"
          accessibilityLabel={t(labelKey)}
        >
          <Text
            style={[
              styles.fieldInput,
              selectedValue ? styles.pickerValue : styles.pickerPlaceholder,
            ]}
          >
            {selectedValue ? t(selectedValue as TranslationKey) : t(placeholderKey)}
          </Text>
          <Text style={styles.dropdownChevron}>V</Text>
        </Pressable>
      </View>
    );
  };

  const renderVehicleDateField = (
    field: VehicleDateField,
    labelKey: TranslationKey,
    labelAction?: React.ReactNode,
  ) => {
    const audioKey = VEHICLE_DATE_AUDIO_KEYS[field];
    return (
      <FormField
        key={field}
        label={t(labelKey)}
        labelAction={labelAction}
        value={vehicleValues[field] ?? ''}
        onChangeText={(value) => updateVehicle(field, formatDateInput(value))}
        placeholder={t('dateFormat')}
        keyboardType="number-pad"
        maxLength={10}
        onFocus={() => {
          if (audioKey) playTeluguAudio(audioKey);
        }}
        accessibilityLabel={t(labelKey)}
        action={
          <Pressable
            onPress={() => {
              if (audioKey) playTeluguAudio(audioKey);
              openDatePicker({ type: 'vehicle', field, labelKey });
            }}
            accessibilityRole="button"
            accessibilityLabel={`${t(labelKey)} calendar`}
          >
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
                stroke={palette.text}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        }
      />
    );
  };

  return (
    <SignUpShell step={5} showSkip manageMode={fromManage}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('vehicleDetails')}</Text>
        {readOnly ? (
          <View style={styles.infoBlock}>
            <Text style={[styles.infoText, { fontWeight: '700' }]}>
              {t('vehicleReadOnlyNotice')}
            </Text>
          </View>
        ) : fromManage && vehicleId && rejectionReason ? (
          <View style={[styles.infoBlock, { borderColor: '#DC2626' }]}>
            <Text style={[styles.infoText, { color: '#DC2626', fontWeight: '700' }]}>
              {`Vehicle KYC Rejected\nReason: ${rejectionReason}\nEdit your mandatory details below and submit for approval.`}
            </Text>
          </View>
        ) : null}
        <View pointerEvents={readOnly ? 'none' : 'auto'}>
          {!vehicleCategory ? (
            <>
              <Text style={styles.fieldLabel}>{t('vehicleCategory').toUpperCase()}</Text>
              {([
                ['twoWheeler', 'vehicleTwoWheeler'],
                ['threeWheeler', 'vehicleThreeWheeler'],
                ['fourWheeler', 'vehicleFourWheeler'],
                ['passengerGoodsAuto', 'vehiclePassengerGoodsAuto'],
              ] as const).map(([category, labelKey]) => (
                <Pressable
                  key={category}
                  style={[
                    styles.choiceOption,
                    vehicleCategory === category && styles.choiceOptionSelected,
                  ]}
                  onPress={() => {
                    setVehicleCategory(category);
                    setVehicleStepError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: vehicleCategory === category }}
                  accessibilityLabel={t(labelKey)}
                >
                  <Text
                    style={[
                      styles.choiceOptionText,
                      vehicleCategory === category && styles.choiceOptionTextSelected,
                    ]}
                  >
                    {t(labelKey)}
                  </Text>
                </Pressable>
              ))}
            </>
          ) : null}
          {vehicleCategory === 'twoWheeler'
            ? renderVehicleDropdown('bikeModel', 'bikeScootySelect', 'bikeScootySelectPlaceholder')
            : null}
          {vehicleCategory === 'threeWheeler' || vehicleCategory === 'passengerGoodsAuto'
            ? renderVehicleDropdown('autoType', 'autoType', 'selectAutoType')
            : null}
          {vehicleCategory === 'fourWheeler'
            ? renderVehicleDropdown('carCategory', 'carCategory', 'selectCarCategory')
            : null}
          <FormField
            label={t('vehicleRcNumber')}
            value={vehicleValues.rcNumber ?? ''}
            onChangeText={(value) => updateVehicle('rcNumber', value)}
            placeholder={t('vehicleRcNumber')}
            autoCapitalize="characters"
            onFocus={() => playTeluguAudio('vehicle.rcNumber')}
          />
          <Text style={styles.fieldLabel}>{`${t('vehicleRcUpload').toUpperCase()} *`}</Text>
          <View style={styles.cameraUploadRow}>
            {renderCameraPicker(
              'vehicleRcFront',
              'front',
              'vehicleRcFrontUpload',
              readOnly,
              uploadedDocFields.vehicle_rc_front ?? (readOnly ? uploadedDocFields.vehicle_rc : undefined),
              {
                allowFileOrCamera: true,
                onBeforePress: () => playTeluguAudio('vehicle.rcNumber'),
                onRemoved: () => clearUploadedDocField('vehicle_rc_front'),
              },
            )}
            {renderCameraPicker(
              'vehicleRcBack',
              'backSide',
              'vehicleRcBackUpload',
              readOnly,
              uploadedDocFields.vehicle_rc_back,
              {
                allowFileOrCamera: true,
                onBeforePress: () => playTeluguAudio('vehicle.rcNumber'),
                onRemoved: () => clearUploadedDocField('vehicle_rc_back'),
              },
            )}
          </View>
          {([
            ['chassisNumber', 'vehicleChassisNumber'],
            ['makerClass', 'vehicleMakerClass'],
            ['brandName', 'vehicleBrandName'],
            ['dateOfManufacture', 'vehicleManufactureDate'],
            ['registrationDate', 'vehicleRegistrationDate'],
          ] as const).map(([field, labelKey]) =>
            field === 'dateOfManufacture' || field === 'registrationDate' ? (
              renderVehicleDateField(field, labelKey)
            ) : (
              <FormField
                key={field}
                label={t(labelKey)}
                value={vehicleValues[field] ?? ''}
                onChangeText={(value) => updateVehicle(field, value)}
                placeholder={t(labelKey)}
                autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
                onFocus={() => playTeluguAudio(VEHICLE_TEXT_AUDIO_KEYS[field])}
              />
            ),
          )}
          {isVehicleOlderThan15Years(vehicleValues.dateOfManufacture) ? (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.fieldLabel}>
                {`${t('vehicleFitnessCertificateUpload').toUpperCase()} * (OLDER THAN 15 YEARS)`}
              </Text>
              {renderDocumentPicker(
                'vehicleFitnessCertificate',
                'vehicleFitnessCertificateUpload',
                false,
                undefined,
                {
                  allowFileOrCamera: true,
                  uploadedFileName: uploadedDocFields.vehicle_fitness_certificate,
                },
              )}
            </View>
          ) : null}
          {renderVehicleDropdown('fuelType', 'vehicleFuelType', 'selectFuelType')}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('vehicleRegistrationState').toUpperCase()}</Text>
            <Pressable
              style={styles.fieldBox}
              onPress={() => {
                playTeluguAudio('vehicle.state');
                setShowRegistrationStateModal(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('vehicleRegistrationState')}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.fieldInput,
                  vehicleValues.registrationState ? styles.pickerValue : styles.pickerPlaceholder,
                ]}
              >
                {vehicleValues.registrationState || t('vehicleRegistrationState')}
              </Text>
              <Text style={styles.dropdownChevron}>V</Text>
            </Pressable>
          </View>
          {vehicleCategory === 'twoWheeler' ? (
            <FormField
              label={t('vehicleColor')}
              value={vehicleValues.vehicleColor ?? ''}
              onChangeText={(value) => updateVehicle('vehicleColor', value)}
              placeholder={t('vehicleColor')}
              onFocus={() => playTeluguAudio('vehicle.colorAndAc')}
            />
          ) : null}

          {vehicleCategory === 'threeWheeler' ||
            vehicleCategory === 'fourWheeler' ||
            vehicleCategory === 'passengerGoodsAuto' ? (
            <>
              <FormField
                label={t('passengerCapacity')}
                value={vehicleValues.passengerCapacity ?? ''}
                onChangeText={(value) => updateVehicle('passengerCapacity', value)}
                placeholder={t('passengerCapacity')}
                keyboardType="number-pad"
                onFocus={() => playTeluguAudio('vehicle.passengerCount')}
              />
              <View style={styles.twoColumnRow}>
                <FormField
                  label={t('vehicleColor')}
                  value={vehicleValues.vehicleColor ?? ''}
                  onChangeText={(value) => updateVehicle('vehicleColor', value)}
                  placeholder={t('vehicleColor')}
                  containerStyle={styles.column}
                  onFocus={() => playTeluguAudio('vehicle.colorAndAc')}
                />
                {vehicleCategory !== 'threeWheeler' ? (
                  <Pressable
                    style={[styles.consentRow, styles.column, styles.acAvailableOption]}
                    onPress={() => {
                      playTeluguAudio('vehicle.colorAndAc');
                      updateVehicle(
                        'acAvailable',
                        vehicleValues.acAvailable === 'yes' ? 'no' : 'yes',
                      );
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: vehicleValues.acAvailable === 'yes' }}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        vehicleValues.acAvailable === 'yes' && styles.checkboxChecked,
                      ]}
                    />
                    <Text style={styles.consentText}>{t('acAvailable')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </>
          ) : null}
          <Text style={styles.fieldLabel}>{t('ownershipType').toUpperCase()}</Text>
          {([
            ['own', 'ownershipOwn'],
            ['friendsFamily', 'ownershipFriendsFamily'],
            ['rent', 'ownershipRent'],
          ] as const).map(([ownership, labelKey]) => (
            <Pressable
              key={ownership}
              style={[styles.choiceOption, ownershipType === ownership && styles.choiceOptionSelected]}
              onPress={() => {
                playTeluguAudio('vehicle.ownership');
                if (ownershipType !== ownership) setOwnerConsent(false);
                setOwnershipType(ownership);
                setVehicleStepError('');
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: ownershipType === ownership }}
              accessibilityLabel={t(labelKey)}
            >
              <Text
                style={[
                  styles.choiceOptionText,
                  ownershipType === ownership && styles.choiceOptionTextSelected,
                ]}
              >
                {t(labelKey)}
              </Text>
            </Pressable>
          ))}
          {ownershipType === 'friendsFamily' ? (
            <>
              <FormField
                label={t('ownerName')}
                value={vehicleValues.ownerName ?? ''}
                onChangeText={(value) => updateVehicle('ownerName', value)}
                placeholder={t('ownerName')}
                onFocus={() => playTeluguAudio('owner.name')}
              />
              <FormField
                label={t('ownerAadhaar')}
                value={vehicleValues.ownerAadhaar ?? ''}
                onChangeText={(value) => updateVehicle('ownerAadhaar', value)}
                placeholder={t('ownerAadhaar')}
                keyboardType="number-pad"
                onFocus={() => playTeluguAudio('owner.aadhaar')}
              />
              <FormField
                label={t('ownerMobile')}
                value={vehicleValues.ownerMobile ?? ''}
                onChangeText={(value) => updateVehicle('ownerMobile', value)}
                placeholder={t('ownerMobile')}
                keyboardType="phone-pad"
                onFocus={() => playTeluguAudio('owner.mobile')}
              />
              {renderVehicleDropdown('ownerRelationship', 'ownerRelationship', 'selectOwnerRelationship')}
              {vehicleValues.ownerRelationship === 'relationshipOther' ? (
                <FormField
                  label={t('specifyRelationship')}
                  value={vehicleValues.ownerRelationshipOther ?? ''}
                  onChangeText={(value) => updateVehicle('ownerRelationshipOther', value)}
                  placeholder={t('specifyRelationship')}
                />
              ) : null}
              <View style={styles.ownerConsentBlock}>
                <Text style={[styles.fieldLabel, styles.ownerConsentHeading]}>
                  {t('consentHeading')}
                </Text>
                <View style={styles.ownerConsentRow}>
                  <Text style={styles.ownerConsentText}>{t('ownerConsentMessage')}</Text>
                  <Pressable
                    style={styles.ownerConsentControl}
                    onPress={() => {
                      playTeluguAudio('owner.consent');
                      setOwnerConsent((consented) => !consented);
                      setVehicleStepError('');
                    }}
                    accessibilityRole="checkbox"
                    accessibilityLabel={t('ownerConsentMessage')}
                    accessibilityState={{ checked: ownerConsent }}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        styles.ownerConsentCheckbox,
                        ownerConsent && styles.checkboxChecked,
                      ]}
                    />
                    <Text style={styles.ownerConsentRequired}>{t('requiredMarker')}</Text>
                  </Pressable>
                </View>
                {vehicleStepError === 'ownerConsentRequired' ? (
                  <Text style={styles.errorText}>{t(vehicleStepError)}</Text>
                ) : null}
              </View>
            </>
          ) : null}
          {ownershipType === 'rent' ? (
            <>
              <Text style={styles.vehicleSectionTitle}>{t('ownershipRent').toUpperCase()}</Text>
              <FormField
                label={`${t('rentalAgencyName')} *`}
                value={vehicleValues.rentalAgencyName ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyName', value)}
                placeholder={t('rentalAgencyName')}
                onFocus={() => playTeluguAudio('owner.rentalAgencyName')}
              />
              <FormField
                label={`${t('rentalManagerName')} *`}
                value={vehicleValues.rentalManagerName ?? ''}
                onChangeText={(value) => updateVehicle('rentalManagerName', value)}
                placeholder={t('rentalManagerName')}
                onFocus={() => playTeluguAudio('owner.rentalManagerName')}
              />
              <FormField
                label={`${t('rentalAgencyNumber')} *`}
                value={vehicleValues.rentalAgencyNumber ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyNumber', value)}
                placeholder={t('rentalAgencyNumber')}
                keyboardType="phone-pad"
                onFocus={() => playTeluguAudio('owner.rentalAgencyNumber')}
              />
              <FormField
                label={`${t('rentalAgencyAddress')} *`}
                value={vehicleValues.rentalAgencyAddress ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyAddress', value)}
                placeholder={t('rentalAgencyAddress')}
              />
              <View style={styles.optionalUploadLabel}>
                <Text style={styles.fieldLabel}>{t('rentalAgreementUpload').toUpperCase()}</Text>
                <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
              </View>
              {renderDocumentPicker('rentalAgreement', 'rentalAgreementUpload', false, undefined, {
                allowFileOrCamera: true,
                uploadedFileName: uploadedDocFields.rental_agreement,
                onBeforePress: () => playTeluguAudio('owner.rentalAgreement'),
              })}
              {renderVehicleDateField(
                'agreementExpiryDate',
                'agreementExpiryDate',
                <Text style={[styles.optionalFieldText, { marginBottom: 0 }]}>
                  [{t('notMandatory')}]
                </Text>,
              )}
            </>
          ) : null}
          <Text style={styles.vehicleSectionTitle}>{t('vehiclePhotos').toUpperCase()}</Text>
          {renderDocumentPicker('numberPlatePhoto', 'vehicleNumberPlatePhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.number_plate_photo,
            onBeforePress: () => playTeluguAudio('vehicle.numberPlatePhoto'),
          })}
          {renderDocumentPicker('vehicleFront', 'vehicleFrontPhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.vehicle_front,
            onBeforePress: () => playTeluguAudio('vehicle.frontPhoto'),
          })}
          {renderDocumentPicker('vehicleBack', 'vehicleBackPhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.vehicle_back,
            onBeforePress: () => playTeluguAudio('vehicle.backPhoto'),
          })}
          {renderDocumentPicker('vehicleLeft', 'vehicleLeftPhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.vehicle_left,
            onBeforePress: () => playTeluguAudio('vehicle.leftPhoto'),
          })}
          {renderDocumentPicker('vehicleRight', 'vehicleRightPhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.vehicle_right,
            onBeforePress: () => playTeluguAudio('vehicle.rightPhoto'),
          })}
          {renderDocumentPicker('vehicleWithRider', 'vehicleWithRiderPhoto', true, undefined, {
            uploadedFileName: uploadedDocFields.vehicle_with_rider,
          })}
          {vehicleCategory === 'fourWheeler'
            ? renderDocumentPicker('vehicleInsidePhoto', 'vehicleInsidePhoto', true, undefined, {
              uploadedFileName: uploadedDocFields.vehicle_inside_photo,
              onBeforePress: () => playTeluguAudio('vehicle.insidePhoto'),
            })
            : null}
          <Text style={styles.vehicleSectionTitle}>{t('insuranceDetails').toUpperCase()}</Text>
          <Text style={styles.fieldLabel}>DOES THIS VEHICLE HAVE INSURANCE? *</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            {([
              ['yes', 'Yes'],
              ['no', 'No'],
            ] as const).map(([val, label]) => (
              <Pressable
                key={val}
                style={[
                  styles.choiceOption,
                  { flex: 1, marginBottom: 0 },
                  vehicleValues.hasInsurance === val && styles.choiceOptionSelected,
                ]}
                onPress={() => {
                  playTeluguAudio('vehicle.insurance');
                  updateVehicle('hasInsurance', val);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: vehicleValues.hasInsurance === val }}
              >
                <Text
                  style={[
                    styles.choiceOptionText,
                    vehicleValues.hasInsurance === val && styles.choiceOptionTextSelected,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            style={[styles.consentRow, { marginBottom: 14, alignItems: 'flex-start' }]}
            onPress={() => {
              playTeluguAudio('vehicle.insuranceConsent');
              updateVehicle(
                'insuranceAcknowledgement',
                vehicleValues.insuranceAcknowledgement === 'yes' ? 'no' : 'yes',
              );
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: vehicleValues.insuranceAcknowledgement === 'yes' }}
          >
            <View
              style={[
                styles.checkbox,
                { marginTop: 2 },
                vehicleValues.insuranceAcknowledgement === 'yes' && styles.checkboxChecked,
              ]}
            />
            <Text style={[styles.consentText, { flex: 1 }]}>
              {t('insuranceAcknowledgementText')}
            </Text>
          </Pressable>
          {vehicleStepError && vehicleStepError !== 'ownerConsentRequired' ? (
            <Text style={styles.errorText}>{t(vehicleStepError)}</Text>
          ) : null}
          {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
        </View>
        {!readOnly ? (
          <Pressable
            style={({ pressed }) => [
              styles.continueButton,
              (pressed || saving) && styles.pressed,
            ]}
            onPress={continueFromVehicleDetails}
            disabled={saving}
            accessibilityRole="button"
          >
            {saving ? (
              <ActivityIndicator color={palette.inverseText} />
            ) : (
              <Text style={styles.continueButtonText}>
                {fromManage ? t('submitForApproval').toUpperCase() : t('continue').toUpperCase()}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={showRegistrationStateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRegistrationStateModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowRegistrationStateModal(false)}>
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('vehicleRegistrationState')}</Text>
            <TextInput
              style={styles.languageSearchInput}
              value={registrationStateSearch}
              onChangeText={setRegistrationStateSearch}
              placeholder={t('searchState')}
              placeholderTextColor="#777777"
              autoCorrect={false}
            />
            <ScrollView style={styles.knownLanguagesList}>
              {INDIAN_STATES_AND_UTS.filter((state) =>
                state.toLowerCase().includes(registrationStateSearch.trim().toLowerCase()),
              ).map((state) => (
                <Pressable
                  key={state}
                  style={[
                    styles.languageRow,
                    vehicleValues.registrationState === state && styles.languageRowActive,
                  ]}
                  onPress={() => {
                    updateVehicle('registrationState', state);
                    setShowRegistrationStateModal(false);
                    setRegistrationStateSearch('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: vehicleValues.registrationState === state }}
                >
                  <Text style={styles.languageName}>{state}</Text>
                  {vehicleValues.registrationState === state ? (
                    <Text style={styles.languageTick}>Γ£ô</Text>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={vehiclePickerField !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setVehiclePickerField(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setVehiclePickerField(null)}>
          <View style={styles.languageSheet}>
            {vehiclePickerField ? (
              <>
                <Text style={styles.languageTitle}>
                  {t(VEHICLE_PICKER_OPTIONS[vehiclePickerField].titleKey)}
                </Text>
                {VEHICLE_PICKER_OPTIONS[vehiclePickerField].options.map((optionKey) => (
                  <Pressable
                    key={optionKey}
                    style={styles.languageRow}
                    onPress={() => selectVehicleOption(optionKey)}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: vehicleValues[vehiclePickerField] === optionKey,
                    }}
                  >
                    <Text style={styles.languageName}>{t(optionKey)}</Text>
                    {vehicleValues[vehiclePickerField] === optionKey ? (
                      <Text style={styles.languageTick}>Γ£ô</Text>
                    ) : null}
                  </Pressable>
                ))}
              </>
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </SignUpShell>
  );
};

export default VehicleDetailsScreen;
