import type { OnboardingStatus, Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';

export type OnboardingStepNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type DraftStepNumber = 2 | 3 | 4 | 5 | 6;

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
  onboardingStatus: OnboardingStatus;
  drafts: {
    step2: Record<string, unknown> | null;
    step3: Record<string, unknown> | null;
    step4: Record<string, unknown> | null;
    step5: Record<string, unknown> | null;
    step6: Record<string, unknown> | null;
  };
  updatedAt: string;
}

export interface ProgressSourceProfile {
  id: string;
  onboardingStatus: OnboardingStatus;
  serviceOption: string | null;
  updatedAt: Date;
  kyc: { id: string } | null;
  bank: { id: string } | null;
  vehicles: { id: string }[];
  onboardingProgress?: {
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
    updatedAt: Date;
  } | null;
}

function asDraftObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function buildOnboardingProgressSummary(
  profile: ProgressSourceProfile,
): OnboardingProgressSummary {
  const row = profile.onboardingProgress ?? null;
  const step1 = row ? row.step1Completed : true;
  const step2 = Boolean(row?.step2Completed || profile.kyc);
  const step3 = Boolean(row?.step3Completed || profile.bank);
  const step4 = Boolean(row?.step4Completed || profile.serviceOption);
  const step5 = Boolean(row?.step5Completed || profile.vehicles.length > 0);
  const step6 = Boolean(
    row?.step6Completed ||
      (!row && profile.onboardingStatus !== 'draft' && step2 && step3 && step4 && step5),
  );

  const isOnboardingComplete =
    profile.onboardingStatus === 'approved' ||
    (step1 && step2 && step3 && step6);

  const effectiveStep4 = Boolean(step4 || isOnboardingComplete);
  const effectiveStep5 = Boolean(step5 || isOnboardingComplete);

  let currentStep: OnboardingStepNumber = 6;
  if (!isOnboardingComplete) {
    if (!step1) currentStep = 1;
    else if (!step2) currentStep = 2;
    else if (!step3) currentStep = 3;
    else if (row?.currentStep === 6) currentStep = 6;
    else if (!step4) currentStep = 4;
    else if (!step5) currentStep = 5;
    else currentStep = 6;
  }

  return {
    currentStep,
    completedSteps: {
      step1,
      step2,
      step3,
      step4: effectiveStep4,
      step5: effectiveStep5,
      step6,
    },
    isOnboardingComplete,
    onboardingStatus: profile.onboardingStatus,
    drafts: {
      step2: step2 ? null : asDraftObject(row?.step2Draft),
      step3: step3 ? null : asDraftObject(row?.step3Draft),
      step4: step4 ? null : asDraftObject(row?.step4Draft),
      step5: step5 ? null : asDraftObject(row?.step5Draft),
      step6: step6 ? null : asDraftObject(row?.step6Draft),
    },
    updatedAt: (row?.updatedAt ?? profile.updatedAt).toISOString(),
  };
}

