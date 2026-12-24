import type { AudioSource } from 'expo-audio';

export type TeluguRegistrationAudioKey =
  | 'login.landing'
  | 'step1.landing'
  | 'step1.fullName'
  | 'step1.mobileNumber'
  | 'step1.getOtp'
  | 'step1.gmail'
  | 'step1.username'
  | 'step1.password'
  | 'step1.dateOfBirth'
  | 'step1.gender'
  | 'step1.languages'
  | 'step1.referralCode'
  | 'step1.completed'
  | 'step1.saveAndContinue'
  | 'step2.aadhaar'
  | 'step2.pan'
  | 'step2.dl'
  | 'step2.policeNoc'
  | 'step2.fitnessCertificate'
  | 'step2.completed'
  | 'step3.landing'
  | 'step3.upiId'
  | 'step3.bankName'
  | 'step3.accountNumber'
  | 'step3.accountHolderName'
  | 'step3.ifscCode'
  | 'step3.branchName'
  | 'step6.onboarding'
  | 'vehicleSelection.serviceSelection'
  | 'vehicle.type2W'
  | 'vehicle.type3W'
  | 'vehicle.type4W'
  | 'vehicle.rcNumber'
  | 'vehicle.chassisNumber'
  | 'vehicle.makerClass'
  | 'vehicle.brandName'
  | 'vehicle.manufactureDate'
  | 'vehicle.registrationDate'
  | 'vehicle.fuelType'
  | 'vehicle.state'
  | 'vehicle.passengerCount'
  | 'vehicle.colorAndAc'
  | 'vehicle.ownership'
  | 'vehicle.numberPlatePhoto'
  | 'vehicle.frontPhoto'
  | 'vehicle.backPhoto'
  | 'vehicle.leftPhoto'
  | 'vehicle.rightPhoto'
  | 'vehicle.insidePhoto'
  | 'vehicle.insurance'
  | 'vehicle.insuranceConsent'
  | 'owner.name'
  | 'owner.aadhaar'
  | 'owner.mobile'
  | 'owner.relationship'
  | 'owner.consent'
  | 'owner.rentalAgencyName'
  | 'owner.rentalManagerName'
  | 'owner.rentalAgencyNumber'
  | 'owner.rentalAgreement'
  | 'owner.agreementExpiryDate';

