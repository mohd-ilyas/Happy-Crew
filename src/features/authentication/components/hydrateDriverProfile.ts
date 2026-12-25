import { AuthStackParamList } from '../../../navigation/types';
import { apiRequest } from '../../../services/api';
import {
  BankValues,
  FormValues,
  Gender,
  IdentityValues,
  OwnershipType,
  RegistrationDocumentAsset,
  ServiceOption,
  ServiceTier,
  VehicleCategory,
  VehicleField,
} from './signUpShared';

export type OnboardingStepNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface OnboardingProgressSummary {
  currentStep: OnboardingStepNumber;
  completedSteps: {
    step1: boolean;
    step2: boolean;
    step3: boolean;
    step4: boolean;
    step5: boolean;
    step6: boolean;
  };
  isOnboardingComplete: boolean;
  onboardingStatus: 'draft' | 'pending_verification' | 'approved' | 'rejected';
  drafts: {
    step2: Record<string, unknown> | null;
    step3: Record<string, unknown> | null;
    step4: Record<string, unknown> | null;
    step5: Record<string, unknown> | null;
    step6: Record<string, unknown> | null;
  };
  updatedAt: string;
}

export type ResumeRouteName = Extract<
  keyof AuthStackParamList,
  'Home' | 'SignUp' | 'KycDetails' | 'BankDetails' | 'ServiceSelection' | 'VehicleDetails' | 'OnboardingSubmit'
>;

interface DriverVehicleRecord {
  category: 'two_wheeler' | 'three_wheeler' | 'four_wheeler' | 'passenger_goods_auto';
  ownershipType: 'own' | 'friends_family' | 'rent';
  ownerConsent: boolean;
  rcNumber?: string | null;
  chassisNumber?: string | null;
  makerClass?: string | null;
  brandName?: string | null;
  bikeModel?: string | null;
  autoType?: string | null;
  carCategory?: string | null;
  commercialServiceType?: string | null;
  vehicleColor?: string | null;
  fuelType?: string | null;
  acAvailable?: string | null;
  passengerCapacity?: string | null;
  registrationState?: string | null;
  dateOfManufacture?: string | null;
  registrationDate?: string | null;
  insuranceProvider?: string | null;
  insurancePolicyNumber?: string | null;
  insuranceExpiryDate?: string | null;
  puccNumber?: string | null;
  puccExpiryDate?: string | null;
  permitName?: string | null;
  permitNumber?: string | null;
  permitIssuer?: string | null;
  permitCategory?: string | null;
  permitExpiryDate?: string | null;
  ownerName?: string | null;
  ownerAadhaar?: string | null;
  ownerMobile?: string | null;
  ownerRelationship?: string | null;
  ownerRelationshipOther?: string | null;
  rentalAgencyName?: string | null;
  rentalManagerName?: string | null;
  rentalAgencyNumber?: string | null;
  rentalAgencyAddress?: string | null;
  agreementExpiryDate?: string | null;
  hasInsurance?: boolean | null;
  insuranceAcknowledgement?: boolean;
}

interface DriverMeResponse {
  driver: {
    fullName: string;
    crewId: string | null;
    mobile: string;
    email: string | null;
    username: string;
    dob: string | null;
    gender: 'male' | 'female' | null;
    languages: string[];
    referralCode: string | null;
    serviceOption: 'two_wheeler' | 'three_wheeler' | 'four_wheeler' | null;
    serviceTier: 'commercial_vehicle' | 'private_vehicle' | null;
    onboardingStatus: 'draft' | 'pending_verification' | 'approved' | 'rejected';
    onboardingProgress?: OnboardingProgressSummary;
    documents?: {
      id: string;
      field: string;
      fileName: string;
      mimeType?: string;
    }[];
    kyc: {
      aadhaarNumber: string;
      panNumber: string;
      drivingLicenseNumber: string;
    } | null;
    bank: {
      upiId: string | null;
      accountHolderName: string;
      accountNumber: string;
      ifscCode: string;
      bankName: string;
      branchName: string | null;
    } | null;
    vehicle?: DriverVehicleRecord | null;
  };
}

export interface HydrateSetters {
  setForm: React.Dispatch<React.SetStateAction<FormValues>>;
  setCrewId: React.Dispatch<React.SetStateAction<string>>;
  setGender: React.Dispatch<React.SetStateAction<Gender>>;
  setIdentity: React.Dispatch<React.SetStateAction<IdentityValues>>;
  setBank: React.Dispatch<React.SetStateAction<BankValues>>;
  setServiceOption: React.Dispatch<React.SetStateAction<ServiceOption | null>>;
  setServiceTier: React.Dispatch<React.SetStateAction<ServiceTier | null>>;
  setVehicleCategory: React.Dispatch<React.SetStateAction<VehicleCategory | null>>;
  setOwnershipType: React.Dispatch<React.SetStateAction<OwnershipType | null>>;
  setOwnerConsent: React.Dispatch<React.SetStateAction<boolean>>;
  setVehicleValues: React.Dispatch<React.SetStateAction<Partial<Record<VehicleField, string>>>>;
  setDocuments?: React.Dispatch<
    React.SetStateAction<Partial<Record<string, RegistrationDocumentAsset>>>
  >;
  setUploadedDocuments?: React.Dispatch<React.SetStateAction<Partial<Record<string, string>>>>;
}

