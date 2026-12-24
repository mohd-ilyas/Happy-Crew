import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { TranslationKey } from '../localization';
import { useLang } from './LangContext';
import { apiRequest } from '../services/api';
import { supabase } from '../features/authentication/screens/supabase';
import { useThemedStyles } from '../theme/useThemedStyles';
import {
  BankValues,
  BLACK,
  CalendarDropdown,
  CalendarTarget,
  CameraIcon,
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
  ServiceTier,
  signUpStyles,
  VehicleCategory,
  VehicleField,
} from '../features/authentication/components/signUpShared';

interface SignUpContextValue {
  form: FormValues;
  setForm: React.Dispatch<React.SetStateAction<FormValues>>;
  crewId: string;
  setCrewId: React.Dispatch<React.SetStateAction<string>>;
  errors: FormErrors;
  setErrors: React.Dispatch<React.SetStateAction<FormErrors>>;
  gender: Gender;
  setGender: React.Dispatch<React.SetStateAction<Gender>>;
  termsAccepted: boolean;
  setTermsAccepted: React.Dispatch<React.SetStateAction<boolean>>;
  identity: IdentityValues;
  setIdentity: React.Dispatch<React.SetStateAction<IdentityValues>>;
  cameraError: TranslationKey | '';
  setCameraError: React.Dispatch<React.SetStateAction<TranslationKey | ''>>;
  documents: Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>;
  setDocuments: React.Dispatch<
    React.SetStateAction<Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>>
  >;
  uploadedDocuments: Partial<Record<string, string>>;
  setUploadedDocuments: React.Dispatch<React.SetStateAction<Partial<Record<string, string>>>>;
  removeDocument: (field: RegistrationDocumentField) => Promise<void>;
  bank: BankValues;
  setBank: React.Dispatch<React.SetStateAction<BankValues>>;
  serviceOption: ServiceOption | null;
  setServiceOption: React.Dispatch<React.SetStateAction<ServiceOption | null>>;
  serviceTier: ServiceTier | null;
  setServiceTier: React.Dispatch<React.SetStateAction<ServiceTier | null>>;
  vehicleCategory: VehicleCategory | null;
  setVehicleCategory: React.Dispatch<React.SetStateAction<VehicleCategory | null>>;
  ownershipType: OwnershipType | null;
  setOwnershipType: React.Dispatch<React.SetStateAction<OwnershipType | null>>;
  ownerConsent: boolean;
  setOwnerConsent: React.Dispatch<React.SetStateAction<boolean>>;
  vehicleValues: Partial<Record<VehicleField, string>>;
  setVehicleValues: React.Dispatch<React.SetStateAction<Partial<Record<VehicleField, string>>>>;
  updateVehicle: (field: VehicleField, value: string) => void;
  resetVehicleDetails: () => void;
  resetAllSignUp: () => void;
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
  pickGalleryPhoto: (field: RegistrationDocumentField) => Promise<void>;
  openDocumentPreview: (uri: string, title: string) => void;
  renderDocumentPicker: (
    field: RegistrationDocumentField,
    labelKey: TranslationKey,
    showDocumentLabel?: boolean,
    onPressHandler?: () => void,
    options?: {
      allowFileOrCamera?: boolean;
      uploadedFileName?: string;
      onBeforePress?: () => void;
      onRemoved?: () => void;
    },
  ) => React.ReactNode;
  renderCameraPicker: (
    field: RegistrationDocumentField,
    buttonLabelKey: TranslationKey,
    accessibilityLabelKey: TranslationKey,
    disabled?: boolean,
    uploadedFileName?: string,
    options?: {
      allowFileOrCamera?: boolean;
      onBeforePress?: () => void;
      onRemoved?: () => void;
    },
  ) => React.ReactNode;
}

