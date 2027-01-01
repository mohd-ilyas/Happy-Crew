import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { DOCUMENT_FIELD_MAP } from '../../documents/document.schema.js';
import {
  buildOnboardingProgressSummary,
  createOnboardingProgressService,
  type ProgressSourceProfile,
} from '../onboardingProgress.service.js';

interface StoredProgress {
  id: string;
  driverId: string;
  currentStep: number;
  step1Completed: boolean;
  step2Completed: boolean;
  step3Completed: boolean;
  step4Completed: boolean;
  step5Completed: boolean;
  step6Completed: boolean;
  step2Draft: unknown;
  step3Draft: unknown;
  step4Draft: unknown;
  step5Draft: unknown;
  step6Draft: unknown;
  createdAt: Date;
  updatedAt: Date;
}

function createInMemoryOnboardingPrisma(initialDrivers: { id: string }[]) {
  const drivers = new Map<string, ProgressSourceProfile>();
  const progressStore = new Map<string, StoredProgress>();

  for (const d of initialDrivers) {
    drivers.set(d.id, {
      id: d.id,
      onboardingStatus: 'draft',
      serviceOption: null,
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      kyc: null,
      bank: null,
      vehicles: [],
      onboardingProgress: null,
    });
  }

  return {
    drivers,
    progressStore,
    driverProfile: {
      async findUnique(args: { where: { id: string } }) {
        const d = drivers.get(args.where.id);
        if (!d) return null;
        return {
          ...d,
          onboardingProgress: progressStore.get(d.id) ?? null,
        };
      },
    },
    driverOnboardingProgress: {
      async findUnique(args: { where: { driverId: string } }) {
        return progressStore.get(args.where.driverId) ?? null;
      },
      async upsert(args: {
        where: { driverId: string };
        create: Partial<StoredProgress> & { driverId: string };
        update: Partial<StoredProgress>;
      }) {
        const existing = progressStore.get(args.where.driverId);
        const now = new Date();
        if (!existing) {
          const created: StoredProgress = {
            id: crypto.randomUUID(),
            driverId: args.create.driverId,
            currentStep: args.create.currentStep ?? 2,
            step1Completed: args.create.step1Completed ?? true,
            step2Completed: args.create.step2Completed ?? false,
            step3Completed: args.create.step3Completed ?? false,
            step4Completed: args.create.step4Completed ?? false,
            step5Completed: args.create.step5Completed ?? false,
            step6Completed: args.create.step6Completed ?? false,
            step2Draft: args.create.step2Draft ?? null,
            step3Draft: args.create.step3Draft ?? null,
            step4Draft: args.create.step4Draft ?? null,
            step5Draft: args.create.step5Draft ?? null,
            step6Draft: args.create.step6Draft ?? null,
            createdAt: now,
            updatedAt: now,
          };
          progressStore.set(args.where.driverId, created);
          return created;
        }
        const updated: StoredProgress = {
          ...existing,
          ...args.update,
          updatedAt: now,
        };
        progressStore.set(args.where.driverId, updated);
        return updated;
      },
    },
  };
}