export function createOnboardingProgressService(
  prisma: Pick<PrismaClient, 'driverProfile' | 'driverOnboardingProgress'> = defaultPrisma,
) {
  async function loadProfileForProgress(driverId: string) {
    const profile = await prisma.driverProfile.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        onboardingStatus: true,
        serviceOption: true,
        updatedAt: true,
        kyc: { select: { id: true } },
        bank: { select: { id: true } },
        vehicles: { select: { id: true }, take: 1 },
        onboardingProgress: true,
      },
    });

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    return profile;
  }

  async function getProgressForDriver(driverId: string): Promise<OnboardingProgressSummary> {
    const profile = await loadProfileForProgress(driverId);
    return buildOnboardingProgressSummary(profile);
  }

  async function assertPreviousStepCompleted(
    driverId: string,
    targetStep: 2 | 3 | 4 | 5 | 6,
  ): Promise<OnboardingProgressSummary> {
    const summary = await getProgressForDriver(driverId);

    if (targetStep === 3 && !summary.completedSteps.step2) {
      throw new AppError(400, 'Please complete Step 2 (KYC Details) first', 'PREVIOUS_STEP_INCOMPLETE');
    }

    if (summary.onboardingStatus === 'draft') {
      if (targetStep === 4 && !summary.completedSteps.step3) {
        throw new AppError(
          400,
          'Please complete Step 3 (Bank Details) first',
          'PREVIOUS_STEP_INCOMPLETE',
        );
      }
      if (targetStep === 5 && !summary.completedSteps.step3) {
        throw new AppError(
          400,
          'Please complete Step 3 (Bank Details) first',
          'PREVIOUS_STEP_INCOMPLETE',
        );
      }
      if (targetStep === 6) {
        const missing: string[] = [];
        if (!summary.completedSteps.step2) missing.push('KYC Details');
        if (!summary.completedSteps.step3) missing.push('Bank Details');
        if (missing.length > 0) {
          throw new AppError(
            400,
            `Please complete previous steps first: ${missing.join(', ')}`,
            'PREVIOUS_STEP_INCOMPLETE',
          );
        }
      }
    }

    return summary;
  }

  async function markStepCompleted(
    driverId: string,
    step: 2 | 3 | 4 | 5 | 6,
    txClient: Pick<PrismaClient, 'driverOnboardingProgress'> | Prisma.TransactionClient = prisma,
  ) {
    const existing = await txClient.driverOnboardingProgress.findUnique({
      where: { driverId },
      select: { currentStep: true },
    });

    const nextStep = step < 6 ? Math.max(existing?.currentStep ?? 2, step + 1) : 6;

    const stepUpdates: Record<string, unknown> = {
      currentStep: nextStep,
      step1Completed: true,
    };

    if (step === 2) {
      stepUpdates.step2Completed = true;
      stepUpdates.step2Draft = null;
    } else if (step === 3) {
      stepUpdates.step3Completed = true;
      stepUpdates.step3Draft = null;
    } else if (step === 4) {
      stepUpdates.step4Completed = true;
      stepUpdates.step4Draft = null;
    } else if (step === 5) {
      stepUpdates.step5Completed = true;
      stepUpdates.step5Draft = null;
    } else if (step === 6) {
      stepUpdates.step6Completed = true;
      stepUpdates.step6Draft = null;
    }

    return txClient.driverOnboardingProgress.upsert({
      where: { driverId },
      create: {
        driverId,
        currentStep: nextStep,
        step1Completed: true,
        step2Completed: step === 2,
        step3Completed: step === 3,
        step4Completed: step === 4,
        step5Completed: step === 5,
        step6Completed: step === 6,
      },
      update: stepUpdates,
    });
  }

  async function saveDraft(
    driverId: string,
    step: DraftStepNumber,
    draft: Record<string, unknown>,
  ): Promise<OnboardingProgressSummary> {
    const summary = await getProgressForDriver(driverId);

    const draftFieldByStep: Record<
      DraftStepNumber,
      'step2Draft' | 'step3Draft' | 'step4Draft' | 'step5Draft' | 'step6Draft'
    > = {
      2: 'step2Draft',
      3: 'step3Draft',
      4: 'step4Draft',
      5: 'step5Draft',
      6: 'step6Draft',
    };

    const isAlreadyCompleted =
      (step === 2 && summary.completedSteps.step2) ||
      (step === 3 && summary.completedSteps.step3) ||
      (step === 4 && summary.completedSteps.step4) ||
      (step === 5 && summary.completedSteps.step5) ||
      (step === 6 && summary.completedSteps.step6);

    // Do not overwrite completed step data with an unfinished draft
    if (!isAlreadyCompleted) {
      const draftField = draftFieldByStep[step];
      await prisma.driverOnboardingProgress.upsert({
        where: { driverId },
        create: {
          driverId,
          currentStep: summary.currentStep,
          step1Completed: summary.completedSteps.step1,
          step2Completed: summary.completedSteps.step2,
          step3Completed: summary.completedSteps.step3,
          step4Completed: summary.completedSteps.step4,
          step5Completed: summary.completedSteps.step5,
          step6Completed: summary.completedSteps.step6,
          [draftField]: draft as Prisma.InputJsonValue,
        },
        update: {
          [draftField]: draft as Prisma.InputJsonValue,
        },
      });
    }

    return getProgressForDriver(driverId);
  }

  async function skipToSubmitStep(driverId: string): Promise<OnboardingProgressSummary> {
    const summary = await assertPreviousStepCompleted(driverId, 4);

    await prisma.driverOnboardingProgress.upsert({
      where: { driverId },
      create: {
        driverId,
        currentStep: 6,
        step1Completed: summary.completedSteps.step1,
        step2Completed: summary.completedSteps.step2,
        step3Completed: summary.completedSteps.step3,
        step4Completed: summary.completedSteps.step4,
        step5Completed: summary.completedSteps.step5,
        step6Completed: summary.completedSteps.step6,
      },
      update: {
        currentStep: 6,
      },
    });

    return getProgressForDriver(driverId);
  }

  return {
    getProgressForDriver,
    assertPreviousStepCompleted,
    markStepCompleted,
    saveDraft,
    skipToSubmitStep,
  };
}

export const onboardingProgressService = createOnboardingProgressService();