const SERVICE_OPTION_FROM_API: Record<'two_wheeler' | 'three_wheeler' | 'four_wheeler', ServiceOption> = {
  two_wheeler: '2W',
  three_wheeler: '3W',
  four_wheeler: '4W',
};

const SERVICE_TIER_FROM_API: Record<'commercial_vehicle' | 'private_vehicle', ServiceTier> = {
  commercial_vehicle: 'commercialVehicle',
  private_vehicle: 'privateVehicle',
};

const VEHICLE_CATEGORY_FROM_API: Record<DriverVehicleRecord['category'], VehicleCategory> = {
  two_wheeler: 'twoWheeler',
  three_wheeler: 'threeWheeler',
  four_wheeler: 'fourWheeler',
  passenger_goods_auto: 'passengerGoodsAuto',
};

const OWNERSHIP_FROM_API: Record<DriverVehicleRecord['ownershipType'], OwnershipType> = {
  own: 'own',
  friends_family: 'friendsFamily',
  rent: 'rent',
};

function formatApiDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function getResumeRoute(progress?: OnboardingProgressSummary): ResumeRouteName {
  if (!progress) {
    return 'Home';
  }
  if (progress.onboardingStatus === 'approved') {
    return 'Home';
  }
  if (!progress.completedSteps.step1) return 'SignUp';
  if (!progress.completedSteps.step2) return 'KycDetails';
  if (!progress.completedSteps.step3) return 'BankDetails';
  if (!progress.completedSteps.step4) return 'ServiceSelection';
  if (!progress.completedSteps.step5) return 'VehicleDetails';
  if (!progress.completedSteps.step6) return 'OnboardingSubmit';
  if (progress.isOnboardingComplete) {
    return 'Home';
  }
  switch (progress.currentStep) {
    case 1:
      return 'SignUp';
    case 2:
      return 'KycDetails';
    case 3:
      return 'BankDetails';
    case 4:
      return 'ServiceSelection';
    case 5:
      return 'VehicleDetails';
    case 6:
      return 'OnboardingSubmit';
    default:
      return 'Home';
  }
}

