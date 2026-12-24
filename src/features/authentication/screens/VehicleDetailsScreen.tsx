import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';

import { TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import { AuthStackParamList } from '../../../navigation/types';
import { useSignUp } from '../../../context/SignUpContext';
import { apiRequest, requireSessionToken, showAlert, uploadSelectedDocuments } from '../../../services/api';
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

const COMMERCIAL_SERVICE_OPTIONS = ['Intercity', 'Intracity', 'Both'] as const;

const VehicleDetailsScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<AuthStackParamList, 'VehicleDetails'>>();
  const fromManage = Boolean(route.params?.fromManage);
  const readOnly = Boolean(route.params?.readOnly);
  const vehicleId = route.params?.vehicleId;
  const rejectionReason = route.params?.rejectionReason ?? '';
  const { t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(signUpStyles);
  const {
    serviceTier,
    vehicleCategory,
    setVehicleCategory,
    ownershipType,
    setOwnershipType,
    ownerConsent,
    setOwnerConsent,
    vehicleValues,
    documents,
    updateVehicle,
    vehicleStepError,
    setVehicleStepError,
    openDatePicker,
    pickCameraPhoto,
    pickDocument,
    renderDocumentPicker,
  } = useSignUp();

  const [vehiclePickerField, setVehiclePickerField] = useState<VehiclePickerField | null>(null);
  const [showCommercialServiceModal, setShowCommercialServiceModal] = useState(false);
  const [showRegistrationStateModal, setShowRegistrationStateModal] = useState(false);
  const [registrationStateSearch, setRegistrationStateSearch] = useState('');
  const [showNumberPlateSourceModal, setShowNumberPlateSourceModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [uploadedDocFields, setUploadedDocFields] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!fromManage || readOnly || !vehicleId) return;
    let active = true;
    (async () => {
      try {
        const token = await requireSessionToken();
        const { driver } = await apiRequest<{
          driver: { documents: { field: string }[] };
        }>('/api/drivers/me', { token });
        if (!active) return;
        const map: Record<string, boolean> = {};
        for (const doc of driver.documents ?? []) {
          map[doc.field] = true;
        }
        setUploadedDocFields(map);
      } catch {
        // Ignore transient fetch error
      }
    })();
    return () => {
      active = false;
    };
  }, [fromManage, readOnly, vehicleId]);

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

    if (fromManage) {
      const missing: string[] = [];
      const hasVal = (key: keyof typeof vehicleValues) =>
        Boolean(vehicleValues[key] && String(vehicleValues[key]).trim().length > 0);
      const hasDoc = (docKey: keyof typeof documents, apiField: string) =>
        Boolean(documents[docKey]) || (Boolean(vehicleId) && Boolean(uploadedDocFields[apiField]));

      if (vehicleCategory === 'fourWheeler' && serviceTier === 'commercialVehicle' && !hasVal('commercialServiceType')) {
        missing.push('Service Type');
      }
      if (!hasVal('rcNumber')) missing.push('RC Number');
      if (!hasDoc('vehicleRc', 'vehicle_rc')) missing.push('Vehicle RC Upload');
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
      if (!hasDoc('numberPlatePhoto', 'number_plate_photo')) missing.push('Number Plate Photo');
      if (!hasDoc('vehicleFront', 'vehicle_front')) missing.push('Vehicle Front Photo');
      if (!hasDoc('vehicleBack', 'vehicle_back')) missing.push('Vehicle Back Photo');
      if (!hasDoc('vehicleLeft', 'vehicle_left')) missing.push('Vehicle Left Photo');
      if (!hasDoc('vehicleRight', 'vehicle_right')) missing.push('Vehicle Right Photo');
      if (!hasDoc('vehicleWithRider', 'vehicle_with_rider')) missing.push('Vehicle With Rider Photo');
      if (!hasVal('insuranceProvider')) missing.push('Insurance Provider');
      if (!hasVal('insurancePolicyNumber')) missing.push('Insurance Policy Number');
      if (!hasVal('insuranceExpiryDate')) missing.push('Insurance Expiry Date');
      if (
        vehicleCategory !== 'twoWheeler' &&
        serviceTier !== 'privateVehicle' &&
        (serviceTier === 'commercialVehicle' ||
          vehicleCategory !== 'fourWheeler' ||
          hasVal('commercialServiceType') ||
          hasVal('permitNumber'))
      ) {
        if (!hasVal('permitName')) missing.push('Permit Name');
        if (!hasVal('permitNumber')) missing.push('Permit Number');
        if (!hasVal('permitIssuer')) missing.push('Permit Issuer');
        if (!hasVal('permitCategory')) missing.push('Permit Category');
        if (!hasVal('permitExpiryDate')) missing.push('Permit Expiry Date');
        if (!hasDoc('permitDocument', 'permit_document')) missing.push('Permit Document Upload');
      }

      if (missing.length > 0) {
        const msg = `Please fill all mandatory fields:\n• ${missing.join('\n• ')}`;
        setSubmitError(msg);
        showAlert('Missing Details', msg);
        return;
      }
    }

    setVehicleStepError('');

    setSaving(true);
    try {
      const token = await requireSessionToken();
      await uploadSelectedDocuments(
        documents,
        [
          'vehicleRc',
          'vehicleFront',
          'vehicleBack',
          'vehicleLeft',
          'vehicleRight',
          'vehicleWithRider',
          'numberPlatePhoto',
          'insuranceDocument',
          'puccDocument',
          'permitDocument',
          'rentalAgreement',
        ],
        token,
      );
      await apiRequest('/api/drivers/vehicle', {
        method: 'PUT',
        token,
        body: {
          ...(vehicleId ? { vehicleId } : {}),
          category: vehicleCategory,
          ownershipType,
          ownerConsent,
          ...vehicleValues,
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
          onPress={() => setVehiclePickerField(field)}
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
          <Text style={styles.dropdownChevron}>▼</Text>
        </Pressable>
      </View>
    );
  };

  const renderVehicleDateField = (field: VehicleDateField, labelKey: TranslationKey) => (
    <FormField
      key={field}
      label={t(labelKey)}
      value={vehicleValues[field] ?? ''}
      onChangeText={(value) => updateVehicle(field, formatDateInput(value))}
      placeholder={t('dateFormat')}
      keyboardType="number-pad"
      maxLength={10}
      accessibilityLabel={t(labelKey)}
      action={
        <Pressable
          onPress={() => openDatePicker({ type: 'vehicle', field, labelKey })}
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

  return (
    <SignUpShell step={5} showSkip manageMode={fromManage}>
      <View style={styles.form}>
        <Text style={styles.screenTitle}>{t('vehicleDetails')}</Text>
        {readOnly ? (
          <View style={styles.infoBlock}>
            <Text style={[styles.infoText, { fontWeight: '700' }]}>
              Vehicle details are locked and read-only.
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
          {vehicleCategory === 'fourWheeler' && serviceTier === 'commercialVehicle' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>SELECT YOUR SERVICES</Text>
              <Pressable
                style={styles.fieldBox}
                onPress={() => setShowCommercialServiceModal(true)}
                accessibilityRole="button"
                accessibilityLabel="Select Your Services"
              >
                <Text
                  style={[
                    styles.fieldInput,
                    vehicleValues.commercialServiceType
                      ? styles.pickerValue
                      : styles.pickerPlaceholder,
                  ]}
                >
                  {vehicleValues.commercialServiceType || 'Select Your Services'}
                </Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
            </View>
          ) : null}
          <FormField
            label={t('vehicleRcNumber')}
            value={vehicleValues.rcNumber ?? ''}
            onChangeText={(value) => updateVehicle('rcNumber', value)}
            placeholder={t('vehicleRcNumber')}
            autoCapitalize="characters"
          />
          {renderDocumentPicker('vehicleRc', 'vehicleRcUpload')}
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
              />
            ),
          )}
          {renderVehicleDropdown('fuelType', 'vehicleFuelType', 'selectFuelType')}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('vehicleRegistrationState').toUpperCase()}</Text>
            <Pressable
              style={styles.fieldBox}
              onPress={() => setShowRegistrationStateModal(true)}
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
              <Text style={styles.dropdownChevron}>▼</Text>
            </Pressable>
          </View>
          {vehicleCategory === 'twoWheeler' ? (
            <FormField
              label={t('vehicleColor')}
              value={vehicleValues.vehicleColor ?? ''}
              onChangeText={(value) => updateVehicle('vehicleColor', value)}
              placeholder={t('vehicleColor')}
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
              />
              <View style={styles.twoColumnRow}>
                <FormField
                  label={t('vehicleColor')}
                  value={vehicleValues.vehicleColor ?? ''}
                  onChangeText={(value) => updateVehicle('vehicleColor', value)}
                  placeholder={t('vehicleColor')}
                  containerStyle={styles.column}
                />
                {vehicleCategory !== 'threeWheeler' ? (
                  <Pressable
                    style={[styles.consentRow, styles.column, styles.acAvailableOption]}
                    onPress={() =>
                      updateVehicle(
                        'acAvailable',
                        vehicleValues.acAvailable === 'yes' ? 'no' : 'yes',
                      )
                    }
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
              />
              <FormField
                label={t('ownerAadhaar')}
                value={vehicleValues.ownerAadhaar ?? ''}
                onChangeText={(value) => updateVehicle('ownerAadhaar', value)}
                placeholder={t('ownerAadhaar')}
                keyboardType="number-pad"
              />
              <FormField
                label={t('ownerMobile')}
                value={vehicleValues.ownerMobile ?? ''}
                onChangeText={(value) => updateVehicle('ownerMobile', value)}
                placeholder={t('ownerMobile')}
                keyboardType="phone-pad"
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
                <Text style={[styles.fieldLabel, styles.ownerConsentHeading]}>Consent :</Text>
                <View style={styles.ownerConsentRow}>
                  <Text style={styles.ownerConsentText}>{t('ownerConsentMessage')}</Text>
                  <Pressable
                    style={styles.ownerConsentControl}
                    onPress={() => {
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
                    <Text style={styles.ownerConsentRequired}>* Required</Text>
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
              <View style={styles.optionalUploadLabel}>
                <Text style={styles.vehicleSectionTitle}>{t('rentalAgencyName').toUpperCase()}</Text>
                <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
              </View>
              <FormField
                label={`${t('rentalAgencyName')} [${t('notMandatory')}]`}
                value={vehicleValues.rentalAgencyName ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyName', value)}
                placeholder={t('rentalAgencyName')}
              />
              <FormField
                label={`${t('rentalManagerName')} [${t('notMandatory')}]`}
                value={vehicleValues.rentalManagerName ?? ''}
                onChangeText={(value) => updateVehicle('rentalManagerName', value)}
                placeholder={t('rentalManagerName')}
              />
              <FormField
                label={`${t('rentalAgencyNumber')} [${t('notMandatory')}]`}
                value={vehicleValues.rentalAgencyNumber ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyNumber', value)}
                placeholder={t('rentalAgencyNumber')}
                keyboardType="phone-pad"
              />
              <FormField
                label={`${t('rentalAgencyAddress')} [${t('notMandatory')}]`}
                value={vehicleValues.rentalAgencyAddress ?? ''}
                onChangeText={(value) => updateVehicle('rentalAgencyAddress', value)}
                placeholder={t('rentalAgencyAddress')}
              />
              <View style={styles.optionalUploadLabel}>
                <Text style={styles.fieldLabel}>{t('rentalAgreementUpload').toUpperCase()}</Text>
                <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
              </View>
              {renderDocumentPicker('rentalAgreement', 'rentalAgreementUpload', false)}
              <View style={styles.optionalUploadLabel}>
                <Text style={styles.fieldLabel}>{t('agreementExpiryDate').toUpperCase()}</Text>
                <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
              </View>
              {renderVehicleDateField('agreementExpiryDate', 'agreementExpiryDate')}
            </>
          ) : null}
          <Text style={styles.vehicleSectionTitle}>{t('vehiclePhotos').toUpperCase()}</Text>
          {renderDocumentPicker(
            'numberPlatePhoto',
            'vehicleNumberPlatePhoto',
            true,
          )}
          {renderDocumentPicker('vehicleFront', 'vehicleFrontPhoto')}
          {renderDocumentPicker('vehicleBack', 'vehicleBackPhoto')}
          {renderDocumentPicker('vehicleLeft', 'vehicleLeftPhoto')}
          {renderDocumentPicker('vehicleRight', 'vehicleRightPhoto')}
          {renderDocumentPicker('vehicleWithRider', 'vehicleWithRiderPhoto')}
          <Text style={styles.vehicleSectionTitle}>{t('insuranceDetails').toUpperCase()}</Text>
          {([
            ['insuranceProvider', 'insuranceProvider'],
            ['insurancePolicyNumber', 'insurancePolicyNumber'],
          ] as const).map(([field, labelKey]) => (
            <FormField
              key={field}
              label={t(labelKey)}
              value={vehicleValues[field] ?? ''}
              onChangeText={(value) => updateVehicle(field, value)}
              placeholder={t(labelKey)}
              autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
            />
          ))}
          {renderVehicleDateField('insuranceExpiryDate', 'insuranceExpiryDate')}
          <View style={styles.optionalUploadLabel}>
            <Text style={styles.fieldLabel}>{t('insuranceDocumentUpload').toUpperCase()}</Text>
            <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
          </View>
          {renderDocumentPicker('insuranceDocument', 'insuranceDocumentUpload', false)}
          <View style={styles.optionalUploadLabel}>
            <Text style={styles.vehicleSectionTitle}>{t('puccDetails').toUpperCase()}</Text>
            <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
          </View>
          {([
            ['puccNumber', 'puccNumber'],
            ['puccExpiryDate', 'puccExpiryDate'],
          ] as const).map(([field, labelKey]) =>
            field === 'puccExpiryDate' ? (
              renderVehicleDateField(field, labelKey)
            ) : (
              <FormField
                key={field}
                label={t(labelKey)}
                value={vehicleValues[field] ?? ''}
                onChangeText={(value) => updateVehicle(field, value)}
                placeholder={t(labelKey)}
                autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
              />
            ),
          )}
          {renderDocumentPicker('puccDocument', 'puccDocumentUpload')}
          {vehicleCategory !== 'twoWheeler' && serviceTier !== 'privateVehicle' ? (
            <>
              <Text style={styles.vehicleSectionTitle}>{t('permitDetails').toUpperCase()}</Text>
              {([
                ['permitName', 'permitName'],
                ['permitNumber', 'permitNumber'],
                ['permitIssuer', 'permitIssuer'],
                ['permitCategory', 'permitCategory'],
                ['permitExpiryDate', 'permitExpiryDate'],
              ] as const).map(([field, labelKey]) =>
                field === 'permitExpiryDate' ? (
                  renderVehicleDateField(field, labelKey)
                ) : (
                  <FormField
                    key={field}
                    label={t(labelKey)}
                    value={vehicleValues[field] ?? ''}
                    onChangeText={(value) => updateVehicle(field, value)}
                    placeholder={t(labelKey)}
                    autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
                  />
                ),
              )}
              {renderDocumentPicker('permitDocument', 'permitDocumentUpload')}
            </>
          ) : null}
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
                {fromManage ? 'SUBMIT FOR APPROVAL' : t('continue').toUpperCase()}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={showCommercialServiceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCommercialServiceModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowCommercialServiceModal(false)}
        >
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>Select Your Services</Text>
            {COMMERCIAL_SERVICE_OPTIONS.map((option) => (
              <Pressable
                key={option}
                style={styles.languageRow}
                onPress={() => {
                  updateVehicle('commercialServiceType', option);
                  setShowCommercialServiceModal(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{
                  selected: vehicleValues.commercialServiceType === option,
                }}
              >
                <Text style={styles.languageName}>{option}</Text>
                {vehicleValues.commercialServiceType === option ? (
                  <Text style={styles.languageTick}>✓</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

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
              placeholder="Search state"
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
                    <Text style={styles.languageTick}>✓</Text>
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
                      <Text style={styles.languageTick}>✓</Text>
                    ) : null}
                  </Pressable>
                ))}
              </>
            ) : null}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={showNumberPlateSourceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNumberPlateSourceModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowNumberPlateSourceModal(false)}
        >
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('vehicleNumberPlatePhoto')}</Text>
            <Pressable
              style={styles.languageRow}
              onPress={() => {
                setShowNumberPlateSourceModal(false);
                void pickCameraPhoto('numberPlatePhoto');
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>{t('takePhoto')}</Text>
            </Pressable>
            <Pressable
              style={styles.languageRow}
              onPress={() => {
                setShowNumberPlateSourceModal(false);
                void pickDocument('numberPlatePhoto');
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>{t('upload')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SignUpShell>
  );
};

export default VehicleDetailsScreen;