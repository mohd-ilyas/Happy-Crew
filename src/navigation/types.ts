export type AuthStackParamList = {
  Login: undefined;
  OtpVerify: { mobile: string; resendAfterSeconds?: number };
  SignUp: undefined;
  KycDetails: undefined;
  BankDetails: undefined;
  ServiceSelection: { fromManage?: boolean } | undefined;
  VehicleDetails:
    | {
        fromManage?: boolean;
        readOnly?: boolean;
        vehicleId?: string;
        rejectionReason?: string | null;
      }
    | undefined;
  OnboardingSubmit: undefined;
  ForgotPassword: undefined;
  ForgotPasswordOtp: {
    channel: 'mobile' | 'email';
    contact: string;
    resendAfterSeconds?: number;
  };
  ResetPassword: {
    channel: 'mobile' | 'email';
    contact: string;
    resetToken: string;
  };
  Terms: { fromSignUp?: boolean } | undefined;
  Help: undefined;
  ReferralDetails: undefined;
  Home: undefined;
  Profile: undefined;
  Account: undefined;
  Settings: undefined;
  KycHub: undefined;
  PersonalKycView: undefined;
  ManageVehicles: undefined;
  BankKycView: undefined;
  About: undefined;
  FeaturePlaceholder: { title: string };
};