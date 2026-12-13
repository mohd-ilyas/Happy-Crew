import React, { useEffect, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import ScreenContainer from '../../../components/layout/ScreenContainer';
import {
  AudioButton,
  BackButton,
  PasswordVisibilityButton,
  ThemeButton,
} from '../../../components/icons/HeaderIcons';
import { FemaleIcon, MaleIcon } from '../../../components/icons/GenderIcons';
import { LANGUAGES, TranslationKey } from '../../../localization';
import { useLang } from '../../../context/LangContext';
import { useAudio, useAudioScreen } from '../../../context/AudioContext';
import { signUpSchema } from '../validation/signUpSchema';
import { AuthStackParamList } from '../../../navigation/types';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

type Navigation = NativeStackNavigationProp<AuthStackParamList, 'SignUp'>;
type Gender = 'male' | 'female' | null;
type OtpTarget = 'mobile' | 'email';
type RegistrationDocumentField =
  | 'aadhaarFront'
  | 'aadhaarBack'
  | 'panFront'
  | 'panBack'
  | 'drivingLicenseFront'
  | 'drivingLicenseBack'
  | 'fitnessCertificate'
  | 'policeNoc'
  | 'vehicleRc'
  | 'vehicleFront'
  | 'vehicleBack'
  | 'vehicleLeft'
  | 'vehicleRight'
  | 'vehicleWithRider'
  | 'numberPlatePhoto'
  | 'profilePhoto'
  | 'insuranceDocument'
  | 'puccDocument'
  | 'permitDocument'
  | 'rentalAgreement';

type DriverService = 'intracity' | 'intercity';
type ServiceOption = 'commercialCarTaxi' | 'carPooling' | 'twoWheeler' | 'threeWheeler' | 'fourWheeler';
type VehicleCategory = 'twoWheeler' | 'threeWheeler' | 'fourWheeler' | 'passengerGoodsAuto';
type OwnershipType = 'own' | 'friendsFamily' | 'rent';
type CalendarDropdown = 'month' | 'year' | null;
type VehicleDateField =
  | 'dateOfManufacture'
  | 'registrationDate'
  | 'agreementExpiryDate'
  | 'puccExpiryDate'
  | 'insuranceExpiryDate'
  | 'permitExpiryDate';
type CalendarTarget =
  | { type: 'dob' }
  | { type: 'vehicle'; field: VehicleDateField; labelKey: TranslationKey }
  | null;
type RegistrationDocumentAsset =
  | DocumentPicker.DocumentPickerAsset
  | ImagePicker.ImagePickerAsset;

type VehicleField =
  | 'chassisNumber'
  | 'makerClass'
  | 'brandName'
  | 'dateOfManufacture'
  | 'registrationDate'
  | 'fuelType'
  | 'registrationState'
  | 'insuranceExpiryDate'
  | 'ownerName'
  | 'ownerAadhaar'
  | 'ownerMobile'
  | 'ownerRelationship'
  | 'ownerRelationshipOther'
  | 'rentalAgencyName'
  | 'rentalManagerName'
  | 'rentalAgencyNumber'
  | 'rentalAgencyAddress'
  | 'agreementExpiryDate'
  | 'insuranceProvider'
  | 'insurancePolicyNumber'
  | 'puccNumber'
  | 'puccExpiryDate'
  | 'permitName'
  | 'permitNumber'
  | 'permitIssuer'
  | 'permitCategory'
  | 'permitExpiryDate'
  | 'passengerCapacity'
  | 'bikeModel'
  | 'rcNumber'
  | 'vehicleColor'
  | 'autoType'
  | 'carCategory'
  | 'acAvailable';

type VehiclePickerField = 'bikeModel' | 'autoType' | 'carCategory' | 'fuelType' | 'ownerRelationship';

const VEHICLE_PICKER_OPTIONS: Record<
  VehiclePickerField,
  { titleKey: TranslationKey; options: readonly TranslationKey[] }
> = {
  bikeModel: {
    titleKey: 'bikeScootySelect',
    options: ['vehicleTypeBike', 'vehicleTypeScooty'],
  },
  autoType: {
    titleKey: 'autoType',
    options: ['autoTypePassenger', 'autoTypeGoods'],
  },
  carCategory: {
    titleKey: 'carCategory',
    options: [
      'carCategoryHatchback',
      'carCategorySedan',
      'carCategorySuv',
      'carCategoryMpv',
      'carCategoryOther',
    ],
  },
  fuelType: {
    titleKey: 'vehicleFuelType',
    options: ['fuelPetrol', 'fuelDiesel', 'fuelCng', 'fuelElectric', 'fuelHybrid'],
  },
  ownerRelationship: {
    titleKey: 'ownerRelationship',
    options: [
      'relationshipFather',
      'relationshipMother',
      'relationshipGrandfather',
      'relationshipGrandmother',
      'relationshipBrother',
      'relationshipSister',
      'relationshipSpouse',
      'relationshipSon',
      'relationshipDaughter',
      'relationshipUncle',
      'relationshipAunt',
      'relationshipOther',
    ],
  },
};

interface IdentityValues {
  aadhaarNumber: string;
  panNumber: string;
  drivingLicenseNumber: string;
}

interface BankValues {
  upiId: string;
  bankAccountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName: string;
}

interface FormValues {
  fullName: string;
  mobile: string;
  gmail: string;
  username: string;
  password: string;
  confirmPassword: string;
  dob: string;
  languages: string;
  referralCode: string;
}

type ErrorField = keyof FormValues | 'gender';
type FormErrors = Partial<Record<ErrorField, TranslationKey>>;

interface FormFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  error?: string;
  action?: React.ReactNode;
  labelAction?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

const INITIAL_FORM: FormValues = {
  fullName: '',
  mobile: '',
  gmail: '',
  username: '',
  password: '',
  confirmPassword: '',
  dob: '',
  languages: '',
  referralCode: '',
};

const BLACK = '#000000';
const WHITE = '#FFFFFF';
const PAGE_BACKGROUND = '#FFFFFF';
const BORDER = '#111111';
const MUTED = '#777777';
const ERROR = '#C62828';
const KNOWN_LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Telugu',
  'Tamil',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Bengali',
  'Gujarati',
  'Punjabi',
  'Urdu',
] as const;

const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
] as const;

function formatAadhaarInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatPanInput(value: string): string {
  const characters = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let pan = '';
  for (const character of characters) {
    const position = pan.length;
    const isLetter = /^[A-Z]$/.test(character);
    if (position < 5 && isLetter) pan += character;
    else if (position >= 5 && position < 9 && /^\d$/.test(character)) pan += character;
    else if (position === 9 && isLetter) pan += character;
    if (pan.length === 10) break;
  }
  return pan;
}

function getDocumentName(asset: RegistrationDocumentAsset): string {
  if ('name' in asset) return asset.name;
  return asset.fileName ?? asset.uri.split('/').pop() ?? '';
}

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

function calculateAge(dateText: string): string {
  const [day, month, year] = dateText.split('/').map(Number);

  if (!day || !month || !year || year < 1900) return '';

  const birthDate = new Date(year, month - 1, day);
  const dateIsValid =
    birthDate.getFullYear() === year &&
    birthDate.getMonth() === month - 1 &&
    birthDate.getDate() === day;

  if (!dateIsValid) return '';

  const today = new Date();
  let age = today.getFullYear() - year;
  const birthdayHasNotArrived =
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day);

  if (birthdayHasNotArrived) age -= 1;
  return age >= 0 ? String(age) : '';
}

function calculatePasswordStrength(password: string): number {
  if (!password) return 0;

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.max(1, score);
}

