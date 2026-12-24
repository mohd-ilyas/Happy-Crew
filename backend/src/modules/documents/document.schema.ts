import { DocumentField } from '@prisma/client';
import { z } from 'zod';

export const DOCUMENT_FIELD_MAP: Record<string, DocumentField> = {
  aadhaarFront: 'aadhaar_front',
  aadhaarBack: 'aadhaar_back',
  panFront: 'pan_front',
  panBack: 'pan_back',
  drivingLicenseFront: 'driving_license_front',
  drivingLicenseBack: 'driving_license_back',
  fitnessCertificate: 'fitness_certificate',
  policeNoc: 'police_noc',
  vehicleRc: 'vehicle_rc',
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

export const ALLOWED_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
} as const;

export const uploadUrlSchema = z.object({
  field: z.enum(Object.keys(DOCUMENT_FIELD_MAP) as [string, ...string[]]),
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.enum(Object.keys(ALLOWED_MIME_TYPES) as [keyof typeof ALLOWED_MIME_TYPES, ...(keyof typeof ALLOWED_MIME_TYPES)[]]),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024).optional(),
});

export const documentFieldParamSchema = z.object({
  field: z.string().trim().min(1),
});
