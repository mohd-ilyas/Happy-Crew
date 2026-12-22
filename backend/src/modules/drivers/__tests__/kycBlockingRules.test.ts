import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDriverKycState, DriverStatusInput, CsReviewRow } from '../csReview.service.js';

function makeDriver(overrides: Partial<DriverStatusInput> = {}): DriverStatusInput {
  return {
    id: 'driver-1',
    onboardingStatus: 'pending_verification',
    isOnline: false,
    kyc: { verified: true, updatedAt: new Date('2026-01-01T00:00:00Z') },
    bank: { locked: true, updatedAt: new Date('2026-01-01T00:00:00Z') },
    vehicles: [{ id: 'veh-1', updatedAt: new Date('2026-01-01T00:00:00Z') }],
    documents: [],
    ...overrides,
  };
}

function makeReview(details: CsReviewRow['rejectionDetails'] = {}): CsReviewRow {
  return {
    driverId: 'driver-1',
    rejectionReason: '',
    rejectionDetails: details,
  };
}

test('computeDriverKycState sets canGoOnline=true only when ACTIVE, PKYC=APPROVED, BKYC=APPROVED, and >=1 vehicle APPROVED', () => {
  const state = computeDriverKycState(
    makeDriver(),
    makeReview({
      vehicles: {
        'veh-1': { status: 'APPROVED', reason: '' },
      },
    }),
  );
  assert.equal(state.accountStatus, 'ACTIVE');
  assert.equal(state.isBlocked, false);
  assert.equal(state.personalStatus, 'APPROVED');
  assert.equal(state.bankStatus, 'APPROVED');
  assert.equal(state.vehicleStatus, 'APPROVED');
  assert.equal(state.canGoOnline, true);
  assert.equal(state.allKycApproved, true);
});

test('computeDriverKycState keeps account BLOCKED independent of approved KYC sections and disables canGoOnline', () => {
  const state = computeDriverKycState(
    makeDriver(),
    makeReview({
      blocked: true,
      blockReason: 'Fraudulent activity',
      blockedAt: '2026-01-05T10:00:00Z',
      blockedBy: 'admin@happycrew.in',
      vehicles: {
        'veh-1': { status: 'APPROVED', reason: '' },
      },
    }),
  );
  assert.equal(state.accountStatus, 'BLOCKED');
  assert.equal(state.isBlocked, true);
  assert.equal(state.blockReason, 'Fraudulent activity');
  assert.equal(state.personalStatus, 'APPROVED');
  assert.equal(state.bankStatus, 'APPROVED');
  assert.equal(state.vehicleStatus, 'APPROVED');
  assert.equal(state.canGoOnline, false);
});

test('computeDriverKycState disables canGoOnline when BKYC is resubmitted after approval', () => {
  const state = computeDriverKycState(
    makeDriver({
      bank: { locked: false, updatedAt: new Date('2026-01-05T00:00:00Z') },
    }),
    makeReview({
      bankReviewedAt: '2026-01-01T00:00:00Z',
      vehicles: {
        'veh-1': { status: 'APPROVED', reason: '' },
      },
    }),
  );
  assert.equal(state.bankStatus, 'PENDING');
  assert.equal(state.canGoOnline, false);
  assert.equal(state.allKycApproved, false);
});

test('computeDriverKycState returns null for unsubmitted sections instead of PENDING', () => {
  const state = computeDriverKycState(
    makeDriver({
      kyc: null,
      bank: null,
      vehicles: [],
    }),
    makeReview({}),
  );
  assert.equal(state.personalStatus, null);
  assert.equal(state.bankStatus, null);
  assert.equal(state.vehicleStatus, null);
  assert.equal(state.canGoOnline, false);
});

test('computeDriverKycState handles multiple vehicles independently', () => {
  const state = computeDriverKycState(
    makeDriver({
      onboardingStatus: 'rejected',
      vehicles: [
        { id: 'veh-1', updatedAt: new Date('2026-01-01T00:00:00Z') },
        { id: 'veh-2', updatedAt: new Date('2026-01-01T00:00:00Z') },
      ],
    }),
    makeReview({
      vehicles: {
        'veh-1': { status: 'APPROVED', reason: '' },
        'veh-2': { status: 'REJECTED', reason: 'Blurry RC' },
      },
    }),
  );
  assert.equal(state.vehicleStatuses['veh-1']?.status, 'APPROVED');
  assert.equal(state.vehicleStatuses['veh-2']?.status, 'REJECTED');
  assert.equal(state.vehicleStatuses['veh-2']?.reason, 'Blurry RC');
  assert.equal(state.canGoOnline, true);
});
