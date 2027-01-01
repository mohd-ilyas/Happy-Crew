import {
  OwnershipType,
  ServiceOption,
  ServiceTier,
  VehicleCategory,
} from '@prisma/client';
import { z } from 'zod';

const optionalTrimmed = z.string().trim().max(160).optional().or(z.literal(''));
const optionalDateStr = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Date must be in DD/MM/YYYY format')
  .optional()
  .or(z.literal(''));

export function parseDdMmYyyy(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export const SERVICE_OPTION_MAP: Record<'2W' | '3W' | '4W', ServiceOption> = {
  '2W': 'two_wheeler',
  '3W': 'three_wheeler',
  '4W': 'four_wheeler',
};

export const SERVICE_TIER_MAP: Record<'commercialVehicle' | 'privateVehicle', ServiceTier> = {
  commercialVehicle: 'commercial_vehicle',
  privateVehicle: 'private_vehicle',
};

export const VEHICLE_CATEGORY_MAP: Record<
  'twoWheeler' | 'threeWheeler' | 'fourWheeler' | 'passengerGoodsAuto',
  VehicleCategory
> = {
  twoWheeler: 'two_wheeler',
  threeWheeler: 'three_wheeler',
  fourWheeler: 'four_wheeler',
  passengerGoodsAuto: 'passenger_goods_auto',
};

export const OWNERSHIP_TYPE_MAP: Record<'own' | 'friendsFamily' | 'rent', OwnershipType> = {
  own: 'own',
  friendsFamily: 'friends_family',
  rent: 'rent',
};

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(3).max(100).optional(),
  mobile: z.string().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  dob: optionalDateStr,
  gender: z.enum(['male', 'female']).optional(),
  languages: z.array(z.string().trim().min(1)).min(1).optional(),
  isOnline: z.boolean().optional(),
});

const indianMobile = z
  .string()
  .trim()
  .regex(/^(?:\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

const normalizedEmail = z.string().trim().email('Enter a valid email address');

export const contactMobileSendSchema = z.object({
  mobile: indianMobile,
});

export const contactMobileVerifySchema = z.object({
  mobile: indianMobile,
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const contactMobileConfirmSchema = z.object({
  mobile: indianMobile,
  changeToken: z.string().trim().min(1, 'Verification token is required'),
});

export const contactEmailSendSchema = z.object({
  email: normalizedEmail,
});

export const contactEmailVerifySchema = z.object({
  email: normalizedEmail,
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const contactEmailConfirmSchema = z.object({
  email: normalizedEmail,
  changeToken: z.string().trim().min(1, 'Verification token is required'),
});

export const kycSchema = z.object({
  aadhaarNumber: z
    .string()
    .transform((v) => v.replace(/\s+/g, ''))
    .pipe(z.string().regex(/^(\d{12}|\*+\d{4})$/, 'Aadhaar must be 12 digits')),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{5}\d{4}[A-Z]|\*+[A-Z0-9]{4})$/, 'Invalid PAN format'),
  drivingLicenseNumber: z.string().trim().min(6).max(32),
});

export const bankSchema = z.object({
  upiId: optionalTrimmed,
  bankAccountHolderName: z.string().trim().min(2).max(100),
  accountNumber: z
    .string()
    .trim()
    .regex(/^(\d{4,24}|\*+\d{4})$/, 'Account number must be 4 to 24 digits'),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,20}$/, 'IFSC code must be 4 to 20 alphanumeric characters'),
  bankName: z.string().trim().min(2).max(100),
  branchName: optionalTrimmed,
  lockAfterSubmit: z.boolean().optional(),
});

export const serviceSchema = z.object({
  serviceOption: z.enum(['2W', '3W', '4W']),
  serviceTier: z.enum(['commercialVehicle', 'privateVehicle']).nullable().optional(),
});

export const vehicleSchema = z.object({
  vehicleId: z.string().uuid().optional(),
  category: z.enum(['twoWheeler', 'threeWheeler', 'fourWheeler', 'passengerGoodsAuto']),
  ownershipType: z.enum(['own', 'friendsFamily', 'rent']),
  ownerConsent: z.boolean().default(false),
  rcNumber: optionalTrimmed,
  chassisNumber: optionalTrimmed,
  makerClass: optionalTrimmed,
  brandName: optionalTrimmed,
  bikeModel: optionalTrimmed,
  autoType: optionalTrimmed,
  carCategory: optionalTrimmed,
  commercialServiceType: optionalTrimmed,
  vehicleColor: optionalTrimmed,
  fuelType: optionalTrimmed,
  acAvailable: optionalTrimmed,
  passengerCapacity: optionalTrimmed,
  registrationState: optionalTrimmed,
  dateOfManufacture: optionalDateStr,
  registrationDate: optionalDateStr,
  insuranceProvider: optionalTrimmed,
  insurancePolicyNumber: optionalTrimmed,
  insuranceExpiryDate: optionalDateStr,
  hasInsurance: z.union([z.boolean(), z.enum(['yes', 'no'])]).optional(),
  insuranceAcknowledgement: z.union([z.boolean(), z.enum(['yes', 'no'])]).optional(),
  puccNumber: optionalTrimmed,
  puccExpiryDate: optionalDateStr,
  permitName: optionalTrimmed,
  permitNumber: optionalTrimmed,
  permitIssuer: optionalTrimmed,
  permitCategory: optionalTrimmed,
  permitExpiryDate: optionalDateStr,
  ownerName: optionalTrimmed,
  ownerAadhaar: optionalTrimmed,
  ownerMobile: optionalTrimmed,
  ownerRelationship: optionalTrimmed,
  ownerRelationshipOther: optionalTrimmed,
  rentalAgencyName: optionalTrimmed,
  rentalManagerName: optionalTrimmed,
  rentalAgencyNumber: optionalTrimmed,
  rentalAgencyAddress: optionalTrimmed,
  agreementExpiryDate: optionalDateStr,
});

export const onboardingDraftSchema = z.object({
  step: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  draft: z.record(z.unknown()),
});

export type VehicleInput = z.infer<typeof vehicleSchema>;

export const onboardingSchema = z.object({
  kyc: kycSchema,
  bank: bankSchema,
  serviceOption: serviceSchema.shape.serviceOption,
  serviceTier: serviceSchema.shape.serviceTier,
  vehicle: vehicleSchema,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});

export const registerPushTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^(?:ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/, 'Invalid Expo push token'),
  platform: z.enum(['android', 'ios']),
  deviceName: z.string().trim().max(120).nullable().optional(),
});

export const unregisterPushTokenSchema = z.object({
  token: z.string().trim().max(255).optional(),
});
