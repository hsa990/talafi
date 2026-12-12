# Domain rules

These are the rules the code enforces. Each has a test or a database constraint, named in brackets.

## Units and unknowns

- Quantities are integers in the SKU's base unit. Imported alias units convert by an integer factor. Fractional results are rejected, never rounded. [`csv.test.ts`, import validation]
- Money is integer halalas (SAR minor units), stored as `BigInt` for totals. SAR strings are built with integer arithmetic, never floats.
- Unknown, missing, stale or non-comparable values are stored as `null` and shown as words ("Not counted", "Not comparable", "Not measured"). They are never computed as zero. Exported CSVs write `UNKNOWN` or `NOT_COMPARABLE`. [`recon.test.ts`]

## Import

- Every file is SHA-256 checksummed. Identical bytes for the same kind become a `DUPLICATE` batch that adds no rows. [integration "re-importing the same file"]
- Events are unique by `(source, source_event_id)`. A repeated business reference is evidence for `SUSPECTED_DUPLICATE`, not proof of one.
- Invalid rows are rejected individually with a code and kept for download. Valid rows from the same file are accepted, and the batch is `PARTIAL`.
- Limits: 8 MB and 50,000 rows per file. CSV export prefixes cells starting with `= + - @` and tab or CR to prevent formula injection. [`csv.test.ts`]

## Reconciliation (per SKU, per run)

ERP and WMS are compared at the same cutoff, in base units, for stock whose mapped status is *sellable*. Reserved, picked, staged, quarantine and damaged stock are reported separately and never subtracted twice. Classification:

| Class | Rule |
|---|---|
| `MATCHED` | ERP = WMS |
| `PENDING_POSTING` | The gap is explained by WMS events whose ERP posting is still inside the site's grace period (240 minutes by default) |
| `OVERDUE_POSTING` | Same, but past the grace period |
| `SUSPECTED_DUPLICATE` | ERP posted the same business reference twice for one physical movement |
| `CONFIRMED_DIGITAL_DISCREPANCY` | Gap with no imported event explaining it |
| `MISSING_IN_ERP` / `MISSING_IN_WMS` | Present on one side only (full outer join) |
| `NON_COMPARABLE` | Unmapped status, unknown UOM, or a stale or partial snapshot |

**Snapshot pairing.** Reconciliation uses the newest ERP and WMS snapshots whose cutoffs agree within 30 minutes. A newer export without its partner is listed as *waiting for its pair* on the reconciliation page. It is never compared with a snapshot from a different time. If no pair exists at all, the latest of each is used. Rows that are non-comparable **only** because of a cutoff gap open no exception case: that is a freshness condition of the run, not a per-SKU exception. [integration: "a newer export without its pair waits"]

Shelf evidence (physical state) is separate: `MATCHED`, `MISMATCH`, `STALE` (older than 72 hours by default, or with WMS movements after the count) or `NONE`. A location count proves that location at that time only, never the warehouse total. A rerun creates a new run and keeps the old ones. [`recon.test.ts`, scenario E]

## Order exposure

- Open lines (not shipped or cancelled) with pick time in the next 48 hours consume eligible stock in pick-time order, with a stable tie-break. Each unit is promised once. [`exposure.test.ts`, scenario G: SO-10081 short 3 because SO-10080 already claims the shared stock]
- Line states, worst first: `CONFIRMED_SHORT` (fresh warehouse-wide evidence cannot cover cumulative demand), `PICK_LOCATION_SHORT`, `POSSIBLE_EXPOSURE` (records disagree), `UNKNOWN` (not comparable), `UNVERIFIED` (records agree, shelf not seen), `READY_VERIFIED`, `STAGED`.
- Lines and units are reported separately. Exposure is not shortage, and shortage is not a lost order until a dispatch outcome says so.

## Verification planner