describe('Persistent Onboarding Progress & Resume', () => {
  it('1. after Step 1 registration, progress points to Step 2', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    const progress = await service.getProgressForDriver('driver-1');
    assert.equal(progress.currentStep, 2);
    assert.equal(progress.completedSteps.step1, true);
    assert.equal(progress.completedSteps.step2, false);
    assert.equal(progress.isOnboardingComplete, false);
  });

  it('2. completing Steps 1-3 advances currentStep to Step 4', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    await service.markStepCompleted('driver-1', 2);
    await service.assertPreviousStepCompleted('driver-1', 3);
    await service.markStepCompleted('driver-1', 3);

    const progress = await service.getProgressForDriver('driver-1');
    assert.equal(progress.currentStep, 4);
    assert.deepEqual(progress.completedSteps, {
      step1: true,
      step2: true,
      step3: true,
      step4: false,
      step5: false,
      step6: false,
    });
  });

  it('3. saves and restores partial draft data in Step 2 without marking Step 2 completed', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    await service.saveDraft('driver-1', 2, {
      aadhaarNumber: '1234 5678',
      panNumber: 'ABCDE',
      drivingLicenseNumber: '',
    });

    const restored = await service.getProgressForDriver('driver-1');
    assert.equal(restored.currentStep, 2);
    assert.equal(restored.completedSteps.step2, false);
    assert.deepEqual(restored.drafts.step2, {
      aadhaarNumber: '1234 5678',
      panNumber: 'ABCDE',
      drivingLicenseNumber: '',
    });
  });

  it('4. blocks skipping mandatory steps', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    await assert.rejects(
      () => service.assertPreviousStepCompleted('driver-1', 3),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === 'PREVIOUS_STEP_INCOMPLETE',
    );

    await service.markStepCompleted('driver-1', 2);

    await assert.rejects(
      () => service.assertPreviousStepCompleted('driver-1', 4),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === 'PREVIOUS_STEP_INCOMPLETE',
    );
  });

  it('5. preserves completed step data and clears draft once step is completed', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    await service.saveDraft('driver-1', 2, { aadhaarNumber: '1234' });
    await service.markStepCompleted('driver-1', 2);

    // Attempting to save a draft on an already-completed step must not overwrite or resurrect draft
    const afterDraftAttempt = await service.saveDraft('driver-1', 2, { aadhaarNumber: '9999' });
    assert.equal(afterDraftAttempt.completedSteps.step2, true);
    assert.equal(afterDraftAttempt.drafts.step2, null);
  });

  it('6. completing all 6 steps marks onboarding complete and follows post-onboarding flow', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    await service.markStepCompleted('driver-1', 2);
    await service.markStepCompleted('driver-1', 3);
    await service.markStepCompleted('driver-1', 4);
    await service.markStepCompleted('driver-1', 5);
    await service.markStepCompleted('driver-1', 6);
    db.drivers.get('driver-1')!.onboardingStatus = 'pending_verification';

    const progress = await service.getProgressForDriver('driver-1');
    assert.equal(progress.isOnboardingComplete, true);
    assert.equal(progress.onboardingStatus, 'pending_verification');
    assert.deepEqual(progress.completedSteps, {
      step1: true,
      step2: true,
      step3: true,
      step4: true,
      step5: true,
      step6: true,
    });
  });

  it('7. isolates progress strictly per authenticated driver ID', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-a' }, { id: 'driver-b' }]);
    const service = createOnboardingProgressService(db as never);

    await service.markStepCompleted('driver-a', 2);
    await service.markStepCompleted('driver-a', 3);
    await service.saveDraft('driver-b', 2, { panNumber: 'ZZZZZ9999Z' });

    const progressA = await service.getProgressForDriver('driver-a');
    const progressB = await service.getProgressForDriver('driver-b');

    assert.equal(progressA.currentStep, 4);
    assert.equal(progressA.drafts.step2, null);

    assert.equal(progressB.currentStep, 2);
    assert.equal(progressB.completedSteps.step2, false);
    assert.deepEqual(progressB.drafts.step2, { panNumber: 'ZZZZZ9999Z' });
  });

  it('8. infers progress from existing legacy tables when driver_onboarding_progress row is absent', () => {
    const summary = buildOnboardingProgressSummary({
      id: 'legacy-driver',
      onboardingStatus: 'draft',
      serviceOption: 'two_wheeler',
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      kyc: { id: 'kyc-1' },
      bank: { id: 'bank-1' },
      vehicles: [],
      onboardingProgress: null,
    });

    assert.equal(summary.currentStep, 5);
    assert.equal(summary.completedSteps.step4, true);
    assert.equal(summary.completedSteps.step5, false);
    assert.equal(summary.isOnboardingComplete, false);
  });

  it('9. allows editing and re-saving Step 4 from Step 5 without losing Step 5 progress', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-1' }]);
    const service = createOnboardingProgressService(db as never);

    // Complete Steps 2, 3, 4 -> driver is on Step 5
    await service.markStepCompleted('driver-1', 2);
    await service.markStepCompleted('driver-1', 3);
    await service.markStepCompleted('driver-1', 4);
    await service.saveDraft('driver-1', 5, { vehicleCategory: 'twoWheeler' });

    // Driver navigates back from Step 5 to Step 4 and re-saves Step 4
    await service.assertPreviousStepCompleted('driver-1', 4);
    await service.markStepCompleted('driver-1', 4);

    const afterStep4Edit = await service.getProgressForDriver('driver-1');
    assert.equal(afterStep4Edit.currentStep, 5);
    assert.deepEqual(afterStep4Edit.drafts.step5, { vehicleCategory: 'twoWheeler' });

    // Complete Step 5 -> driver is on Step 6, then goes back to Step 4 and re-saves
    await service.markStepCompleted('driver-1', 5);
    await service.assertPreviousStepCompleted('driver-1', 4);
    await service.markStepCompleted('driver-1', 4);

    const afterCompletedStep5Edit = await service.getProgressForDriver('driver-1');
    assert.equal(afterCompletedStep5Edit.currentStep, 6);
    assert.equal(afterCompletedStep5Edit.completedSteps.step5, true);
  });

  it('10. restores Steps 4, 5, and 6 progress independently after logout and preserves incomplete drafts without advancing step', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-4' }, { id: 'driver-5' }, { id: 'driver-6' }]);
    const service = createOnboardingProgressService(db as never);

    // Driver 4 completes Steps 1-3, saves Step 4 draft, logs out -> resumes Step 4
    await service.markStepCompleted('driver-4', 2);
    await service.markStepCompleted('driver-4', 3);
    await service.saveDraft('driver-4', 4, { serviceOption: '4W', serviceTier: 'privateVehicle' });
    const progress4 = await service.getProgressForDriver('driver-4');
    assert.equal(progress4.currentStep, 4);
    assert.equal(progress4.isOnboardingComplete, false);
    assert.deepEqual(progress4.drafts.step4, { serviceOption: '4W', serviceTier: 'privateVehicle' });

    // Driver 5 completes Step 4, saves Step 5 draft, logs out before Step 5 API completion -> resumes Step 5
    await service.markStepCompleted('driver-5', 2);
    await service.markStepCompleted('driver-5', 3);
    await service.markStepCompleted('driver-5', 4);
    await service.saveDraft('driver-5', 5, {
      vehicleCategory: 'twoWheeler',
      ownershipType: 'own',
      vehicleValues: { rcNumber: 'TS09AB1234' },
    });
    const progress5 = await service.getProgressForDriver('driver-5');
    assert.equal(progress5.currentStep, 5);
    assert.equal(progress5.completedSteps.step4, true);
    assert.equal(progress5.completedSteps.step5, false);
    assert.equal(progress5.isOnboardingComplete, false);

    // Driver 6 completes Step 5 without submitting Step 6 -> resumes Step 6
    await service.markStepCompleted('driver-6', 2);
    await service.markStepCompleted('driver-6', 3);
    await service.markStepCompleted('driver-6', 4);
    await service.markStepCompleted('driver-6', 5);
    const progress6 = await service.getProgressForDriver('driver-6');
    assert.equal(progress6.currentStep, 6);
    assert.equal(progress6.completedSteps.step5, true);
    assert.equal(progress6.completedSteps.step6, false);
    assert.equal(progress6.isOnboardingComplete, false);
  });

  it('11. maps RC front and RC back to distinct document fields while keeping legacy vehicleRc readable', () => {
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRcFront, 'vehicle_rc_front');
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRcBack, 'vehicle_rc_back');
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRc, 'vehicle_rc');
    assert.notEqual(DOCUMENT_FIELD_MAP.vehicleRcFront, DOCUMENT_FIELD_MAP.vehicleRcBack);
  });

  it('12. marks onboarding complete and prevents returning to Step 4 after skipping Steps 4 and 5 and submitting Step 6', async () => {
    const db = createInMemoryOnboardingPrisma([{ id: 'driver-skip' }]);
    const service = createOnboardingProgressService(db as never);

    await service.markStepCompleted('driver-skip', 2);
    await service.markStepCompleted('driver-skip', 3);

    const skippedToStep6 = await service.skipToSubmitStep('driver-skip');
    assert.equal(skippedToStep6.currentStep, 6);
    assert.equal(skippedToStep6.isOnboardingComplete, false);

    await service.markStepCompleted('driver-skip', 6);
    db.drivers.get('driver-skip')!.onboardingStatus = 'pending_verification';

    const submitted = await service.getProgressForDriver('driver-skip');
    assert.equal(submitted.currentStep, 6);
    assert.equal(submitted.isOnboardingComplete, true);
    assert.equal(submitted.completedSteps.step4, true);
    assert.equal(submitted.completedSteps.step5, true);
    assert.equal(submitted.completedSteps.step6, true);
  });
});
