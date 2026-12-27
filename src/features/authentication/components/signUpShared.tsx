import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { TranslationKey } from '../../../localization';
import { useTheme } from '../../../context/ThemeContext';
import { useThemedStyles } from '../../../theme/useThemedStyles';

export type Gender = 'male' | 'female' | null;
export type OtpTarget = 'mobile' | 'email';
export type RegistrationDocumentField =
  | 'aadhaarFront'
  | 'aadhaarBack'
  | 'panFront'
  | 'panBack'
  | 'drivingLicenseFront'
  | 'drivingLicenseBack'
  | 'fitnessCertificate'
  | 'policeNoc'
  | 'vehicleRcFront'
  | 'vehicleRcBack'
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
  | 'rentalAgreement'
  | 'vehicleFitnessCertificate'
  | 'vehicleInsidePhoto';

export type ServiceOption = '2W' | '3W' | '4W';
export type ServiceTier = 'commercialVehicle' | 'privateVehicle';
export type VehicleCategory = 'twoWheeler' | 'threeWheeler' | 'fourWheeler' | 'passengerGoodsAuto';
export type OwnershipType = 'own' | 'friendsFamily' | 'rent';
export type CalendarDropdown = 'month' | 'year' | null;
export type VehicleDateField =
  | 'dateOfManufacture'
  | 'registrationDate'
  | 'agreementExpiryDate'
  | 'puccExpiryDate'
  | 'insuranceExpiryDate'
  | 'permitExpiryDate';
export type CalendarTarget =
  | { type: 'dob' }
  | { type: 'vehicle'; field: VehicleDateField; labelKey: TranslationKey }
  | null;
export type RegistrationDocumentAsset =
  | DocumentPicker.DocumentPickerAsset
  | ImagePicker.ImagePickerAsset;

export type VehicleField =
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
  | 'hasInsurance'
  | 'insuranceAcknowledgement'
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
  | 'acAvailable'
  | 'autoType'
  | 'carCategory'
  | 'commercialServiceType'
  | 'acAvailable';

export type VehiclePickerField = 'bikeModel' | 'autoType' | 'carCategory' | 'fuelType' | 'ownerRelationship';

export const VEHICLE_PICKER_OPTIONS: Record<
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

export interface IdentityValues {
  aadhaarNumber: string;
  panNumber: string;
  drivingLicenseNumber: string;
}

export interface BankValues {
  upiId: string;
  bankAccountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName: string;
}

export interface FormValues {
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

export type ErrorField = keyof FormValues | 'gender';
export type FormErrors = Partial<Record<ErrorField, TranslationKey>>;

export interface FormFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  error?: string;
  action?: React.ReactNode;
  labelAction?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export const INITIAL_FORM: FormValues = {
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

export const BLACK = '#000000';
export const WHITE = '#FFFFFF';
export const PAGE_BACKGROUND = '#FFFFFF';
export const BORDER = '#111111';
export const MUTED = '#777777';
export const ERROR = '#C62828';

export const KNOWN_LANGUAGE_OPTIONS = [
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

export const KNOWN_LANGUAGE_LABEL_KEYS: Record<string, TranslationKey> = {
  English: 'knownLangEnglish',
  Hindi: 'knownLangHindi',
  Telugu: 'knownLangTelugu',
  Tamil: 'knownLangTamil',
  Kannada: 'knownLangKannada',
  Malayalam: 'knownLangMalayalam',
  Marathi: 'knownLangMarathi',
  Bengali: 'knownLangBengali',
  Gujarati: 'knownLangGujarati',
  Punjabi: 'knownLangPunjabi',
  Urdu: 'knownLangUrdu',
};

export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
] as const;

export function formatAadhaarInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatPanInput(value: string): string {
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

export function getDocumentName(asset: RegistrationDocumentAsset): string {
  if ('name' in asset) return asset.name;
  return asset.fileName ?? asset.uri.split('/').pop() ?? '';
}

export function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export function calculateAge(dateText: string): string {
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

export function calculatePasswordStrength(password: string): number {
  if (!password) return 0;

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.max(1, score);
}

export const FormField: React.FC<FormFieldProps> = ({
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
  const styles = useThemedStyles(signUpStyles);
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

export const CameraIcon: React.FC<{ color: string }> = ({ color }) => (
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

export const signUpStyles = StyleSheet.create({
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
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  header: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#000000',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerSpacer: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 10,
  },
  headerLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 10,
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
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageText: {
    color: '#111111',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  themeFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioFrame: {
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
    overflow: 'hidden',
  },
  fieldBoxError: {
    borderColor: ERROR,
  },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: BLACK,
    fontSize: 13,
    lineHeight: 18,
    textAlignVertical: 'center',
    includeFontPadding: false,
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
    minWidth: 42,
    flexShrink: 0,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: BORDER,
  },
  mobileRow: {
    minHeight: 44,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: WHITE,
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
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
    minWidth: 0,
    height: 35,
    paddingHorizontal: 9,
    paddingVertical: 0,
    color: BLACK,
    fontSize: 11,
  },
  otpButton: {
    minWidth: 76,
    paddingHorizontal: 10,
    flexShrink: 0,
    backgroundColor: BLACK,
    borderLeftWidth: 1,
    borderLeftColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpButtonText: {
    color: WHITE,
    fontSize: 9,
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
    paddingHorizontal: 10,
    paddingVertical: 10,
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
    minWidth: 76,
    paddingHorizontal: 10,
    minHeight: 42,
    backgroundColor: BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpButtonDisabled: {
    backgroundColor: '#8A8A8A',
  },
  otpButtonVerified: {
    backgroundColor: '#16803C',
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
    marginBottom: 8,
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