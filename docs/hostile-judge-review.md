# Hostile judge review

The hardest questions a sceptical judge should ask, answered with what the repository actually shows.

**1. "Your WMS already does cycle counts and stock reconciliation. Why buy this?"**
A WMS counts locations and an ERP keeps the books. Neither answers *which of today's order lines are at risk, and which counts protect the most of them within the minutes we have*. That is the order-aware planner. In the simulator, the same minutes spent ABC cycle counting left 4.0 short lines per 14 days, against 3.2 for order-aware planning (paired −0.80, CI [−1.28, −0.32]). That is a synthetic result, and the claim is only that the *approach* is worth piloting.

**2. "So you built a fourth ledger."**
No. TALAFI stores imported snapshots with provenance and its own case records. It never computes a "true" stock figure to replace ERP or WMS. It makes no automatic adjustments and has no source writes. Corrections leave as instructions, and resolution waits for the source system's next snapshot to agree.

**3. "The AI is decoration."**
The model is real, trained and evaluated on held-out random audits, and its numbers are persisted and shown. It beats the rules index at ranking (PR-AUC 0.442 vs 0.292). **But it did not significantly reduce short order lines in simulation (−0.15, CI [−0.31, 0.01]).** The product says so on `/lab`, and the rules are the default. The value claim rests on the deterministic order-aware optimisation. The model is an option with honest evidence.

**4. "Your percentages are fake confidence."**
The top calibration band is over-confident: 0.96 predicted against 0.56 observed, n = 32. The UI shows the observed test rate next to each score and calls the score a ranking signal. KPIs with fewer than 20 records show "Not measured". Missing data is never zero.

**5. "Did you compare with equal labour?"**
Yes. Every policy gets 90 counting minutes a day for 14 days, the same 20 minutes of random audit, identical exogenous event streams (common random numbers) and the same warm-up history. A test asserts the streams are identical and another that policies cannot read hidden truth.

**6. "Detection is not recovery."**
Agreed, and the app keeps them apart. Plan coverage means the shelf is seen in time to act. Order decisions (hold, reallocate with verified stock, client decision) and dispatch outcomes are recorded separately. A case cannot be marked resolved while its order lines are still short.

**7. "Will this send someone up a rack in a live aisle to hit a number?"**
No. Live-aisle positions without an approved window are never scheduled (scenario F, M-03-01). Upper racks need a reach-truck qualified operator inside the access window. The count stays locked until the safety checks are ticked. Deferring for safety is one tap, with a reason and no penalty.

**8. "Integration will take a year."**
The P0 runs on CSV exports that every ERP and WMS can produce: six templates in `docs/templates/`. Nothing writes back. A pilot can start read-only in shadow mode.

**9. "What about the operator who knows the expected number?"**
The expected quantity never leaves the server for operators, in the UI or the API. The E2E tests scan both the API JSON and the rendered HTML.

**10. "Segregation of duties is a slide, not a control."**
It is enforced in the services and again in the database: a check constraint rejects `approvedById = proposedById`. E2E tests show a supervisor's own draft returning `SELF_APPROVAL_FORBIDDEN`, and the tenant admin getting 403.

**11. "Did you finish, or is half of it mocked?"**
`docs/status.md` lists what is simulated (the source acknowledgment) and what is not built (Copilot, camera scan, offline queue, Docker run). The rest is exercised by 49 Vitest, 11 pytest and 43 Playwright tests run on 2026-12-11, plus two HTTP journeys through every role (see `docs/audit-2026-12-11.md`).

**12. "Time discipline?"**
The P0 loop was built and tested before the ML and the lab. Each later phase degrades cleanly: with Python down, the planner falls back to the TypeScript solver and says so.

**13. "Your 'agent' is a buzzword."**
It uses no language model, and the page says so. What it does have: it perceives what changed (deferrals, counts, imports), acts through six permissioned tools as the person who ran it, compares two options with an exact solver against carrying on unchanged, and proposes a draft. Every step and number is stored and audited. It cannot approve, count, correct or export. In scenario I it protects 41 lines instead of 38, including all three urgent ones, and it shows the one line it gives up. A re-plan that goes stale before approval is refused (`docs/agent.md`).

## Weak points we accept

- The shift agent's gain (+3 lines) comes from one synthetic scenario. A person starts each run, and moved operators are not notified.
- Every number is synthetic. Real behaviour, especially posting habits and the cause mix, could change the ranking of policies.
- Demo history lacks book quantities, so live demo risk scores are partly out of distribution (flagged in the UI).
- No production deployment, no penetration test. `npm audit` findings in the Prisma CLI chain (not in the server bundle) and in Vitest remain until the Prisma 7 and Vitest 5 upgrades.
