/**
 * Exception case state machine. Legal transitions, the roles allowed to make them, and the evidence
 * each requires are enforced server-side (this module is the single source used by the API).
 */
export type CaseState =
  | 'OPEN'
  | 'TRIAGED'
  | 'VERIFICATION_ASSIGNED'
  | 'EVIDENCE_RECEIVED'
  | 'INVESTIGATION'
  | 'CORRECTION_PROPOSED'
  | 'AWAITING_APPROVAL'
  | 'SOURCE_ACTION_PENDING'
  | 'ACK_RECEIVED'
  | 'REVERIFIED'
  | 'RESOLVED'
  | 'PARTIALLY_RESOLVED'
  | 'BLOCKED_CLIENT_DECISION'
  | 'CANCELLED';
export type Role = 'OPS_MANAGER' | 'INVENTORY_CONTROLLER' | 'FLOOR_OPERATOR' | 'SUPERVISOR' | 'CLIENT_VIEWER' | 'TENANT_ADMIN';

export const TERMINAL: CaseState[] = ['RESOLVED', 'PARTIALLY_RESOLVED', 'CANCELLED'];

/** Facts the server gathers before validating a transition. */
export interface CaseFacts {
  isDigitalOnly: boolean; // e.g. pending/overdue posting or duplicate candidate: no count required
  hasOpenCountTask: boolean;
  hasSubmittedCountSinceOpen: boolean;
  hasDraftProposal: boolean;
  proposalProposedBy: string | null;
  hasApprovedProposal: boolean;
  hasAcknowledgment: boolean;
  /** A reconciliation run or fresh count AFTER the acknowledgment shows the position aligned. */
  alignedAfterAck: boolean;
  /** Aligned without any correction (e.g. pending posting arrived), seen in a later run. */
  alignedWithoutCorrection: boolean;
  remainingShortUnits: number;
}
export interface Transition {
  to: CaseState;
  roles: Role[];
  requiresReason?: boolean;
  guard?: (f: CaseFacts, actorId: string) => string | null; // returns error code or null
  /** System transitions are performed by workflows (count submit, ack import), never by a button. */
  system?: boolean;
}

const CTRL: Role[] = ['INVENTORY_CONTROLLER', 'SUPERVISOR', 'OPS_MANAGER'];
const SUP: Role[] = ['SUPERVISOR'];