const FormField: React.FC<FormFieldProps> = ({
  label,
  value,
  onChangeText,
  error,
  action,
  labelAction,
  containerStyle,
  ...inputProps
}) => {
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  return (
  <View style={[styles.fieldGroup, containerStyle]}>
    {labelAction ? (
      <View style={styles.formFieldLabelRow}>
        <Text style={[styles.fieldLabel, styles.formFieldLabel]}>{label.toUpperCase()}</Text>
        {labelAction}
      </View>
    ) : (
      <Text style={styles.fieldLabel}>{label.toUpperCase()}</Text>
    )}
    <View style={[styles.fieldBox, error && styles.fieldBoxError]}>
      <TextInput
        {...inputProps}
        style={[
          styles.fieldInput,
          inputProps.editable === false && styles.fieldInputDisabled,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={palette.placeholder}
        autoCorrect={false}
      />
      {action ? <View style={styles.fieldAction}>{action}</View> : null}
    </View>
    {error ? <Text style={styles.errorText}>{error}</Text> : null}
  </View>
  );
};

const CameraIcon: React.FC<{ color: string }> = ({ color }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 8h3l1.5-2.5h7L17 8h3v11H4V8Z"
      stroke={color}
      strokeWidth={1.7}
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={13.5} r={3.5} stroke={color} strokeWidth={1.7} />
  </Svg>
);

const SignUpScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { lang, setLang, t } = useLang();
  const { palette } = useTheme();
  const styles = useThemedStyles(baseStyles);
  const { focusField } = useAudio();
  const [form, setForm] = useState<FormValues>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [gender, setGender] = useState<Gender>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showKnownLanguagesModal, setShowKnownLanguagesModal] = useState(false);
  const [showNumberPlateSourceModal, setShowNumberPlateSourceModal] = useState(false);
  const [knownLanguageSearch, setKnownLanguageSearch] = useState('');
  const [showRegistrationStateModal, setShowRegistrationStateModal] = useState(false);
  const [registrationStateSearch, setRegistrationStateSearch] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<CalendarTarget>(null);
  const [calendarDropdown, setCalendarDropdown] = useState<CalendarDropdown>(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear() - 18);
  const [submitMessage, setSubmitMessage] = useState<TranslationKey | ''>('');
  const [currentStep, setCurrentStep] = useState(1);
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
  const [vehiclePickerField, setVehiclePickerField] = useState<VehiclePickerField | null>(null);
  const [vehicleStepError, setVehicleStepError] = useState<TranslationKey | ''>('');
  const [usernameAvailability, setUsernameAvailability] = useState<boolean | null>(null);
  const [otpTarget, setOtpTarget] = useState<OtpTarget | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<TranslationKey | ''>('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [scrollContentHeight, setScrollContentHeight] = useState(0);
  const [scrollVisibleHeight, setScrollVisibleHeight] = useState(0);
  const [scrollY] = useState(() => new Animated.Value(0));

  const age = calculateAge(form.dob);
  const passwordStrength = calculatePasswordStrength(form.password);
  const scrollThumbHeight =
    scrollContentHeight > scrollVisibleHeight && scrollVisibleHeight > 0
      ? Math.min(
          scrollVisibleHeight,
          Math.max(20, (scrollVisibleHeight * scrollVisibleHeight) / scrollContentHeight),
        )
      : 0;
  const scrollThumbPosition = scrollY.interpolate({
    inputRange: [0, Math.max(scrollContentHeight - scrollVisibleHeight, 1)],
    outputRange: [0, Math.max(scrollVisibleHeight - scrollThumbHeight, 0)],
    extrapolate: 'clamp',
  });
  const languageLabel = LANGUAGES.find((language) => language.code === lang)?.abbreviation ?? 'EN';
  const selectedKnownLanguages = form.languages
    ? form.languages.split(',').map((language) => language.trim()).filter(Boolean)
    : [];
  const filteredKnownLanguages = KNOWN_LANGUAGE_OPTIONS.filter((language) =>
    language.toLowerCase().includes(knownLanguageSearch.trim().toLowerCase()),
  );
  const aadhaarIsValid = /^\d{12}$/.test(identity.aadhaarNumber.replace(/\D/g, ''));
  const panIsValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(identity.panNumber);
  const canContinueFromIdentityDetails = aadhaarIsValid && panIsValid;
  const serviceOptions = selectedDriverService === 'intercity'
    ? ([
        ['commercialCarTaxi', 'serviceCommercialCarTaxi', 'fourWheeler'],
        ['carPooling', 'serviceCarPooling', 'fourWheeler'],
      ] as const)
    : ([
        ['twoWheeler', 'vehicleTwoWheeler', 'twoWheeler'],
        ['threeWheeler', 'vehicleThreeWheeler', 'threeWheeler'],
        ['fourWheeler', 'vehicleFourWheeler', 'fourWheeler'],
      ] as const);
  const canContinueFromBankDetails = Object.values(bank).every((value) => value.trim().length > 0);
  const mobileHasTenDigits = /^\d{10}$/.test(form.mobile);
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.gmail);
  const canContinueFromPersonalDetails =
    signUpSchema.safeParse({
      fullName: form.fullName,
      mobile: form.mobile,
      username: form.username,
      password: form.password,
      confirmPassword: form.confirmPassword,
    }).success &&
    Boolean(age) &&
    Boolean(gender) &&
    selectedKnownLanguages.length > 0 &&
    (!form.gmail.trim() || emailIsValid);
  const strengthTranslationKey: TranslationKey = (
    [
      'passwordStrengthEnter',
      'passwordStrengthVeryWeak',
      'passwordStrengthWeak',
      'passwordStrengthStrong',
      'passwordStrengthVeryStrong',
    ] as const
  )[passwordStrength];
  const calendarDaysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const calendarStartWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
  const calendarDays: (number | null)[] = [
    ...Array.from({ length: calendarStartWeekday }, () => null),
    ...Array.from({ length: calendarDaysInMonth }, (_, index) => index + 1),
  ];
  while (calendarDays.length % 7 !== 0) calendarDays.push(null);
  const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(2024, 0, 7 + index)),
  );
  const currentDate = new Date();
  const latestSelectableDate = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate(),
  );
  const monthLabels = Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(calendarYear, month, 1)),
  );
  const selectableYears = Array.from(
    { length: currentDate.getFullYear() + 21 - 1899 },
    (_, index) => currentDate.getFullYear() + 20 - index,
  );
  const activeCalendarDateText =
    calendarTarget?.type === 'dob'
      ? form.dob
      : calendarTarget?.type === 'vehicle'
        ? vehicleValues[calendarTarget.field] ?? ''
        : '';
  const selectedCalendarParts = activeCalendarDateText.split('/').map(Number);
  const selectedCalendarDay =
    selectedCalendarParts[1] === calendarMonth + 1 && selectedCalendarParts[2] === calendarYear
      ? selectedCalendarParts[0]
      : null;

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const style = document.createElement('style');
    style.textContent = `
      #signup-password-input::-ms-reveal,
      #signup-confirm-password-input::-ms-reveal {
        display: none;
      }
    `;
    document.head.appendChild(style);

    return () => style.remove();
  }, []);

  useEffect(() => {
    if (!otpTarget || otpCountdown <= 0) return;

    const timer = setTimeout(() => {
      setOtpCountdown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [otpTarget, otpCountdown]);

  useAudioScreen(t('signupInstructions'));

  const updateField = (field: keyof FormValues, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
    if (field === 'username') setUsernameAvailability(null);
    setSubmitMessage('');
  };

  const handleMobileChange = (value: string) => {
    updateField('mobile', value.replace(/\D/g, '').slice(0, 10));
    setOtpTarget(null);
    setOtpCode('');
    setOtpError('');
    setOtpCountdown(0);
  };

  const handleEmailChange = (value: string) => {
    updateField('gmail', value);
    setOtpTarget(null);
    setOtpCode('');
    setOtpError('');
    setOtpCountdown(0);
  };

  const handleDateOfBirthChange = (value: string) => {
    updateField('dob', formatDateInput(value));
  };

  const handleVehicleDateChange = (field: VehicleDateField, value: string) => {
    updateVehicle(field, formatDateInput(value));
  };

  const handleGetOtp = () => {
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      setErrors((currentErrors) => ({
        ...currentErrors,
        mobile: 'validationMobile',
      }));
      return;
    }

    setOtpTarget('mobile');
    setOtpCode('');
    setOtpError('');
    setOtpCountdown(50);
  };

  const handleGetEmailOtp = () => {
    if (!emailIsValid) {
      setErrors((currentErrors) => ({ ...currentErrors, gmail: 'validationEmail' }));
      return;
    }

    setOtpTarget('email');
    setOtpCode('');
    setOtpError('');
    setOtpCountdown(50);
  };

  const handleResendOtp = () => {
    if (!otpTarget || otpCountdown > 0) return;

    setOtpCode('');
    setOtpError('');
    setOtpCountdown(50);
  };

  const renderOtpCodeInput = (accessibilityLabel: string) => (
    <View style={styles.otpInputContainer}>
      <View style={styles.otpSlots} pointerEvents="none">
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} style={styles.otpSlot}>
            <Text style={styles.otpSlotText}>{otpCode[index] || '-'}</Text>
          </View>
        ))}
      </View>
      <TextInput
        style={styles.otpHiddenInput}
        value={otpCode}
        onChangeText={(value) => {
          setOtpCode(value.replace(/\D/g, '').slice(0, 6));
          setOtpError('');
        }}
        keyboardType="number-pad"
        maxLength={6}
        textContentType="oneTimeCode"
        caretHidden
        selectionColor="transparent"
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );

  const renderOtpResend = () => (
    <View style={styles.otpTimerRow}>
      {otpCountdown > 0 ? (
        <Text style={styles.otpTimerText}>
          {t('resendOtpCountdown').replace('{seconds}', String(otpCountdown))}
        </Text>
      ) : (
        <Pressable
          onPress={handleResendOtp}
          accessibilityRole="button"
          accessibilityLabel={t('resendOtp')}
        >
          <Text style={styles.otpResendText}>{t('resendOtp')}</Text>
        </Pressable>
      )}
    </View>
  );

  const handleVerifyOtp = () => {
    if (!/^\d{6}$/.test(otpCode)) {
      setOtpError('validationOtpLength');
      return;
    }

    setOtpError('otpUnavailable');
  };

  const updateIdentity = (field: keyof IdentityValues, value: string) => {
    setIdentity((current) => ({ ...current, [field]: value }));
  };

  const updateBank = (field: keyof BankValues, value: string) => {
    setBank((current) => ({ ...current, [field]: value }));
  };

  const updateVehicle = (field: VehicleField, value: string) => {
    setVehicleValues((current) => ({ ...current, [field]: value }));
    setVehicleStepError('');
  };

  const selectVehicleOption = (value: TranslationKey) => {
    if (!vehiclePickerField) return;
    if (vehiclePickerField === 'ownerRelationship') {
      updateVehicle('ownerRelationshipOther', '');
    }
    updateVehicle(vehiclePickerField, value);
    setVehiclePickerField(null);
  };

  const continueFromVehicleDetails = () => {
    if (!vehicleCategory) {
      setVehicleStepError('selectVehicleCategory');
      return;
    }
    if (
      (vehicleCategory === 'twoWheeler' && !vehicleValues.bikeModel) ||
      ((vehicleCategory === 'threeWheeler' || vehicleCategory === 'passengerGoodsAuto') &&
        !vehicleValues.autoType) ||
      (vehicleCategory === 'fourWheeler' && !vehicleValues.carCategory)
    ) {
      setVehicleStepError('selectVehicleType');
      return;
    }
    if (!ownershipType) {
      setVehicleStepError('selectOwnershipType');
      return;
    }
    if (ownershipType === 'friendsFamily' && !ownerConsent) {
      setVehicleStepError('ownerConsentRequired');
      return;
    }
    setVehicleStepError('');
    setCurrentStep(6);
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

  const handleGenderChange = (value: Exclude<Gender, null>) => {
    setGender(value);
    setErrors((currentErrors) => ({ ...currentErrors, gender: undefined }));
    setSubmitMessage('');
  };

  const toggleKnownLanguage = (language: string) => {
    const selected = form.languages
      ? form.languages.split(',').map((item) => item.trim()).filter(Boolean)
      : [];
    const nextSelection = selected.includes(language)
      ? selected.filter((item) => item !== language)
      : [...selected, language];
    updateField('languages', nextSelection.join(', '));
  };

  const openDatePicker = (target: Exclude<CalendarTarget, null>) => {
    const dateText =
      target.type === 'dob' ? form.dob : vehicleValues[target.field] ?? '';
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

  const selectCalendarDay = (day: number) => {
    const selectedDate = new Date(calendarYear, calendarMonth, day);
    if (calendarTarget?.type === 'dob' && selectedDate > latestSelectableDate) return;

    const formattedDate = `${String(day).padStart(2, '0')}/${String(calendarMonth + 1).padStart(2, '0')}/${calendarYear}`;
    if (calendarTarget?.type === 'dob') {
      updateField('dob', formattedDate);
    } else if (calendarTarget?.type === 'vehicle') {
      updateVehicle(calendarTarget.field, formattedDate);
    }
    setShowDatePicker(false);
  };

  const handleSubmit = () => {
    const result = signUpSchema.safeParse({
      fullName: form.fullName,
      mobile: form.mobile,
      username: form.username,
      password: form.password,
      confirmPassword: form.confirmPassword,
    });
    const nextErrors: FormErrors = {};

    if (!result.success) {
      result.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (typeof field === 'string' && !nextErrors[field as ErrorField]) {
          const validationMessages: Partial<Record<string, TranslationKey>> = {
            fullName: 'validationNameMin',
            mobile: 'validationMobile',
            username: 'validationUsernameMin',
            password: 'validationPasswordMin',
            confirmPassword: issue.code === 'custom'
              ? 'validationPasswordMismatch'
              : 'validationConfirmPassword',
          };
          const messageKey = validationMessages[field];
          if (messageKey) nextErrors[field as ErrorField] = messageKey;
        }
      });
    }

    if (!age) nextErrors.dob = 'validationDob';
    if (!gender) nextErrors.gender = 'validationGender';
    if (!form.languages.trim()) nextErrors.languages = 'validationLanguagesRequired';
    if (form.gmail.trim() && !emailIsValid) nextErrors.gmail = 'validationEmail';

    setErrors(nextErrors);
    const isComplete = Object.keys(nextErrors).length === 0;
    setSubmitMessage(isComplete ? 'detailsReady' : '');
    if (isComplete) setCurrentStep(2);
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((step) => step - 1);
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  const renderDocumentPicker = (
    field: RegistrationDocumentField,
    labelKey: TranslationKey,
    showDocumentLabel = true,
    buttonStyle?: StyleProp<ViewStyle>,
    onPressHandler?: () => void,
  ) => {
    const asset = documents[field];
    return (
      <Pressable
        key={field}
        style={[
          styles.uploadButton,
          !showDocumentLabel && styles.cameraDocumentUploadButton,
          buttonStyle,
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
      onChangeText={(value) => handleVehicleDateChange(field, value)}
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
    <ScreenContainer style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={styles.scrollArea}
          onLayout={(event) => setScrollVisibleHeight(event.nativeEvent.layout.height)}
        >
          <Animated.ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, height) => setScrollContentHeight(height)}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: false },
            )}
            scrollEventThrottle={16}
          >
          <>
            <View style={styles.header}>
              <View style={styles.headerLeading}>
                <BackButton
                  onPress={handleBack}
                  accessibilityLabel={t('goBackAccessibility')}
                />
                <Pressable
                  style={styles.languageButton}
                  onPress={() => setShowLanguageModal(true)}
                  accessibilityLabel={t('selectLanguageAccessibility')}
                >
                  <Text style={styles.languageText}>{languageLabel}</Text>
                </Pressable>
                <View style={styles.themeFrame}>
                  <ThemeButton />
                </View>
              </View>

              <View style={styles.headerSpacer} />

              <View style={styles.headerActions}>
                {currentStep === 4 || currentStep === 5 ? (
                  <Pressable
                    style={styles.skipButton}
                    onPress={() => setCurrentStep(6)}
                    accessibilityRole="button"
                    accessibilityLabel={t('skip')}
                  >
                    <Text style={styles.skipButtonText}>{t('skip')}</Text>
                  </Pressable>
                ) : null}
                <View style={styles.audioFrame}>
                  <AudioButton />
                </View>
              </View>
            </View>

            <View style={styles.progressSection} accessibilityRole="summary">
              <Text style={styles.progressLabel}>
                {t(([
                  'stepOneOfSix',
                  'stepTwoOfSix',
                  'stepThreeOfSix',
                  'stepFourOfSix',
                  'stepFiveOfSix',
                  'stepSixOfSix',
                ] as const)[currentStep - 1]).toUpperCase()}
              </Text>
              <View style={styles.progressTrack}>
                {Array.from({ length: 6 }, (_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.progressSegment,
                      currentStep > index + 1 && styles.progressSegmentComplete,
                    ]}
                  />
                ))}
              </View>
            </View>

            {currentStep === 1 ? <View style={styles.form}>
              <Text style={styles.screenTitle}>{t('personalDetails')}</Text>

              <FormField
                label={t('fullName')}
                value={form.fullName}
                onChangeText={(value) => updateField('fullName', value)}
                placeholder={t('enterFullName')}
                onFocus={() => focusField(t('fullName'))}
                autoCapitalize="words"
                error={errors.fullName ? t(errors.fullName) : undefined}
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t('mobileNumber').toUpperCase()}</Text>
                <View style={[styles.mobileRow, errors.mobile && styles.fieldBoxError]}>
                  <View style={styles.countryBox}>
                    <Text style={styles.countryText}>+91</Text>
                  </View>
                  <TextInput
                    style={styles.mobileInput}
                    value={form.mobile}
                    onChangeText={handleMobileChange}
                    placeholder={t('tenDigitNumber')}
                    placeholderTextColor={palette.placeholder}
                    keyboardType="phone-pad"
                    maxLength={10}
                    autoCorrect={false}
                    accessibilityLabel={t('mobileAccessibility')}
                    onFocus={() => focusField(t('mobileNumber'))}
                  />
                  <Pressable
                    style={[styles.otpButton, !mobileHasTenDigits && styles.otpButtonDisabled]}
                    onPress={handleGetOtp}
                    disabled={!mobileHasTenDigits}
                    accessibilityRole="button"
                    accessibilityLabel={t('getMobileOtpAccessibility')}
                    accessibilityState={{ disabled: !mobileHasTenDigits }}
                  >
                    <Text style={styles.otpButtonText}>{t('getOtp').toUpperCase()}</Text>
                  </Pressable>
                </View>
                {errors.mobile ? <Text style={styles.errorText}>{t(errors.mobile)}</Text> : null}
                {otpTarget === 'mobile' ? (
                  <View style={styles.otpPanel}>
                    <Text style={styles.otpPanelTitle}>{t('enterOtp')}</Text>
                    {renderOtpCodeInput(t('enterOtp'))}
                    <Text style={styles.otpNotice}>{t('otpUnavailable')}</Text>
                    {renderOtpResend()}
                    {otpError ? <Text style={styles.errorText}>{t(otpError)}</Text> : null}
                    <Pressable
                      style={styles.otpVerifyButton}
                      onPress={handleVerifyOtp}
                      accessibilityRole="button"
                    >
                      <Text style={styles.otpVerifyText}>{t('verifyOtp').toUpperCase()}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              <FormField
                label={t('gmailOptional')}
                value={form.gmail}
                onChangeText={handleEmailChange}
                placeholder="name@example.com"
                onFocus={() => focusField(t('gmailOptional'))}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.gmail ? t(errors.gmail) : undefined}
                action={
                  <Pressable
                    style={[styles.emailOtpButton, !emailIsValid && styles.otpButtonDisabled]}
                    onPress={handleGetEmailOtp}
                    disabled={!emailIsValid}
                    accessibilityRole="button"
                    accessibilityLabel={t('emailOtpAccessibility')}
                    accessibilityState={{ disabled: !emailIsValid }}
                  >
                    <Text style={styles.otpButtonText}>{t('getOtp').toUpperCase()}</Text>
                  </Pressable>
                }
              />

              {otpTarget === 'email' ? (
                <View style={styles.otpPanel}>
                  <Text style={styles.otpPanelTitle}>{t('enterEmailOtp')}</Text>
                  {renderOtpCodeInput(t('enterEmailOtp'))}
                  <Text style={styles.otpNotice}>{t('otpUnavailable')}</Text>
                  {renderOtpResend()}
                  {otpError ? <Text style={styles.errorText}>{t(otpError)}</Text> : null}
                  <Pressable
                    style={styles.otpVerifyButton}
                    onPress={handleVerifyOtp}
                    accessibilityRole="button"
                  >
                    <Text style={styles.otpVerifyText}>{t('verifyOtp').toUpperCase()}</Text>
                  </Pressable>
                </View>
              ) : null}

              <FormField
                label={t('username')}
                value={form.username}
                onChangeText={(value) => updateField('username', value)}
                placeholder={t('enterUsername')}
                onFocus={() => focusField(t('username'))}
                autoCapitalize="none"
                error={errors.username ? t(errors.username) : undefined}
              />
              {form.username.trim().length >= 4 ? (
                <Text
                  style={[
                    styles.usernameAvailability,
                    usernameAvailability === true && styles.usernameAvailable,
                    usernameAvailability === false && styles.usernameUnavailable,
                  ]}
                >
                  {t(
                    usernameAvailability === true
                      ? 'usernameAvailable'
                      : usernameAvailability === false
                        ? 'usernameUnavailable'
                        : 'usernameAvailabilityNotConnected',
                  )}
                </Text>
              ) : null}

              <FormField
                label={t('password')}
                nativeID="signup-password-input"
                value={form.password}
                onChangeText={(value) => updateField('password', value)}
                placeholder={t('enterPassword')}
                onFocus={() => focusField(t('password'), true)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                error={errors.password ? t(errors.password) : undefined}
                action={
                  <PasswordVisibilityButton
                    visible={showPassword}
                    onPress={() => setShowPassword((visible) => !visible)}
                  />
                }
              />
              <View style={styles.passwordStrengthBars}>
                {[1, 2, 3, 4].map((segment) => (
                  <View
                    key={segment}
                    style={[
                      styles.passwordStrengthBar,
                      passwordStrength >= segment && styles.passwordStrengthBarActive,
                    ]}
                  />
                ))}
              </View>
              {form.password ? (
                <View style={styles.passwordStrengthCaption}>
                  <Text style={styles.passwordStrengthLabel}>{t('passwordStrengthLabel')}</Text>
                  <Text style={styles.passwordStrengthValue}>{t(strengthTranslationKey)}</Text>
                </View>
              ) : null}
              <Text style={styles.accountLoginNote}>{t('accountLoginLater')}</Text>

              <FormField
                label={t('confirmPassword')}
                nativeID="signup-confirm-password-input"
                value={form.confirmPassword}
                onChangeText={(value) => updateField('confirmPassword', value)}
                placeholder={t('reenterPassword')}
                onFocus={() => focusField(t('confirmPassword'), true)}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                error={errors.confirmPassword ? t(errors.confirmPassword) : undefined}
                action={
                  <PasswordVisibilityButton
                    visible={showConfirmPassword}
                    onPress={() => setShowConfirmPassword((visible) => !visible)}
                  />
                }
              />

              <View style={styles.twoColumnRow}>
                <View style={[styles.fieldGroup, styles.column]}>
                  <Text style={styles.fieldLabel}>{t('dateOfBirth').toUpperCase()}</Text>
                  <View style={[styles.fieldBox, errors.dob && styles.fieldBoxError]}>
                    <TextInput
                      style={styles.fieldInput}
                      value={form.dob}
                      onChangeText={handleDateOfBirthChange}
                      placeholder={t('dateFormat')}
                      placeholderTextColor={palette.placeholder}
                      keyboardType="number-pad"
                      maxLength={10}
                      accessibilityLabel={t('dateOfBirth')}
                    />
                    <Pressable
                      style={styles.fieldAction}
                      onPress={() => openDatePicker({ type: 'dob' })}
                      accessibilityRole="button"
                      accessibilityLabel={t('dateOfBirth')}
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
                  </View>
                  {errors.dob ? <Text style={styles.errorText}>{t(errors.dob)}</Text> : null}
                </View>
                <FormField
                  label={t('age')}
                  value={age}
                  editable={false}
                  placeholder="-"
                  containerStyle={styles.column}
                />
              </View>

              <Text style={styles.fieldLabel}>{t('yourGender').toUpperCase()}</Text>
              <View style={styles.genderRow}>
                <Pressable
                  style={[styles.genderOption, gender === 'male' && styles.genderOptionActive]}
                  onPress={() => handleGenderChange('male')}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: gender === 'male' }}
                  accessibilityLabel={t('male')}
                >
                  <MaleIcon size={62} color={gender === 'male' ? palette.inverseText : palette.text} />
                </Pressable>
                <Pressable
                  style={[styles.genderOption, gender === 'female' && styles.genderOptionActive]}
                  onPress={() => handleGenderChange('female')}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: gender === 'female' }}
                  accessibilityLabel={t('female')}
                >
                  <FemaleIcon size={62} color={gender === 'female' ? palette.inverseText : palette.text} />
                </Pressable>
              </View>
              {errors.gender ? <Text style={styles.errorText}>{t(errors.gender)}</Text> : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{`${t('languagesKnown').toUpperCase()} *`}</Text>
                <Pressable
                  style={[styles.fieldBox, errors.languages && styles.fieldBoxError]}
                  onPress={() => setShowKnownLanguagesModal(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('languagesKnown')}
                >
                  {selectedKnownLanguages.length > 0 ? (
                    <View style={styles.inlineLanguageChips}>
                      {selectedKnownLanguages.map((language) => (
                        <View key={language} style={styles.inlineLanguageChip}>
                          <Text style={styles.inlineLanguageChipText}>{language}</Text>
                          <Pressable
                            onPress={() => toggleKnownLanguage(language)}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${language}`}
                          >
                            <Text style={styles.inlineLanguageChipRemove}>×</Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text numberOfLines={1} style={[styles.fieldInput, styles.pickerPlaceholder]}>
                      {t('knownLanguagesPlaceholder')}
                    </Text>
                  )}
                  <Text style={styles.dropdownChevron}>▼</Text>
                </Pressable>
                {errors.languages ? (
                  <Text style={styles.errorText}>{t(errors.languages)}</Text>
                ) : null}
              </View>

              <FormField
                label={t('referralCode')}
                value={form.referralCode}
                onChangeText={(value) => updateField('referralCode', value)}
                placeholder={t('optional')}
                onFocus={() => focusField(t('referralCode'))}
                autoCapitalize="characters"
                labelAction={
                  <Pressable
                    style={styles.referralHelpButton}
                    onPress={() => navigation.navigate('ReferralDetails')}
                    accessibilityRole="button"
                    accessibilityLabel={t('referralDetailsTitle')}
                  >
                    <Text style={styles.referralHelpText}>?</Text>
                  </Pressable>
                }
              />

              {submitMessage ? <Text style={styles.successText}>{t(submitMessage)}</Text> : null}

              <Pressable
                style={({ pressed }) => [
                  styles.continueButton,
                  !canContinueFromPersonalDetails && styles.continueButtonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSubmit}
                disabled={!canContinueFromPersonalDetails}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canContinueFromPersonalDetails }}
              >
                <Text style={styles.continueButtonText}>{t('saveContinueStep2').toUpperCase()}</Text>
              </Pressable>
            </View> : currentStep === 2 ? (
              <View style={styles.form}>
                <Text style={styles.screenTitle}>{t('identityDetails')}</Text>
                <FormField
                  label={t('aadhaarNumber')}
                  value={identity.aadhaarNumber}
                  onChangeText={(value) => updateIdentity('aadhaarNumber', formatAadhaarInput(value))}
                  placeholder={t('aadhaarNumberPlaceholder')}
                  keyboardType="number-pad"
                  maxLength={14}
                  error={
                    identity.aadhaarNumber && !aadhaarIsValid
                      ? t('validationAadhaarFormat')
                      : undefined
                  }
                />
                <Text style={styles.fieldLabel}>{t('aadhaarUpload').toUpperCase()}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('aadhaarFront', 'front', 'aadhaarFrontUpload')}
                  {renderCameraPicker('aadhaarBack', 'backSide', 'aadhaarBackUpload')}
                </View>
                <FormField
                  label={t('panNumber')}
                  value={identity.panNumber}
                  onChangeText={(value) => updateIdentity('panNumber', formatPanInput(value))}
                  placeholder={t('panNumberPlaceholder')}
                  autoCapitalize="characters"
                  maxLength={10}
                  error={
                    identity.panNumber && !panIsValid
                      ? t('validationPanFormat')
                      : undefined
                  }
                />
                <Text style={styles.fieldLabel}>{t('panUpload').toUpperCase()}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker('panFront', 'front', 'panFrontUpload')}
                  {renderCameraPicker('panBack', 'backSide', 'panBackUpload')}
                </View>
                {cameraError ? <Text style={styles.errorText}>{t(cameraError)}</Text> : null}
                <FormField
                  label={t('drivingLicenseNumber')}
                  value={identity.drivingLicenseNumber}
                  onChangeText={(value) => updateIdentity('drivingLicenseNumber', value.toUpperCase())}
                  placeholder={t('drivingLicenseNumber')}
                  autoCapitalize="characters"
                />
                <Text style={styles.fieldLabel}>{t('drivingLicenseUpload').toUpperCase()}</Text>
                <View style={styles.cameraUploadRow}>
                  {renderCameraPicker(
                    'drivingLicenseFront',
                    'front',
                    'drivingLicenseFrontUpload',
                  )}
                  {renderCameraPicker(
                    'drivingLicenseBack',
                    'backSide',
                    'drivingLicenseBackUpload',
                  )}
                </View>
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('fitnessCertificateUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('fitnessCertificate', 'fitnessCertificateUpload', false)}
                <View style={styles.optionalUploadLabel}>
                  <Text style={styles.fieldLabel}>{t('policeNocUpload').toUpperCase()}</Text>
                  <Text style={styles.optionalFieldText}>[{t('notMandatory')}]</Text>
                </View>
                {renderDocumentPicker('policeNoc', 'policeNocUpload', false)}
                <Text style={styles.otpNotice}>{t('documentUploadNotice')}</Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.continueButton,
                    !canContinueFromIdentityDetails && styles.continueButtonDisabled,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setCurrentStep(3)}
                  disabled={!canContinueFromIdentityDetails}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canContinueFromIdentityDetails }}
                >
                  <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
                </Pressable>
              </View>
            ) : currentStep === 3 ? (
              <View style={styles.form}>
                <Text style={styles.fieldLabel}>{t('profilePhotoLiveImage').toUpperCase()}</Text>
                {renderDocumentPicker('profilePhoto', 'profilePhotoLiveImage', false)}
                <FormField
                  label={`${t('upiId')} (${t('forPayout')})`}
                  value={bank.upiId}
                  onChangeText={(value) => updateBank('upiId', value)}
                  placeholder={t('upiId')}
                  autoCapitalize="none"
                />
                <Text style={styles.fieldLabel}>{t('bankAccountDetails').toUpperCase()}</Text>
                <FormField
                  label={t('bankName')}
                  value={bank.bankName}
                  onChangeText={(value) => updateBank('bankName', value)}
                  placeholder={t('bankName')}
                />
                <FormField
                  label={t('bankAccountHolderName')}
                  value={bank.bankAccountHolderName}
                  onChangeText={(value) => updateBank('bankAccountHolderName', value)}
                  placeholder={t('bankAccountHolderName')}
                  autoCapitalize="words"
                />
                <FormField
                  label={t('accountNumber')}
                  value={bank.accountNumber}
                  onChangeText={(value) => updateBank('accountNumber', value.replace(/\D/g, ''))}
                  placeholder={t('accountNumber')}
                  keyboardType="number-pad"
                />
                <FormField
                  label={t('ifscCode')}
                  value={bank.ifscCode}
                  onChangeText={(value) => updateBank('ifscCode', value.toUpperCase())}
                  placeholder={t('ifscCode')}
                  autoCapitalize="characters"
                />
                <FormField
                  label={t('branchName')}
                  value={bank.branchName}
                  onChangeText={(value) => updateBank('branchName', value)}
                  placeholder={t('branchName')}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.continueButton,
                    !canContinueFromBankDetails && styles.continueButtonDisabled,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setCurrentStep(4)}
                  accessibilityRole="button"
                  disabled={!canContinueFromBankDetails}
                  accessibilityState={{ disabled: !canContinueFromBankDetails }}
                >
                  <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
                </Pressable>
              </View>
            ) : currentStep === 4 ? (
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
                        <Text style={styles.driverServiceCardDescription}>
                          [{t(descriptorKey)}]
                        </Text>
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
                  onPress={() => setCurrentStep(5)}
                  disabled={!serviceOption}
                  accessibilityRole="button"
                >
                  <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
                </Pressable>
              </View>
            ) : currentStep === 5 ? (
              <View style={styles.form}>
                <Text style={styles.screenTitle}>{t('vehicleDetails')}</Text>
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
                />
                {renderDocumentPicker('vehicleRc', 'vehicleRcUpload')}
                {([
                  ['chassisNumber', 'vehicleChassisNumber'],
                  ['makerClass', 'vehicleMakerClass'],
                  ['brandName', 'vehicleBrandName'],
                  ['dateOfManufacture', 'vehicleManufactureDate'],
                  ['registrationDate', 'vehicleRegistrationDate'],
                ] as const).map(([field, labelKey]) => (
                  field === 'dateOfManufacture' || field === 'registrationDate'
                    ? renderVehicleDateField(field, labelKey)
                    : (
                      <FormField
                        key={field}
                        label={t(labelKey)}
                        value={vehicleValues[field] ?? ''}
                        onChangeText={(value) => updateVehicle(field, value)}
                        placeholder={t(labelKey)}
                        autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
                      />
                    )
                ))}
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
                    <Text style={[styles.choiceOptionText, ownershipType === ownership && styles.choiceOptionTextSelected]}>
                      {t(labelKey)}
                    </Text>
                  </Pressable>
                ))}
                {ownershipType === 'friendsFamily' ? (
                  <>
                    <FormField label={t('ownerName')} value={vehicleValues.ownerName ?? ''} onChangeText={(value) => updateVehicle('ownerName', value)} placeholder={t('ownerName')} />
                    <FormField label={t('ownerAadhaar')} value={vehicleValues.ownerAadhaar ?? ''} onChangeText={(value) => updateVehicle('ownerAadhaar', value)} placeholder={t('ownerAadhaar')} keyboardType="number-pad" />
                    <FormField label={t('ownerMobile')} value={vehicleValues.ownerMobile ?? ''} onChangeText={(value) => updateVehicle('ownerMobile', value)} placeholder={t('ownerMobile')} keyboardType="phone-pad" />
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
                    <FormField label={t('rentalAgencyName')} value={vehicleValues.rentalAgencyName ?? ''} onChangeText={(value) => updateVehicle('rentalAgencyName', value)} placeholder={t('rentalAgencyName')} />
                    <FormField label={t('rentalManagerName')} value={vehicleValues.rentalManagerName ?? ''} onChangeText={(value) => updateVehicle('rentalManagerName', value)} placeholder={t('rentalManagerName')} />
                    <FormField label={t('rentalAgencyNumber')} value={vehicleValues.rentalAgencyNumber ?? ''} onChangeText={(value) => updateVehicle('rentalAgencyNumber', value)} placeholder={t('rentalAgencyNumber')} keyboardType="phone-pad" />
                    <FormField label={t('rentalAgencyAddress')} value={vehicleValues.rentalAgencyAddress ?? ''} onChangeText={(value) => updateVehicle('rentalAgencyAddress', value)} placeholder={t('rentalAgencyAddress')} />
                    {renderDocumentPicker('rentalAgreement', 'rentalAgreementUpload')}
                    {renderVehicleDateField('agreementExpiryDate', 'agreementExpiryDate')}
                  </>
                ) : null}
                <Text style={styles.vehicleSectionTitle}>{t('vehiclePhotos').toUpperCase()}</Text>
                {renderDocumentPicker(
                  'numberPlatePhoto',
                  'vehicleNumberPlatePhoto',
                  true,
                  undefined,
                  () => setShowNumberPlateSourceModal(true),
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
                {renderDocumentPicker('insuranceDocument', 'insuranceDocumentUpload')}
                <Text style={styles.vehicleSectionTitle}>{t('puccDetails').toUpperCase()}</Text>
                {([
                  ['puccNumber', 'puccNumber'],
                  ['puccExpiryDate', 'puccExpiryDate'],
                ] as const).map(([field, labelKey]) => (
                  field === 'puccExpiryDate'
                    ? renderVehicleDateField(field, labelKey)
                    : (
                      <FormField
                        key={field}
                        label={t(labelKey)}
                        value={vehicleValues[field] ?? ''}
                        onChangeText={(value) => updateVehicle(field, value)}
                        placeholder={t(labelKey)}
                        autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
                      />
                    )
                ))}
                {renderDocumentPicker('puccDocument', 'puccDocumentUpload')}
                {vehicleCategory !== 'twoWheeler' && serviceOption !== 'carPooling' ? (
                  <>
                    <Text style={styles.vehicleSectionTitle}>{t('permitDetails').toUpperCase()}</Text>
                    {([
                      ['permitName', 'permitName'],
                      ['permitNumber', 'permitNumber'],
                      ['permitIssuer', 'permitIssuer'],
                      ['permitCategory', 'permitCategory'],
                      ['permitExpiryDate', 'permitExpiryDate'],
                    ] as const).map(([field, labelKey]) => (
                      field === 'permitExpiryDate'
                        ? renderVehicleDateField(field, labelKey)
                        : (
                          <FormField
                            key={field}
                            label={t(labelKey)}
                            value={vehicleValues[field] ?? ''}
                            onChangeText={(value) => updateVehicle(field, value)}
                            placeholder={t(labelKey)}
                            autoCapitalize={field.toLowerCase().includes('number') ? 'characters' : 'sentences'}
                          />
                        )
                    ))}
                    {renderDocumentPicker('permitDocument', 'permitDocumentUpload')}
                  </>
                ) : null}
                {vehicleStepError && vehicleStepError !== 'ownerConsentRequired' ? (
                  <Text style={styles.errorText}>{t(vehicleStepError)}</Text>
                ) : null}
                <Text style={styles.otpNotice}>{t('documentUploadNotice')}</Text>
                <Pressable
                  style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
                  onPress={continueFromVehicleDetails}
                  accessibilityRole="button"
                >
                  <Text style={styles.continueButtonText}>{t('continue').toUpperCase()}</Text>
                </Pressable>
              </View>
            ) : currentStep === 6 ? (
              <View style={styles.form}>
                <Text style={styles.screenTitle}>{t('onboardingInstructionsTitle')}</Text>
                <Text style={styles.otpNotice}>{t('onboardingNotConnected')}</Text>
                <View style={styles.infoBlock}>
                  <Text style={styles.infoText}>{t('onboardingInstructionsBody')}</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}
                  onPress={() => setSubmitMessage('registrationSubmitUnavailable')}
                  accessibilityRole="button"
                >
                  <Text style={styles.continueButtonText}>{t('submitRegistration').toUpperCase()}</Text>
                </Pressable>
                {submitMessage === 'registrationSubmitUnavailable' ? (
                  <Text style={styles.errorText}>{t(submitMessage)}</Text>
                ) : null}
              </View>
            ) : null}

          </>
          </Animated.ScrollView>
          {scrollThumbHeight > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.scrollThumb,
                {
                  height: scrollThumbHeight,
                  transform: [{ translateY: scrollThumbPosition }],
                },
              ]}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={showLanguageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowLanguageModal(false)}>
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('selectLanguage')}</Text>
            {LANGUAGES.map((language) => (
              <Pressable
                key={language.code}
                style={[styles.languageRow, lang === language.code && styles.languageRowActive]}
                onPress={() => {
                  setLang(language.code);
                  setShowLanguageModal(false);
                }}
              >
                <Text style={styles.languageNative}>{language.abbreviation}</Text>
                <Text style={styles.languageName}>{t(language.label)}</Text>
                {lang === language.code ? <Text style={styles.languageTick}>✓</Text> : null}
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
                  style={[styles.languageRow, vehicleValues.registrationState === state && styles.languageRowActive]}
                  onPress={() => {
                    updateVehicle('registrationState', state);
                    setShowRegistrationStateModal(false);
                    setRegistrationStateSearch('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: vehicleValues.registrationState === state }}
                >
                  <Text style={styles.languageName}>{state}</Text>
                  {vehicleValues.registrationState === state ? <Text style={styles.languageTick}>✓</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={showKnownLanguagesModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowKnownLanguagesModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowKnownLanguagesModal(false)}
        >
          <View style={styles.languageSheet}>
            <Text style={styles.languageTitle}>{t('languagesKnown')}</Text>
            <Text style={styles.knownLanguagesHint}>{t('selectKnownLanguages')}</Text>
            {selectedKnownLanguages.length > 0 ? (
              <View style={styles.modalChipRow}>
                {selectedKnownLanguages.map((language) => (
                  <View key={language} style={styles.modalChip}>
                    <Text style={styles.modalChipText}>{language}</Text>
                    <Pressable
                      onPress={() => toggleKnownLanguage(language)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${language}`}
                    >
                      <Text style={styles.modalChipRemove}>×</Text>
                    </Pressable>
                  </View>
                ))}
                <Pressable
                  style={styles.clearLanguagesButton}
                  onPress={() => updateField('languages', '')}
                  accessibilityRole="button"
                >
                  <Text style={styles.clearLanguagesText}>Clear all ×</Text>
                </Pressable>
              </View>
            ) : null}
            <TextInput
              style={styles.languageSearchInput}
              value={knownLanguageSearch}
              onChangeText={setKnownLanguageSearch}
              placeholder="Search language"
              placeholderTextColor="#777777"
              autoCorrect={false}
            />
            <ScrollView style={styles.knownLanguagesList}>
              {filteredKnownLanguages.map((language) => {
                const selected = selectedKnownLanguages.includes(language);
                return (
                  <Pressable
                    key={language}
                    style={[styles.languageRow, selected && styles.languageRowActive]}
                    onPress={() => toggleKnownLanguage(language)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={styles.languageName}>{language}</Text>
                    {selected ? <Text style={styles.languageTick}>✓</Text> : null}
                  </Pressable>
                );
              })}
              {filteredKnownLanguages.length === 0 ? (
                <Text style={styles.noOptionsText}>No options</Text>
              ) : null}
            </ScrollView>
            <Pressable
              style={styles.knownLanguagesDoneButton}
              onPress={() => setShowKnownLanguagesModal(false)}
              accessibilityRole="button"
            >
              <Text style={styles.knownLanguagesDoneText}>{t('done').toUpperCase()}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowDatePicker(false)}>
          <View style={styles.datePickerSheet}>
            <View style={styles.datePickerHeader}>
              <Text style={styles.languageTitle}>
                {calendarTarget?.type === 'vehicle'
                  ? t(calendarTarget.labelKey)
                  : t('dateOfBirth')}
              </Text>
              <Pressable
                onPress={() => setShowDatePicker(false)}
                accessibilityRole="button"
                accessibilityLabel={t('close')}
              >
                <Text style={styles.datePickerClose}>×</Text>
              </Pressable>
            </View>
            <View style={styles.calendarSelectors}>
              <Pressable
                style={styles.calendarSelector}
                onPress={() => setCalendarDropdown(calendarDropdown === 'month' ? null : 'month')}
                accessibilityRole="button"
              >
                <Text style={styles.calendarSelectorText}>{monthLabels[calendarMonth]}</Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
              <Pressable
                style={styles.calendarSelector}
                onPress={() => setCalendarDropdown(calendarDropdown === 'year' ? null : 'year')}
                accessibilityRole="button"
              >
                <Text style={styles.calendarSelectorText}>{calendarYear}</Text>
                <Text style={styles.dropdownChevron}>▼</Text>
              </Pressable>
            </View>
            {calendarDropdown === 'month' ? (
              <ScrollView style={styles.calendarDropdownList}>
                {monthLabels.map((month, index) => (
                  <Pressable
                    key={month}
                    style={[
                      styles.calendarDropdownItem,
                      index === calendarMonth && styles.calendarDropdownItemSelected,
                    ]}
                    onPress={() => {
                      setCalendarMonth(index);
                      setCalendarDropdown(null);
                    }}
                  >
                    <Text style={styles.calendarDropdownText}>{month}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : calendarDropdown === 'year' ? (
              <ScrollView style={styles.calendarDropdownList}>
                {selectableYears.map((year) => (
                  <Pressable
                    key={year}
                    style={[
                      styles.calendarDropdownItem,
                      year === calendarYear && styles.calendarDropdownItemSelected,
                    ]}
                    onPress={() => {
                      setCalendarYear(year);
                      setCalendarDropdown(null);
                    }}
                  >
                    <Text style={styles.calendarDropdownText}>{year}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <ScrollView style={styles.calendarDaysScroll}>
                <View style={styles.calendarWeekRow}>
                  {weekdayLabels.map((weekday, index) => (
                    <Text key={`${weekday}-${index}`} style={styles.calendarWeekday}>
                      {weekday}
                    </Text>
                  ))}
                </View>
                <View style={styles.calendarGrid}>
                  {calendarDays.map((day, index) => {
                    if (day === null) {
                      return <View key={`empty-${index}`} style={styles.calendarDayCell} />;
                    }
                    const futureDate =
                      calendarTarget?.type === 'dob' &&
                      new Date(calendarYear, calendarMonth, day) > latestSelectableDate;
                    const selected = day === selectedCalendarDay;
                    return (
                      <Pressable
                        key={`day-${day}`}
                        style={[
                          styles.calendarDayCell,
                          selected && styles.calendarDaySelected,
                          futureDate && styles.calendarDayDisabled,
                        ]}
                        onPress={() => selectCalendarDay(day)}
                        disabled={futureDate}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: futureDate, selected }}
                      >
                        <Text
                          style={[
                            styles.calendarDayText,
                            selected && styles.calendarDayTextSelected,
                          ]}
                        >
                          {day}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}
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
    </ScreenContainer>
  );
};

const baseStyles = StyleSheet.create({
  screen: {
    backgroundColor: PAGE_BACKGROUND,
  },
  keyboardArea: {
    flex: 1,
  },
  scrollArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 0,
  },
  scrollThumb: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
    choiceOption: {
      minHeight: 44,
      marginBottom: 10,
      paddingHorizontal: 12,
      borderWidth: 2,
      borderColor: BORDER,
      backgroundColor: WHITE,
      justifyContent: 'center',
    },
    choiceOptionSelected: {
      backgroundColor: BLACK,
    },
    choiceOptionText: {
      color: BLACK,
      fontSize: 10,
      fontWeight: '700',
    },
    choiceOptionTextSelected: {
      color: WHITE,
    },
  serviceSelectionHeader: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  serviceSelectionBackButton: {
    minWidth: 62,
    height: 28,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceSelectionBackText: {
    color: BLACK,
    fontSize: 8,
    fontWeight: '700',
  },
  serviceSelectionSpacer: {
    width: 62,
  },
  serviceSelectionTitle: {
    flex: 1,
    color: BLACK,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  serviceSelectionSubtitle: {
    color: BLACK,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 8,
  },
  driverServiceCards: {
    width: '100%',
    alignItems: 'center',
    marginTop: 24,
  },
  driverServiceCard: {
    width: '54%',
    aspectRatio: 1,
    marginBottom: 18,
    padding: 14,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverServiceCardSelected: {
    backgroundColor: '#c7c1c1',
  },
  driverServiceCardText: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  driverServiceCardDescription: {
    color: BLACK,
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
    continueButtonDisabled: {
      opacity: 0.45,
    },
  skipButton: {
    minWidth: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
    skipButtonText: {
      color: BLACK,
      fontSize: 10,
      fontWeight: '700',
      textDecorationLine: 'underline',
    },
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerSpacer: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
  },
  headerLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
  },
  progressSection: {
    paddingHorizontal: 20,
    paddingTop: 1,
    marginBottom: 18,
  },
  progressLabel: {
    color: BLACK,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 8,
  },
  progressTrack: {
    flexDirection: 'row',
    columnGap: 6,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: WHITE,
  },
  progressSegmentComplete: {
    backgroundColor: BLACK,
  },
  languageButton: {
    width: 43,
    height: 36,
    borderWidth: 2,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: {
    color: BLACK,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  themeFrame: {
    width: 38,
    height: 36,
    borderWidth: 2,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioFrame: {
    width: 38,
    height: 36,
    borderWidth: 2,
    borderColor: BORDER,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    paddingHorizontal: 20,
  },
  screenTitle: {
    color: BLACK,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 13,
  },
  vehicleSectionTitle: {
    color: BLACK,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 6,
  },
  fieldGroup: {
    width: '100%',
    marginBottom: 12,
  },
  usernameAvailability: {
    marginTop: -7,
    marginBottom: 10,
    fontSize: 9,
    fontWeight: '600',
    color: '#16803C',
  },
  uploadButton: {
    minHeight: 40,
    marginBottom: 8,
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 8,
  },
  cameraDocumentUploadButton: {
    justifyContent: 'center',
  },
  documentUploadPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
  },
  uploadButtonText: {
    flex: 1,
    color: BLACK,
    fontSize: 9,
    fontWeight: '700',
  },
  uploadAction: {
    color: '#000000',
    fontSize: 9,
    fontWeight: '800',
  },
  optionalUploadLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
  },
  optionalFieldText: {
    marginBottom: 5,
    color: MUTED,
    fontSize: 9,
    fontWeight: '600',
  },
  cameraUploadRow: {
    flexDirection: 'row',
    columnGap: 10,
    marginBottom: 8,
  },
  cameraUploadButton: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 5,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 6,
  },
  cameraUploadButtonDisabled: {
    backgroundColor: '#F1F1F1',
    borderColor: '#BDBDBD',
  },
  cameraUploadButtonText: {
    flexShrink: 1,
    color: BLACK,
    fontSize: 9,
    fontWeight: '700',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    columnGap: 8,
  },
  ownerConsentBlock: {
    marginBottom: 12,
  },
  ownerConsentHeading: {
    textDecorationLine: 'underline',
  },
  ownerConsentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ownerConsentText: {
    flex: 1,
    paddingRight: 12,
    color: BLACK,
    fontSize: 9,
  },
  ownerConsentControl: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 4,
  },
  ownerConsentCheckbox: {
    borderColor: '#000',
  },
  ownerConsentRequired: {
    color: ERROR,
    fontSize: 9,
    fontWeight: '800',
  },
  acAvailableOption: {
    marginTop: 16,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
  },
  checkboxChecked: {
    backgroundColor: BLACK,
  },
  consentText: {
    flex: 1,
    color: BLACK,
    fontSize: 9,
  },
  infoBlock: {
    marginTop: 10,
    marginBottom: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: WHITE,
  },
  infoText: {
    color: BLACK,
    fontSize: 10,
    lineHeight: 16,
  },
  usernameAvailable: {
    color: '#16803C',
  },
  usernameUnavailable: {
    color: ERROR,
  },
  accountLoginNote: {
    marginTop: -6,
    marginBottom: 12,
    color: MUTED,
    fontSize: 9,
    lineHeight: 14,
  },
  passwordStrengthBars: {
    flexDirection: 'row',
    columnGap: 4,
    marginTop: -8,
    marginBottom: 8,
  },
  passwordStrengthBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#E5E5E5',
  },
  passwordStrengthBarActive: {
    backgroundColor: BLACK,
  },
  passwordStrengthCaption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
    marginBottom: 8,
  },
  passwordStrengthLabel: {
    color: MUTED,
    fontSize: 9,
  },
  passwordStrengthValue: {
    color: BLACK,
    fontSize: 9,
    fontWeight: '700',
  },
  fieldLabel: {
    color: BLACK,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  formFieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
    marginBottom: 5,
  },
  formFieldLabel: {
    marginBottom: 0,
  },
  referralHelpButton: {
    width: 17,
    height: 17,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  referralHelpText: {
    color: BLACK,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
  },
  fieldBox: {
    minHeight: 37,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'center',
  },
  fieldBoxError: {
    borderColor: ERROR,
  },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    height: 35,
    paddingHorizontal: 10,
    paddingVertical: 0,
    color: BLACK,
    fontSize: 11,
  },
  fieldInputDisabled: {
    color: MUTED,
    backgroundColor: '#F1F1F1',
  },
  pickerValue: {
    color: BLACK,
  },
  pickerPlaceholder: {
    color: '#888888',
  },
  dropdownChevron: {
    paddingHorizontal: 12,
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldAction: {
    width: 38,
    flexShrink: 0,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: BORDER,
  },
  mobileRow: {
    minHeight: 37,
    borderWidth: 2,
    borderColor: BORDER,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  countryBox: {
    width: 42,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryText: {
    color: BLACK,
    fontSize: 10,
    fontWeight: '700',
  },
  mobileInput: {
    flex: 1,
    height: 35,
    paddingHorizontal: 9,
    paddingVertical: 0,
    color: BLACK,
    fontSize: 11,
  },
  otpButton: {
    width: 66,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpButtonText: {
    color: WHITE,
    fontSize: 8,
    fontWeight: '800',
  },
  errorText: {
    color: ERROR,
    fontSize: 9,
    marginTop: 4,
  },
  twoColumnRow: {
    flexDirection: 'row',
    columnGap: 12,
  },
  column: {
    flex: 1,
  },
  genderRow: {
    flexDirection: 'row',
    columnGap: 12,
    marginBottom: 4,
  },
  genderOption: {
    flex: 1,
    minHeight: 112,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: WHITE,
  },
  genderOptionActive: {
    backgroundColor: BLACK,
  },
  successText: {
    color: '#176B2C',
    fontSize: 9,
    marginBottom: 10,
  },
  continueButton: {
    width: '100%',
    minHeight: 40,
    marginTop: 6,
    marginBottom: 22,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    columnGap: 8,
    paddingHorizontal: 8,
  },
  continueButtonText: {
    color: WHITE,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  pressed: {
    opacity: 0.7,
  },
  emailOtpButton: {
    width: 62,
    height: 35,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpButtonDisabled: {
    backgroundColor: '#888888',
  },
  otpPanel: {
    marginTop: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: WHITE,
  },
  otpPanelTitle: {
    color: BLACK,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 6,
  },
  otpInputContainer: {
    height: 38,
    position: 'relative',
  },
  otpSlots: {
    flex: 1,
    flexDirection: 'row',
    columnGap: 5,
  },
  otpSlot: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#536A39',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: WHITE,
  },
  otpSlotText: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '500',
  },
  otpHiddenInput: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0,
    zIndex: 1,
  },
  otpTimerRow: {
    alignItems: 'flex-end',
    marginTop: 6,
  },
  otpTimerText: {
    color: MUTED,
    fontSize: 9,
  },
  otpResendText: {
    color: '#536A39',
    fontSize: 9,
    fontWeight: '700',
  },
  otpNotice: {
    marginTop: 6,
    color: MUTED,
    fontSize: 9,
  },
  otpVerifyButton: {
    minHeight: 34,
    marginTop: 8,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpVerifyText: {
    color: WHITE,
    fontSize: 9,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageSheet: {
    width: 260,
    maxHeight: '92%',
    overflow: 'hidden',
    backgroundColor: WHITE,
    borderWidth: 2,
    borderColor: BORDER,
    paddingVertical: 10,
  },
  languageTitle: {
    color: BLACK,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  languageRow: {
    minHeight: 42,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  languageRowActive: {
    backgroundColor: '#F2F2F2',
  },
  languageNative: {
    width: 58,
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
  },
  languageName: {
    flex: 1,
    color: '#444444',
    fontSize: 12,
  },
  languageTick: {
    color: BLACK,
    fontSize: 14,
    fontWeight: '800',
  },
  knownLanguagesHint: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    color: MUTED,
    fontSize: 10,
    textAlign: 'center',
  },
  modalChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 6,
  },
  modalChip: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: BLACK,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
  },
  modalChipText: {
    color: BLACK,
    fontSize: 11,
  },
  modalChipRemove: {
    paddingHorizontal: 8,
    fontSize: 16,
    fontWeight: '800',
  },
  clearLanguagesButton: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: BLACK,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  clearLanguagesText: {
    fontSize: 10,
    fontWeight: '800',
  },
  languageSearchInput: {
    height: 36,
    borderWidth: 1,
    borderColor: BORDER,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  noOptionsText: {
    textAlign: 'center',
    color: MUTED,
    fontSize: 12,
    paddingVertical: 20,
  },
  inlineLanguageChips: {
    flex: 1,
    minHeight: 35,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 4,
  },
  inlineLanguageChip: {
    minHeight: 24,
    borderWidth: 1,
    borderColor: BLACK,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 2,
    marginVertical: 2,
  },
  inlineLanguageChipText: {
    fontSize: 10,
    paddingLeft: 6,
  },
  inlineLanguageChipRemove: {
    fontSize: 14,
    fontWeight: '800',
    paddingHorizontal: 6,
  },
  knownLanguagesList: {
    height: 180,
    maxHeight: 180,
  },
  knownLanguagesDoneButton: {
    minHeight: 36,
    marginHorizontal: 12,
    marginTop: 6,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knownLanguagesDoneText: {
    color: WHITE,
    fontSize: 10,
    fontWeight: '800',
  },
  datePickerSheet: {
    width: 320,
    maxWidth: '92%',
    maxHeight: '92%',
    overflow: 'hidden',
    padding: 14,
    backgroundColor: WHITE,
    borderWidth: 2,
    borderColor: BORDER,
  },
  datePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  datePickerClose: {
    paddingHorizontal: 8,
    color: BLACK,
    fontSize: 24,
    lineHeight: 28,
  },
  calendarSelectors: {
    flexDirection: 'row',
    columnGap: 8,
    marginBottom: 12,
  },
  calendarSelector: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarSelectorText: {
    color: BLACK,
    fontSize: 12,
    fontWeight: '700',
  },
  calendarDropdownList: {
    maxHeight: 220,
    borderWidth: 1,
    borderColor: BORDER,
  },
  calendarDropdownItem: {
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  calendarDropdownItemSelected: {
    backgroundColor: '#EFEFEF',
  },
  calendarDropdownText: {
    color: BLACK,
    fontSize: 12,
  },
  calendarDaysScroll: {
    height: 200,
    flexShrink: 1,
  },
  calendarWeekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  calendarWeekday: {
    width: '14.285%',
    color: MUTED,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    width: '14.285%',
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarDaySelected: {
    borderRadius: 17,
    backgroundColor: BLACK,
  },
  calendarDayDisabled: {
    opacity: 0.35,
  },
  calendarDayText: {
    color: BLACK,
    fontSize: 11,
  },
  calendarDayTextSelected: {
    color: WHITE,
    fontWeight: '700',
  },
});

export default SignUpScreen;