export const TELUGU_REGISTRATION_AUDIO: Record<TeluguRegistrationAudioKey, AudioSource> = {
  'login.landing': require('../../assets/audio/te/login/On_landing_login_screen.mpeg'),
  'step1.landing': require('../../assets/audio/te/step1/on landing.mp3'),
  'step1.fullName': require('../../assets/audio/te/step1/Full Name.mp3'),
  'step1.mobileNumber': require('../../assets/audio/te/step1/mobile number.mp3'),
  'step1.getOtp': require('../../assets/audio/te/step1/on click get otp.mp3'),
  'step1.gmail': require('../../assets/audio/te/step1/on click gmail.mp3'),
  'step1.username': require('../../assets/audio/te/step1/on click Username.mp3'),
  'step1.password': require('../../assets/audio/te/step1/on click password.mp3'),
  'step1.dateOfBirth': require('../../assets/audio/te/step1/on click Date of Birth.mp3'),
  'step1.gender': require('../../assets/audio/te/step1/on click Gender.mp3'),
  'step1.languages': require('../../assets/audio/te/step1/on click Languages.mp3'),
  'step1.referralCode': require('../../assets/audio/te/step1/on click Referral Code.mp3'),
  'step1.completed': require('../../assets/audio/te/step1/if all fields are entered.mp3'),
  'step1.saveAndContinue': require('../../assets/audio/te/step1/on click save and continue.mp3'),
  'step2.aadhaar': require('../../assets/audio/te/step2/on click aadhar.mp3'),
  'step2.pan': require('../../assets/audio/te/step2/on click pan.mp3'),
  'step2.dl': require('../../assets/audio/te/step2/on click DL.mp3'),
  'step2.policeNoc': require('../../assets/audio/te/step2/ON CLICK Police NOC No Objection Certificate.mp3'),
  'step2.fitnessCertificate': require('../../assets/audio/te/step2/on click Fitness Certificate.mp3'),
  'step2.completed': require('../../assets/audio/te/step2/if all fields entered.mp3'),
  'step3.landing': require('../../assets/audio/te/step3/on landing step 3.mp3'),
  'step3.upiId': require('../../assets/audio/te/step3/on click UPI ID.mp3'),
  'step3.bankName': require('../../assets/audio/te/step3/on click Bank Name.mp3'),
  'step3.accountNumber': require('../../assets/audio/te/step3/on click Account Number.mp3'),
  'step3.accountHolderName': require('../../assets/audio/te/step3/on click Account Holder Name.mp3'),
  'step3.ifscCode': require('../../assets/audio/te/step3/on click IFSC CODE.mp3'),
  'step3.branchName': require('../../assets/audio/te/step3/on click BRANCH NAME.mp3'),
  'step6.onboarding': require('../../assets/audio/te/step6/Step6.mpeg'),
  'vehicleSelection.serviceSelection': require('../../assets/audio/te/vehicle-selection/Vahanam Selection.mp3'),
  'vehicle.type2W': require('../../assets/audio/te/vehicle-selection/Vahanam Type 2W.mp3'),
  'vehicle.type3W': require('../../assets/audio/te/vehicle-selection/Vahanam Type 3W.mp3'),
  'vehicle.type4W': require('../../assets/audio/te/vehicle-selection/Vahanam Type 4W.mp3'),
  'vehicle.rcNumber': require('../../assets/audio/te/vehicle-selection/RC Number.mp3'),
  'vehicle.chassisNumber': require('../../assets/audio/te/vehicle-selection/Chassis Number.mp3'),
  'vehicle.makerClass': require('../../assets/audio/te/vehicle-selection/RC Maker Class.mp3'),
  'vehicle.brandName': require('../../assets/audio/te/vehicle-selection/Brand Name.mp3'),
  'vehicle.manufactureDate': require('../../assets/audio/te/vehicle-selection/Manufacturing Date.mp3'),
  'vehicle.registrationDate': require('../../assets/audio/te/vehicle-selection/Registration Date.mp3'),
  'vehicle.fuelType': require('../../assets/audio/te/vehicle-selection/Fuel Type.mp3'),
  'vehicle.state': require('../../assets/audio/te/vehicle-selection/State.mp3'),
  'vehicle.passengerCount': require('../../assets/audio/te/vehicle-selection/Passenger Count.mp3'),
  'vehicle.colorAndAc': require('../../assets/audio/te/vehicle-selection/Vehicle Color.mp3'),
  'vehicle.ownership': require('../../assets/audio/te/vehicle-selection/Ownership.mp3'),
  'vehicle.numberPlatePhoto': require('../../assets/audio/te/vehicle-selection/1.mp3'),
  'vehicle.frontPhoto': require('../../assets/audio/te/vehicle-selection/2.mp3'),
  'vehicle.backPhoto': require('../../assets/audio/te/vehicle-selection/3.mp3'),
  'vehicle.leftPhoto': require('../../assets/audio/te/vehicle-selection/4.mp3'),
  'vehicle.rightPhoto': require('../../assets/audio/te/vehicle-selection/5.mp3'),
  'vehicle.insidePhoto': require('../../assets/audio/te/vehicle-selection/6.mp3'),
  'vehicle.insurance': require('../../assets/audio/te/vehicle-selection/Insurance.mp3'),
  'vehicle.insuranceConsent': require('../../assets/audio/te/vehicle-selection/Consent.mp3'),
  'owner.name': require('../../assets/audio/te/owner-details/1.mp3'),
  'owner.aadhaar': require('../../assets/audio/te/owner-details/2.mp3'),
  'owner.mobile': require('../../assets/audio/te/owner-details/3.mp3'),
  'owner.relationship': require('../../assets/audio/te/owner-details/4.mp3'),
  'owner.consent': require('../../assets/audio/te/owner-details/5.mp3'),
  'owner.rentalAgencyName': require('../../assets/audio/te/owner-details/6.mp3'),
  'owner.rentalManagerName': require('../../assets/audio/te/owner-details/7.mp3'),
  'owner.rentalAgencyNumber': require('../../assets/audio/te/owner-details/8.mp3'),
  'owner.rentalAgreement': require('../../assets/audio/te/owner-details/10.mp3'),
  'owner.agreementExpiryDate': require('../../assets/audio/te/owner-details/11.mp3'),
};
