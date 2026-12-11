import { describe, it, expect } from 'vitest';
import { checkTransition, type CaseFacts } from '@/lib/domain/case-machine';

const facts: CaseFacts = { isDigitalOnly: false, hasOpenCountTask: false, hasSubmittedCountSinceOpen: false, hasDraftProposal: true, proposalProposedBy: 'u-ctrl', hasApprovedProposal: false, hasAcknowledgment: false, alignedAfterAck: false, alignedWithoutCorrection: false, remainingShortUnits: 0 };
describe('case state machine', () => {
  it('blocks illegal jumps', () => {
    expect(checkTransition('OPEN', 'RESOLVED', 'SUPERVISOR', 'u', facts, null).code).toBe('ILLEGAL_TRANSITION');
  });
  it('blocks self-approval even for a supervisor who proposed', () => {
    expect(checkTransition('AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'SUPERVISOR', 'u-ctrl', facts, 'looks right').code).toBe('SELF_APPROVAL_FORBIDDEN');
    expect(checkTransition('AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'SUPERVISOR', 'u-sup', facts, 'evidence reviewed').ok).toBe(true);
  });
  it('role checks: operator cannot approve, admin does not bypass', () => {
    expect(checkTransition('AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'FLOOR_OPERATOR', 'x', facts, 'reason ok').code).toBe('FORBIDDEN_ROLE');
    expect(checkTransition('AWAITING_APPROVAL', 'SOURCE_ACTION_PENDING', 'TENANT_ADMIN', 'x', facts, 'reason ok').code).toBe('FORBIDDEN_ROLE');
  });
  it('physical path needs evidence; digital-only path may skip counting', () => {
    expect(checkTransition('TRIAGED', 'INVESTIGATION', 'INVENTORY_CONTROLLER', 'u', facts, null).code).toBe('PHYSICAL_EVIDENCE_REQUIRED');
    expect(checkTransition('TRIAGED', 'INVESTIGATION', 'INVENTORY_CONTROLLER', 'u', { ...facts, isDigitalOnly: true }, null).ok).toBe(true);
  });
  it('approval does not close: reverify needs acknowledgment and fresh alignment', () => {
    expect(checkTransition('ACK_RECEIVED', 'REVERIFIED', 'INVENTORY_CONTROLLER', 'u', { ...facts, hasAcknowledgment: true }, null).code).toBe('NOT_REVERIFIED_BY_FRESH_SOURCE');
    expect(checkTransition('ACK_RECEIVED', 'REVERIFIED', 'INVENTORY_CONTROLLER', 'u', { ...facts, hasAcknowledgment: true, alignedAfterAck: true }, null).ok).toBe(true);
  });
  it('remaining shortage cannot be marked fully resolved', () => {
    expect(checkTransition('REVERIFIED', 'RESOLVED', 'SUPERVISOR', 'u', { ...facts, remainingShortUnits: 2 }, null).code).toBe('SHORTAGE_REMAINS_USE_PARTIAL');
  });
  it('system transitions cannot be triggered by a user', () => {
    expect(checkTransition('VERIFICATION_ASSIGNED', 'EVIDENCE_RECEIVED', 'SUPERVISOR', 'u', facts, null).code).toBe('SYSTEM_ONLY');
  });
  it('cancellation needs a reason', () => {
    expect(checkTransition('OPEN', 'CANCELLED', 'SUPERVISOR', 'u', facts, '').code).toBe('REASON_REQUIRED');
  });
});