export const TRANSITIONS: Record<CaseState, Transition[]> = {
  OPEN: [
    { to: 'TRIAGED', roles: CTRL },
    { to: 'CANCELLED', roles: SUP, requiresReason: true },
  ],
  TRIAGED: [
    { to: 'VERIFICATION_ASSIGNED', roles: SUP, guard: (f) => (f.hasOpenCountTask ? null : 'NO_ASSIGNED_COUNT_TASK') },
    { to: 'INVESTIGATION', roles: CTRL, guard: (f) => (f.isDigitalOnly || f.hasSubmittedCountSinceOpen ? null : 'PHYSICAL_EVIDENCE_REQUIRED') },
    { to: 'BLOCKED_CLIENT_DECISION', roles: SUP, requiresReason: true },
    { to: 'CANCELLED', roles: SUP, requiresReason: true },
  ],
  VERIFICATION_ASSIGNED: [
    { to: 'EVIDENCE_RECEIVED', roles: [], system: true },
    { to: 'TRIAGED', roles: SUP, requiresReason: true },
    { to: 'CANCELLED', roles: SUP, requiresReason: true },
  ],
  EVIDENCE_RECEIVED: [
    { to: 'INVESTIGATION', roles: CTRL, guard: (f) => (f.hasSubmittedCountSinceOpen ? null : 'NO_EVIDENCE') },
    { to: 'VERIFICATION_ASSIGNED', roles: SUP, requiresReason: true, guard: (f) => (f.hasOpenCountTask ? null : 'NO_ASSIGNED_COUNT_TASK') },
  ],
  INVESTIGATION: [
    { to: 'CORRECTION_PROPOSED', roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], guard: (f) => (f.hasDraftProposal ? null : 'NO_DRAFT_PROPOSAL') },
    { to: 'REVERIFIED', roles: CTRL, guard: (f) => (f.alignedWithoutCorrection ? null : 'NOT_ALIGNED_IN_LATER_RUN') },
    { to: 'BLOCKED_CLIENT_DECISION', roles: SUP, requiresReason: true },
    { to: 'CANCELLED', roles: SUP, requiresReason: true },
  ],
  CORRECTION_PROPOSED: [
    { to: 'AWAITING_APPROVAL', roles: ['INVENTORY_CONTROLLER', 'SUPERVISOR'], guard: (f) => (f.hasDraftProposal ? null : 'NO_DRAFT_PROPOSAL') },
    { to: 'INVESTIGATION', roles: CTRL, requiresReason: true },
  ],
  AWAITING_APPROVAL: [
    {
      to: 'SOURCE_ACTION_PENDING',
      roles: SUP,
      requiresReason: true,
      guard: (f, actor) => (f.proposalProposedBy === actor ? 'SELF_APPROVAL_FORBIDDEN' : f.hasDraftProposal ? null : 'NO_DRAFT_PROPOSAL'),
    },
    { to: 'INVESTIGATION', roles: SUP, requiresReason: true },
  ],
  SOURCE_ACTION_PENDING: [{ to: 'ACK_RECEIVED', roles: [], system: true }],
  ACK_RECEIVED: [
    { to: 'REVERIFIED', roles: CTRL, guard: (f) => (f.hasAcknowledgment && f.alignedAfterAck ? null : 'NOT_REVERIFIED_BY_FRESH_SOURCE') },
    { to: 'INVESTIGATION', roles: SUP, requiresReason: true },
  ],
  REVERIFIED: [
    { to: 'RESOLVED', roles: ['SUPERVISOR', 'OPS_MANAGER'], guard: (f) => (f.remainingShortUnits > 0 ? 'SHORTAGE_REMAINS_USE_PARTIAL' : null) },
    { to: 'PARTIALLY_RESOLVED', roles: ['SUPERVISOR', 'OPS_MANAGER'], requiresReason: true },
  ],
  BLOCKED_CLIENT_DECISION: [{ to: 'INVESTIGATION', roles: SUP, requiresReason: true }],
  RESOLVED: [{ to: 'OPEN', roles: SUP, requiresReason: true }],
  PARTIALLY_RESOLVED: [{ to: 'OPEN', roles: SUP, requiresReason: true }],
  CANCELLED: [{ to: 'OPEN', roles: SUP, requiresReason: true }],
};

export interface TransitionCheck {
  ok: boolean;
  code?: 'ILLEGAL_TRANSITION' | 'FORBIDDEN_ROLE' | 'REASON_REQUIRED' | 'SYSTEM_ONLY' | string;
}

export function checkTransition(from: CaseState, to: CaseState, role: Role, actorId: string, facts: CaseFacts, reason: string | null, asSystem = false): TransitionCheck {
  const t = TRANSITIONS[from].find((x) => x.to === to);
  if (!t) return { ok: false, code: 'ILLEGAL_TRANSITION' };
  if (t.system && !asSystem) return { ok: false, code: 'SYSTEM_ONLY' };
  if (!t.system && !t.roles.includes(role)) return { ok: false, code: 'FORBIDDEN_ROLE' };
  if (t.requiresReason && !(reason && reason.trim().length >= 5)) return { ok: false, code: 'REASON_REQUIRED' };
  const g = t.guard?.(facts, actorId);
  if (g) return { ok: false, code: g };
  return { ok: true };
}

/** Transitions a given role may attempt from a state (for rendering actions; server still re-checks). */
export function availableTransitions(from: CaseState, role: Role): Transition[] {
  return TRANSITIONS[from].filter((t) => !t.system && t.roles.includes(role));
}
