import React, { createContext, useContext, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { TranslationKey } from '../localization';
import { useLang } from './LangContext';
import { useThemedStyles } from '../theme/useThemedStyles';
import {
  BankValues,
  BLACK,
  CalendarDropdown,
  CalendarTarget,
  CameraIcon,
  DriverService,
  FormErrors,
  FormValues,
  Gender,
  getDocumentName,
  IdentityValues,
  INITIAL_FORM,
  MUTED,
  OwnershipType,
  RegistrationDocumentAsset,
  RegistrationDocumentField,
  ServiceOption,
  signUpStyles,
  VehicleCategory,
  VehicleField,
} from '../features/authentication/components/signUpShared';

interface SignUpContextValue {
  form: FormValues;
  setForm: React.Dispatch<React.SetStateAction<FormValues>>;
  errors: FormErrors;
  setErrors: React.Dispatch<React.SetStateAction<FormErrors>>;
  gender: Gender;
  setGender: React.Dispatch<React.SetStateAction<Gender>>;
  identity: IdentityValues;
  setIdentity: React.Dispatch<React.SetStateAction<IdentityValues>>;
  cameraError: TranslationKey | '';
  setCameraError: React.Dispatch<React.SetStateAction<TranslationKey | ''>>;
  documents: Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>;
  bank: BankValues;
  setBank: React.Dispatch<React.SetStateAction<BankValues>>;
  serviceOption: ServiceOption | null;
  setServiceOption: React.Dispatch<React.SetStateAction<ServiceOption | null>>;
  selectedDriverService: DriverService | null;
  setSelectedDriverService: React.Dispatch<React.SetStateAction<DriverService | null>>;
  vehicleCategory: VehicleCategory | null;
  setVehicleCategory: React.Dispatch<React.SetStateAction<VehicleCategory | null>>;
  ownershipType: OwnershipType | null;
  setOwnershipType: React.Dispatch<React.SetStateAction<OwnershipType | null>>;
  ownerConsent: boolean;
  setOwnerConsent: React.Dispatch<React.SetStateAction<boolean>>;
  vehicleValues: Partial<Record<VehicleField, string>>;
  updateVehicle: (field: VehicleField, value: string) => void;
  vehicleStepError: TranslationKey | '';
  setVehicleStepError: React.Dispatch<React.SetStateAction<TranslationKey | ''>>;
  showDatePicker: boolean;
  setShowDatePicker: React.Dispatch<React.SetStateAction<boolean>>;
  calendarTarget: CalendarTarget;
  calendarDropdown: CalendarDropdown;
  setCalendarDropdown: React.Dispatch<React.SetStateAction<CalendarDropdown>>;
  calendarMonth: number;
  setCalendarMonth: React.Dispatch<React.SetStateAction<number>>;
  calendarYear: number;
  setCalendarYear: React.Dispatch<React.SetStateAction<number>>;
  openDatePicker: (target: Exclude<CalendarTarget, null>) => void;
  selectCalendarDay: (day: number, latestSelectableDate: Date) => void;
  pickDocument: (field: RegistrationDocumentField) => Promise<void>;
  pickCameraPhoto: (field: RegistrationDocumentField) => Promise<void>;
  renderDocumentPicker: (
    field: RegistrationDocumentField,
    labelKey: TranslationKey,
    showDocumentLabel?: boolean,
    onPressHandler?: () => void,
  ) => React.ReactNode;
  renderCameraPicker: (
    field: RegistrationDocumentField,
    buttonLabelKey: TranslationKey,
    accessibilityLabelKey: TranslationKey,
    disabled?: boolean,
  ) => React.ReactNode;
}

const SignUpContext = createContext<SignUpContextValue | undefined>(undefined);

export const SignUpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);

  const [form, setForm] = useState<FormValues>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [gender, setGender] = useState<Gender>(null);
  const [identity, setIdentity] = useState<IdentityValues>({
    aadhaarNumber: '',
    panNumber: '',
    drivingLicenseNumber: '',
  });
  const [cameraError, setCameraError] = useState<TranslationKey | ''>('');
  const [documents, setDocuments] = useState<
    Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>
  >({});
  const [bank, setBank] = useState<BankValues>({
    upiId: '',
    bankAccountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    bankName: '',
    branchName: '',
  });
  const [serviceOption, setServiceOption] = useState<ServiceOption | null>(null);
  const [selectedDriverService, setSelectedDriverService] = useState<DriverService | null>(null);
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory | null>(null);
  const [ownershipType, setOwnershipType] = useState<OwnershipType | null>(null);
  const [ownerConsent, setOwnerConsent] = useState(false);
  const [vehicleValues, setVehicleValues] = useState<Partial<Record<VehicleField, string>>>({});
  const [vehicleStepError, setVehicleStepError] = useState<TranslationKey | ''>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>(null);
  const [calendarDropdown, setCalendarDropdown] = useState<CalendarDropdown>(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear() - 18);

  const updateVehicle = (field: VehicleField, value: string) => {
    setVehicleValues((current) => ({ ...current, [field]: value }));
    setVehicleStepError('');
  };

  const openDatePicker = (target: Exclude<CalendarTarget, null>) => {
    const dateText = target.type === 'dob' ? form.dob : vehicleValues[target.field] ?? '';
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateText);
    if (match) {
      setCalendarMonth(Number(match[2]) - 1);
      setCalendarYear(Number(match[3]));
    } else {
      setCalendarMonth(new Date().getMonth());
      setCalendarYear(
        target.type === 'dob' ? new Date().getFullYear() - 18 : new Date().getFullYear(),
      );
    }
    setCalendarTarget(target);
    setCalendarDropdown(null);
    setShowDatePicker(true);
  };

  const selectCalendarDay = (day: number, latestSelectableDate: Date) => {
    const selectedDate = new Date(calendarYear, calendarMonth, day);
    if (calendarTarget?.type === 'dob' && selectedDate > latestSelectableDate) return;

    const formattedDate = `${String(day).padStart(2, '0')}/${String(calendarMonth + 1).padStart(2, '0')}/${calendarYear}`;
    if (calendarTarget?.type === 'dob') {
      setForm((current) => ({ ...current, dob: formattedDate }));
      setErrors((current) => ({ ...current, dob: undefined }));
    } else if (calendarTarget?.type === 'vehicle') {
      updateVehicle(calendarTarget.field, formattedDate);
    }
    setShowDatePicker(false);
  };

  const pickDocument = async (field: RegistrationDocumentField) => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!result.canceled && result.assets[0]) {
      setDocuments((current) => ({ ...current, [field]: result.assets[0] }));
    }
  };

  const pickCameraPhoto = async (field: RegistrationDocumentField) => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setCameraError('cameraPermissionDenied');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setDocuments((current) => ({ ...current, [field]: result.assets[0] }));
      setCameraError('');
    }
  };

  const renderDocumentPicker = (
    field: RegistrationDocumentField,
    labelKey: TranslationKey,
    showDocumentLabel = true,
    onPressHandler?: () => void,
  ) => {
    const asset = documents[field];
    return (
      <Pressable
        key={field}
        style={[
          styles.uploadButton,
          !showDocumentLabel && styles.cameraDocumentUploadButton,
        ]}
        onPress={onPressHandler ?? (() => pickDocument(field))}
        accessibilityRole="button"
        accessibilityLabel={t(labelKey)}
      >
        {asset || showDocumentLabel ? (
          <Text style={styles.uploadButtonText}>
            {asset ? getDocumentName(asset) : t(labelKey)}
          </Text>
        ) : null}
        <View style={styles.documentUploadPrompt}>
          <CameraIcon color={BLACK} />
          <Text style={styles.uploadAction}>{t('upload')}</Text>
        </View>
      </Pressable>
    );
  };

  const renderCameraPicker = (
    field: RegistrationDocumentField,
    buttonLabelKey: TranslationKey,
    accessibilityLabelKey: TranslationKey,
    disabled = false,
  ) => {
    const asset = documents[field];
    return (
      <Pressable
        key={field}
        style={[styles.cameraUploadButton, disabled && styles.cameraUploadButtonDisabled]}
        onPress={() => pickCameraPhoto(field)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={t(accessibilityLabelKey)}
        accessibilityState={{ disabled }}
      >
        <CameraIcon color={disabled ? MUTED : BLACK} />
        <Text style={styles.cameraUploadButtonText}>
          {asset ? getDocumentName(asset) : t(buttonLabelKey)}
        </Text>
      </Pressable>
    );
  };

  return (
    <SignUpContext.Provider
      value={{
        form,
        setForm,
        errors,
        setErrors,
        gender,
        setGender,
        identity,
        setIdentity,
        cameraError,
        setCameraError,
        documents,
        bank,
        setBank,
        serviceOption,
        setServiceOption,
        selectedDriverService,
        setSelectedDriverService,
        vehicleCategory,
        setVehicleCategory,
        ownershipType,
        setOwnershipType,
        ownerConsent,
        setOwnerConsent,
        vehicleValues,
        updateVehicle,
        vehicleStepError,
        setVehicleStepError,
        showDatePicker,
        setShowDatePicker,
        calendarTarget,
        calendarDropdown,
        setCalendarDropdown,
        calendarMonth,
        setCalendarMonth,
        calendarYear,
        setCalendarYear,
        openDatePicker,
        selectCalendarDay,
        pickDocument,
        pickCameraPhoto,
        renderDocumentPicker,
        renderCameraPicker,
      }}
    >
      {children}
    </SignUpContext.Provider>
  );
};

export function useSignUp(): SignUpContextValue {
  const ctx = useContext(SignUpContext);
  if (!ctx) throw new Error('useSignUp must be used inside SignUpProvider');
  return ctx;
}