- A line is covered only if **every** position it needs is counted before its pick time minus the correction buffer (60 minutes by default).
- Hard constraints: total budget, worker shift length, no overlapping tasks per worker, required qualification (upper rack needs a reach-truck operator), access window. `LIVE_AISLE` without an approved window is never scheduled. [`planner.test.ts`, scenario F]
- Objective: weighted distinct lines covered. Confirmed shortages weigh 3000. Other lines weigh 1000 plus up to 1000 by uncertainty. Uncertainty is the rules score (`DETERMINISTIC`) or the calibrated model score (`ML_ENHANCED`) of the line's most uncertain required position. Ties go to fewer minutes, then a deterministic ID order.
- `LARGEST_GAP` is the comparison baseline: biggest known record gap first, greedy, the same feasibility checks, ignoring orders. It is never re-optimised.
- Solvers: CP-SAT (Python, 5-second limit) → TypeScript exact search (up to 14 candidates) → greedy with feasibility check. The plan records which one ran and why. Results from Python are re-validated by the web app before use.
- Nothing is assigned until a supervisor who did not propose the plan approves it. [integration plan approval]

## Mid-shift planning (shift agent)

- Spent minutes are gone: count minutes used by submitted counts this shift are subtracted from each operator's released minutes.
- Committed minutes come first: counts in progress (and, for a top-up, every assigned count) keep their slots, and new work for that operator starts after them (`availableFromMin`). A line whose positions are all being counted by such counts is *protected by committed counts* and is not planned again.
- A count deferred for safety this shift is not sent back out by a re-plan; the supervisor clears it.
- A re-plan may move or cancel only counts nobody has started. Its objective, in order: protected order lines, then keeping each count with the operator who holds it, then fewer minutes.
- Decision rule: propose nothing if no option beats carrying on unchanged; propose the re-plan only if it protects at least one more line than the top-up; otherwise propose the top-up.
- Approval re-checks that every count the plan changes is still assigned to the same operator (`PLAN_STALE` otherwise). A case waiting only on a cancelled count returns to triage, with the reason in its history. [`agent.test.ts`, `planner.test.ts`]

## Blind counts and field safety

- Operators receive location, SKU, UOM, safety class and due time. Expected, recorded and ERP quantities never leave the server for them. [integration + E2E leak tests]
- The two safety confirmations must be ticked before the quantity control unlocks. An operator can defer a task for safety with a reason, and no penalty applies.
- Submissions carry an idempotency key. A replay returns the first result. The same key from another user or tenant is `IDEMPOTENCY_CONFLICT`. Only the assigned operator can submit.
- The server stores the book quantity at count time beside the observation.

## Cases

States: `OPEN → TRIAGED → VERIFICATION_ASSIGNED → EVIDENCE_RECEIVED → INVESTIGATION → CORRECTION_PROPOSED → AWAITING_APPROVAL → SOURCE_ACTION_PENDING → ACK_RECEIVED → REVERIFIED → RESOLVED`, plus `PARTIALLY_RESOLVED`, `BLOCKED_CLIENT_DECISION`, `CANCELLED` and reopen.

- Only listed transitions are legal, per role, checked on the server with an expected version. A stale version gets 409 `STALE_VERSION`. [`case-machine.test.ts`]
- Digital-only cases (pending posting, overdue posting, suspected duplicate) may go to investigation without a count. Every other case needs a blind count submitted after it opened.
- A correction is a proposal (source, location, signed delta, reason). Approval needs a supervisor who did not draft it. The database rejects `approvedById = proposedById`. [integration + E2E self-approval]
- Approval does not close anything. Instructions are exported, and the case waits for the source. Re-verification needs a later reconciliation in which the records agree.
- `RESOLVED` is blocked while affected order lines are still short. Use `PARTIALLY_RESOLVED` with a reason.
- Hypotheses (posting delay or overdue, duplicate posting, unrecorded damage, wrong location, pick quantity error, receiving discrepancy, return not booked, unexplained; each maps to one of the six root-cause categories in FLOW's brief via `FLOW_CATEGORY` in `lib/domain/hypotheses.ts`) carry evidence strength 0–100, which is not a probability. A person confirms or rejects with a reason.

## Damage and returns

A damage report quarantines the stock. A return is pending inspection. A supervisor who did not raise the report chooses the disposition (release, quarantine, return to vendor, propose write-off). Nothing is released to sellable automatically. [scenario H]

## Segregation summary

| Action | Who | Never |
|---|---|---|
| Propose plan | Controller, supervisor, manager | — |
| Approve plan | Supervisor | The proposer |
| Count | Assigned floor operator | Anyone else; nobody sees expected quantity |
| Draft correction | Controller, supervisor | — |
| Approve correction | Supervisor | The drafter; tenant admin; manager |
| Change site rules | Tenant admin (reason, audited) | — |
| Reset demo | Seed script on the isolated demo tenant | Any real tenant |