export async function hydrateDriverFromSession(
  accessToken: string,
  setters: HydrateSetters,
): Promise<ResumeRouteName> {
  const { driver } = await apiRequest<DriverMeResponse>('/api/drivers/me', {
    token: accessToken,
  });

  const formattedDob = formatApiDate(driver.dob);
  setters.setForm((prev) => ({
    ...prev,
    fullName: driver.fullName ?? '',
    mobile: driver.mobile ?? '',
    gmail: driver.email ?? '',
    username: driver.username ?? '',
    dob: formattedDob,
    languages: (driver.languages ?? []).join(', '),
    referralCode: driver.referralCode ?? '',
  }));
  setters.setGender(driver.gender ?? null);
  setters.setCrewId(driver.crewId ?? '');
  setters.setDocuments?.({});

  const uploadedDocsMap: Partial<Record<string, string>> = {};
  for (const doc of driver.documents ?? []) {
    if (doc.field && doc.fileName) {
      uploadedDocsMap[doc.field] = doc.fileName;
    }
  }
  setters.setUploadedDocuments?.(uploadedDocsMap);

  const drafts = driver.onboardingProgress?.drafts;

  // Step 2: KYC (completed record or unfinished draft)
  if (driver.kyc) {
    setters.setIdentity({
      aadhaarNumber: driver.kyc.aadhaarNumber,
      panNumber: driver.kyc.panNumber,
      drivingLicenseNumber: driver.kyc.drivingLicenseNumber,
    });
  } else if (drafts?.step2) {
    setters.setIdentity({
      aadhaarNumber: asString(drafts.step2.aadhaarNumber),
      panNumber: asString(drafts.step2.panNumber),
      drivingLicenseNumber: asString(drafts.step2.drivingLicenseNumber),
    });
  } else {
    setters.setIdentity({ aadhaarNumber: '', panNumber: '', drivingLicenseNumber: '' });
  }

  // Step 3: Bank (completed record or unfinished draft)
  if (driver.bank) {
    setters.setBank({
      upiId: driver.bank.upiId ?? '',
      bankAccountHolderName: driver.bank.accountHolderName,
      accountNumber: driver.bank.accountNumber,
      ifscCode: driver.bank.ifscCode,
      bankName: driver.bank.bankName,
      branchName: driver.bank.branchName ?? '',
    });
  } else if (drafts?.step3) {
    setters.setBank({
      upiId: asString(drafts.step3.upiId),
      bankAccountHolderName: asString(drafts.step3.bankAccountHolderName),
      accountNumber: asString(drafts.step3.accountNumber),
      ifscCode: asString(drafts.step3.ifscCode),
      bankName: asString(drafts.step3.bankName),
      branchName: asString(drafts.step3.branchName),
    });
  } else {
    setters.setBank({
      upiId: '',
      bankAccountHolderName: '',
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      branchName: '',
    });
  }

  // Step 4: Service selection (completed record or unfinished draft)
  if (driver.serviceOption) {
    setters.setServiceOption(SERVICE_OPTION_FROM_API[driver.serviceOption]);
    setters.setServiceTier(driver.serviceTier ? SERVICE_TIER_FROM_API[driver.serviceTier] : null);
  } else if (drafts?.step4) {
    const opt = drafts.step4.serviceOption;
    const tier = drafts.step4.serviceTier;
    setters.setServiceOption(opt === '2W' || opt === '3W' || opt === '4W' ? opt : null);
    setters.setServiceTier(
      tier === 'commercialVehicle' || tier === 'privateVehicle' ? tier : null,
    );
  } else {
    setters.setServiceOption(null);
    setters.setServiceTier(null);
  }

  // Step 5: Vehicle (completed record or unfinished draft)
  if (driver.vehicle) {
    const v = driver.vehicle;
    setters.setVehicleCategory(VEHICLE_CATEGORY_FROM_API[v.category]);
    setters.setOwnershipType(OWNERSHIP_FROM_API[v.ownershipType]);
    setters.setOwnerConsent(Boolean(v.ownerConsent));
    setters.setVehicleValues({
      rcNumber: v.rcNumber ?? '',
      chassisNumber: v.chassisNumber ?? '',
      makerClass: v.makerClass ?? '',
      brandName: v.brandName ?? '',
      bikeModel: v.bikeModel ?? '',
      autoType: v.autoType ?? '',
      carCategory: v.carCategory ?? '',
      commercialServiceType: v.commercialServiceType ?? '',
      vehicleColor: v.vehicleColor ?? '',
      fuelType: v.fuelType ?? '',
      acAvailable: v.acAvailable ?? '',
      passengerCapacity: v.passengerCapacity ?? '',
      registrationState: v.registrationState ?? '',
      dateOfManufacture: formatApiDate(v.dateOfManufacture),
      registrationDate: formatApiDate(v.registrationDate),
      insuranceProvider: v.insuranceProvider ?? '',
      insurancePolicyNumber: v.insurancePolicyNumber ?? '',
      insuranceExpiryDate: formatApiDate(v.insuranceExpiryDate),
      puccNumber: v.puccNumber ?? '',
      puccExpiryDate: formatApiDate(v.puccExpiryDate),
      permitName: v.permitName ?? '',
      permitNumber: v.permitNumber ?? '',
      permitIssuer: v.permitIssuer ?? '',
      permitCategory: v.permitCategory ?? '',
      permitExpiryDate: formatApiDate(v.permitExpiryDate),
      ownerName: v.ownerName ?? '',
      ownerAadhaar: v.ownerAadhaar ?? '',
      ownerMobile: v.ownerMobile ?? '',
      ownerRelationship: v.ownerRelationship ?? '',
      ownerRelationshipOther: v.ownerRelationshipOther ?? '',
      rentalAgencyName: v.rentalAgencyName ?? '',
      rentalManagerName: v.rentalManagerName ?? '',
      rentalAgencyNumber: v.rentalAgencyNumber ?? '',
      rentalAgencyAddress: v.rentalAgencyAddress ?? '',
      agreementExpiryDate: formatApiDate(v.agreementExpiryDate),
      hasInsurance: typeof v.hasInsurance === 'boolean' ? (v.hasInsurance ? 'yes' : 'no') : '',
      insuranceAcknowledgement: v.insuranceAcknowledgement ? 'yes' : '',
    });
  } else if (drafts?.step5) {
    const cat = drafts.step5.vehicleCategory;
    const own = drafts.step5.ownershipType;
    setters.setVehicleCategory(
      cat === 'twoWheeler' || cat === 'threeWheeler' || cat === 'fourWheeler' || cat === 'passengerGoodsAuto'
        ? cat
        : null,
    );
    setters.setOwnershipType(
      own === 'own' || own === 'friendsFamily' || own === 'rent' ? own : null,
    );
    setters.setOwnerConsent(Boolean(drafts.step5.ownerConsent));
    const vals = drafts.step5.vehicleValues;
    if (vals && typeof vals === 'object' && !Array.isArray(vals)) {
      setters.setVehicleValues(vals as Partial<Record<VehicleField, string>>);
    } else {
      setters.setVehicleValues({});
    }
  } else {
    setters.setVehicleCategory(null);
    setters.setOwnershipType(null);
    setters.setOwnerConsent(false);
    setters.setVehicleValues({});
  }

  return getResumeRoute(driver.onboardingProgress);
}