const DOCUMENT_API_FIELD_MAP: Record<RegistrationDocumentField, string> = {
  aadhaarFront: 'aadhaar_front',
  aadhaarBack: 'aadhaar_back',
  panFront: 'pan_front',
  panBack: 'pan_back',
  drivingLicenseFront: 'driving_license_front',
  drivingLicenseBack: 'driving_license_back',
  fitnessCertificate: 'fitness_certificate',
  policeNoc: 'police_noc',
  vehicleRcFront: 'vehicle_rc_front',
  vehicleRcBack: 'vehicle_rc_back',
  vehicleFront: 'vehicle_front',
  vehicleBack: 'vehicle_back',
  vehicleLeft: 'vehicle_left',
  vehicleRight: 'vehicle_right',
  vehicleWithRider: 'vehicle_with_rider',
  numberPlatePhoto: 'number_plate_photo',
  profilePhoto: 'profile_photo',
  insuranceDocument: 'insurance_document',
  puccDocument: 'pucc_document',
  permitDocument: 'permit_document',
  rentalAgreement: 'rental_agreement',
  vehicleFitnessCertificate: 'vehicle_fitness_certificate',
  vehicleInsidePhoto: 'vehicle_inside_photo',
};

const SignUpContext = createContext<SignUpContextValue | undefined>(undefined);

const RemoveIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 6l12 12M18 6L6 18"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

const EyeIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12} r={2.8} stroke={color} strokeWidth={1.8} />
  </Svg>
);

const ReloadIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SignUpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useLang();
  const styles = useThemedStyles(signUpStyles);

  const [form, setForm] = useState<FormValues>(INITIAL_FORM);
  const [crewId, setCrewId] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [gender, setGender] = useState<Gender>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [identity, setIdentity] = useState<IdentityValues>({
    aadhaarNumber: '',
    panNumber: '',
    drivingLicenseNumber: '',
  });
  const [cameraError, setCameraError] = useState<TranslationKey | ''>('');
  const [documents, setDocuments] = useState<
    Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>
  >({});
  const [uploadedDocuments, setUploadedDocuments] = useState<Partial<Record<string, string>>>({});
  const [bank, setBank] = useState<BankValues>({
    upiId: '',
    bankAccountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    bankName: '',
    branchName: '',
  });
  const [serviceOption, setServiceOption] = useState<ServiceOption | null>(null);
  const [serviceTier, setServiceTier] = useState<ServiceTier | null>(null);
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
  const [webCameraField, setWebCameraField] = useState<{
    field: RegistrationDocumentField;
    title: string;
  } | null>(null);
  const [previewDocument, setPreviewDocument] = useState<{
    uri: string;
    title: string;
    field?: RegistrationDocumentField;
    readOnly?: boolean;
    onRemoved?: () => void;
  } | null>(null);
  const [sourcePickerField, setSourcePickerField] = useState<{
    field: RegistrationDocumentField;
    title: string;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const updateVehicle = (field: VehicleField, value: string) => {
    setVehicleValues((current) => ({ ...current, [field]: value }));
    setVehicleStepError('');
  };

  const resetVehicleDetails = () => {
    setOwnershipType(null);
    setOwnerConsent(false);
    setVehicleValues({});
    setVehicleStepError('');
    setDocuments((current) => {
      const next = { ...current };
      const vehicleDocs: RegistrationDocumentField[] = [
        'vehicleRcFront',
        'vehicleRcBack',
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
        'vehicleFitnessCertificate',
        'vehicleInsidePhoto',
      ];
      for (const key of vehicleDocs) {
        delete next[key];
      }
      return next;
    });
    setUploadedDocuments((current) => {
      const next = { ...current };
      const vehicleApiFields = [
        'vehicle_rc',
        'vehicle_rc_front',
        'vehicle_rc_back',
        'vehicle_front',
        'vehicle_back',
        'vehicle_left',
        'vehicle_right',
        'vehicle_with_rider',
        'number_plate_photo',
        'insurance_document',
        'pucc_document',
        'permit_document',
        'rental_agreement',
        'vehicle_fitness_certificate',
        'vehicle_inside_photo',
      ];
      for (const apiField of vehicleApiFields) {
        delete next[apiField];
      }
      return next;
    });
  };

  const resetAllSignUp = () => {
    setForm(INITIAL_FORM);
    setCrewId('');
    setErrors({});
    setGender(null);
    setTermsAccepted(false);
    setIdentity({ aadhaarNumber: '', panNumber: '', drivingLicenseNumber: '' });
    setCameraError('');
    setDocuments({});
    setUploadedDocuments({});
    setBank({
      upiId: '',
      bankAccountHolderName: '',
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      branchName: '',
    });
    setServiceOption(null);
    setServiceTier(null);
    setVehicleCategory(null);
    setOwnershipType(null);
    setOwnerConsent(false);
    setVehicleValues({});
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

  const stopWebCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !webCameraField) {
      stopWebCamera();
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('cameraPermissionDenied');
          setWebCameraField(null);
          return;
        }
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraError('');
      } catch {
        if (!cancelled) {
          setCameraError('cameraPermissionDenied');
          setWebCameraField(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      stopWebCamera();
    };
  }, [webCameraField]);

  const captureWebPhoto = () => {
    const video = videoRef.current;
    const target = webCameraField;
    if (!video || !target || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const uri = URL.createObjectURL(blob);
        const asset: ImagePicker.ImagePickerAsset = {
          uri,
          width: canvas.width,
          height: canvas.height,
          fileName: `${target.field}.jpg`,
          mimeType: 'image/jpeg',
          fileSize: blob.size,
        };
        setDocuments((current) => ({ ...current, [target.field]: asset }));
        setCameraError('');
        stopWebCamera();
        setWebCameraField(null);
      },
      'image/jpeg',
      0.85,
    );
  };

  const pickCameraPhoto = async (field: RegistrationDocumentField) => {
    if (Platform.OS === 'web') {
      setWebCameraField({ field, title: field });
      return;
    }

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

  const pickGalleryPhoto = async (field: RegistrationDocumentField) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setCameraError('cameraPermissionDenied');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setDocuments((current) => ({ ...current, [field]: result.assets[0] }));
      setCameraError('');
    }
  };

  const removeDocument = async (field: RegistrationDocumentField) => {
    const apiField = DOCUMENT_API_FIELD_MAP[field];
    setDocuments((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setUploadedDocuments((current) => {
      const next = { ...current };
      delete next[apiField];
      return next;
    });

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token) {
        await apiRequest(`/api/documents/${encodeURIComponent(field)}`, {
          method: 'DELETE',
          token,
        });
      }
    } catch {
      // Local removal succeeded; ignore transient delete errors when offline or unuploaded
    }
  };

  const openStoredDocumentPreview = async (
    field: RegistrationDocumentField,
    title: string,
    readOnly = false,
    onRemoved?: () => void,
  ) => {
    const localUri = documents[field]?.uri;
    if (localUri) {
      setPreviewDocument({ uri: localUri, title, field, readOnly, onRemoved });
      return;
    }

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const res = await apiRequest<{ viewUrl: string }>(
        `/api/documents/${encodeURIComponent(field)}/view-url`,
        { token },
      );
      setPreviewDocument({ uri: res.viewUrl, title, field, readOnly, onRemoved });
    } catch {
      // Ignore transient view URL errors
    }
  };

  const renderDocumentPicker = (
    field: RegistrationDocumentField,
    labelKey: TranslationKey,
    showDocumentLabel = true,
    onPressHandler?: () => void,
    options?: {
      allowFileOrCamera?: boolean;
      uploadedFileName?: string;
      onBeforePress?: () => void;
      onRemoved?: () => void;
    },
  ) => {
    const asset = documents[field];
    const hasUploaded = Boolean(asset || options?.uploadedFileName);
    const triggerUpload = () => {
      options?.onBeforePress?.();
      if (onPressHandler) {
        onPressHandler();
      } else if (options?.allowFileOrCamera) {
        setSourcePickerField({ field, title: t(labelKey) });
      } else {
        void pickCameraPhoto(field);
      }
    };

    return (
      <View key={field} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          style={[
            styles.uploadButton,
            !showDocumentLabel && !hasUploaded && styles.cameraDocumentUploadButton,
            { flex: 1 },
          ]}
          onPress={triggerUpload}
          accessibilityRole="button"
          accessibilityLabel={hasUploaded ? `Reupload ${t(labelKey)}` : t(labelKey)}
        >
          {hasUploaded || showDocumentLabel ? (
            <Text style={[styles.uploadButtonText, { flex: 1 }]} numberOfLines={1}>
              {asset
                ? getDocumentName(asset)
                : options?.uploadedFileName
                  ? options.uploadedFileName
                  : t(labelKey)}
            </Text>
          ) : null}
          {hasUploaded ? (
            <ReloadIcon color={BLACK} />
          ) : (
            <View style={styles.documentUploadPrompt}>
              <CameraIcon color={BLACK} />
              <Text style={styles.uploadAction}>{t('upload')}</Text>
            </View>
          )}
        </Pressable>
        {hasUploaded ? (
          <Pressable
            style={{
              borderWidth: 2,
              borderColor: BLACK,
              paddingHorizontal: 10,
              paddingVertical: 10,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onPress={() =>
              void openStoredDocumentPreview(field, t(labelKey), false, options?.onRemoved)
            }
            accessibilityRole="button"
            accessibilityLabel={`View ${t(labelKey)}`}
          >
            <EyeIcon color={BLACK} />
          </Pressable>
        ) : null}
        {hasUploaded ? (
          <Pressable
            style={{
              borderWidth: 2,
              borderColor: BLACK,
              paddingHorizontal: 10,
              paddingVertical: 10,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onPress={() => {
              options?.onRemoved?.();
              void removeDocument(field);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${t(labelKey)}`}
          >
            <RemoveIcon color={BLACK} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const renderCameraPicker = (
    field: RegistrationDocumentField,
    buttonLabelKey: TranslationKey,
    accessibilityLabelKey: TranslationKey,
    disabled = false,
    uploadedFileName?: string,
    options?: {
      allowFileOrCamera?: boolean;
      onBeforePress?: () => void;
      onRemoved?: () => void;
    },
  ) => {
    const asset = documents[field];
    const hasUploaded = Boolean(asset || uploadedFileName);
    const triggerUpload = () => {
      options?.onBeforePress?.();
      if (options?.allowFileOrCamera) {
        setSourcePickerField({ field, title: t(accessibilityLabelKey) });
      } else {
        void pickCameraPhoto(field);
      }
    };

    return (
      <View key={field} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Pressable
          style={[
            styles.cameraUploadButton,
            { flex: 1 },
            disabled && styles.cameraUploadButtonDisabled,
          ]}
          onPress={triggerUpload}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={
            hasUploaded ? `Reupload ${t(accessibilityLabelKey)}` : t(accessibilityLabelKey)
          }
          accessibilityState={{ disabled }}
        >
          {!hasUploaded ? <CameraIcon color={disabled ? MUTED : BLACK} /> : null}
          <Text style={[styles.cameraUploadButtonText, { flexShrink: 1 }]} numberOfLines={1}>
            {asset
              ? getDocumentName(asset)
              : uploadedFileName
                ? uploadedFileName
                : t(buttonLabelKey)}
          </Text>
          {hasUploaded && !disabled ? <ReloadIcon color={BLACK} /> : null}
        </Pressable>
        {hasUploaded ? (
          <Pressable
            style={{
              borderWidth: 2,
              borderColor: BLACK,
              paddingHorizontal: 8,
              paddingVertical: 10,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onPress={() =>
              void openStoredDocumentPreview(
                field,
                t(accessibilityLabelKey),
                disabled,
                options?.onRemoved,
              )
            }
            accessibilityRole="button"
            accessibilityLabel={`View ${t(accessibilityLabelKey)}`}
          >
            <EyeIcon color={BLACK} />
          </Pressable>
        ) : null}
        {hasUploaded && !disabled ? (
          <Pressable
            style={{
              borderWidth: 2,
              borderColor: BLACK,
              paddingHorizontal: 8,
              paddingVertical: 10,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onPress={() => {
              options?.onRemoved?.();
              void removeDocument(field);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${t(accessibilityLabelKey)}`}
          >
            <RemoveIcon color={BLACK} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <SignUpContext.Provider
      value={{
        form,
        setForm,
        crewId,
        setCrewId,
        errors,
        setErrors,
        gender,
        setGender,
        termsAccepted,
        setTermsAccepted,
        identity,
        setIdentity,
        cameraError,
        setCameraError,
        documents,
        setDocuments,
        uploadedDocuments,
        setUploadedDocuments,
        removeDocument,
        bank,
        setBank,
        serviceOption,
        setServiceOption,
        serviceTier,
        setServiceTier,
        vehicleCategory,
        setVehicleCategory,
        ownershipType,
        setOwnershipType,
        ownerConsent,
        setOwnerConsent,
        vehicleValues,
        setVehicleValues,
        updateVehicle,
        resetVehicleDetails,
        resetAllSignUp,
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
        pickGalleryPhoto,
        openDocumentPreview: (uri, title) => setPreviewDocument({ uri, title }),
        renderDocumentPicker,
        renderCameraPicker,
      }}
    >
      {children}
      <Modal
        visible={Boolean(webCameraField)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          stopWebCamera();
          setWebCameraField(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('takePhoto')}</Text>
            {Platform.OS === 'web' ? (
              <View style={{ width: '100%', aspectRatio: 4 / 3, marginBottom: 14, overflow: 'hidden', borderRadius: 8, backgroundColor: '#000' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </View>
            ) : null}
            <Pressable
              style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
              onPress={captureWebPhoto}
              accessibilityRole="button"
            >
              <Text style={styles.continueButtonText}>{t('capture').toUpperCase()}</Text>
            </Pressable>
            <Pressable
              style={[styles.languageRow, { justifyContent: 'center', marginTop: 8 }]}
              onPress={() => {
                stopWebCamera();
                setWebCameraField(null);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>{t('back')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={Boolean(previewDocument)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewDocument(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPreviewDocument(null)}
        >
          <View style={[styles.languageSheet, { padding: 20 }]}>
            <Text style={styles.languageTitle}>{previewDocument?.title}</Text>
            {previewDocument?.uri ? (
              <Image
                source={{ uri: previewDocument.uri }}
                style={{ width: '100%', height: 320, borderRadius: 8, marginBottom: 16, backgroundColor: '#F2F2F2' }}
                resizeMode="contain"
              />
            ) : null}
            {previewDocument?.field && !previewDocument.readOnly ? (
              <Pressable
                style={[styles.languageRow, { justifyContent: 'center', marginBottom: 8 }]}
                onPress={() => {
                  const targetField = previewDocument.field!;
                  const onRemoved = previewDocument.onRemoved;
                  setPreviewDocument(null);
                  onRemoved?.();
                  void removeDocument(targetField);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.languageName}>{t('removeDocument').toUpperCase()}</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
              onPress={() => setPreviewDocument(null)}
              accessibilityRole="button"
            >
              <Text style={styles.continueButtonText}>{t('close').toUpperCase()}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={Boolean(sourcePickerField)}
        transparent
        animationType="fade"
        onRequestClose={() => setSourcePickerField(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSourcePickerField(null)}
        >
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>
              {sourcePickerField?.title || 'Select Upload Source'}
            </Text>
            <Pressable
              style={styles.languageRow}
              onPress={() => {
                const field = sourcePickerField?.field;
                setSourcePickerField(null);
                if (field) void pickCameraPhoto(field);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>Take Photo (Camera)</Text>
            </Pressable>
            <Pressable
              style={styles.languageRow}
              onPress={() => {
                const field = sourcePickerField?.field;
                setSourcePickerField(null);
                if (field) void pickGalleryPhoto(field);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>Choose from Gallery</Text>
            </Pressable>
            <Pressable
              style={styles.languageRow}
              onPress={() => {
                const field = sourcePickerField?.field;
                setSourcePickerField(null);
                if (field) void pickDocument(field);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>Choose File (Image / PDF)</Text>
            </Pressable>
            <Pressable
              style={[styles.languageRow, { justifyContent: 'center', marginTop: 4 }]}
              onPress={() => setSourcePickerField(null)}
              accessibilityRole="button"
            >
              <Text style={styles.languageName}>{t('close')}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </SignUpContext.Provider>
  );
};

export function useSignUp(): SignUpContextValue {
  const ctx = useContext(SignUpContext);
  if (!ctx) throw new Error('useSignUp must be used inside SignUpProvider');
  return ctx;
}