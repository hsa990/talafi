# Presentation facts

Each figure is taken from a persisted artifact or was measured by running this repository on **2026-12-11**. **All data is synthetic.** None of it is a FLOW result or a savings forecast. When a number depends on conditions, the conditions are stated with it. If a fact is not in this file, do not say it on stage.

## The one-line pitch

TALAFI is an assurance layer beside the ERP and WMS. It finds where the systems and the shelf disagree, sees which customer order lines that puts at risk before picking, and plans the few counts that protect the most lines. When the shift changes, a shift agent re-plans and a supervisor approves.

## Headline numbers

| Claim | Figure | Conditions | Evidence |
|---|---|---|---|
| The problem is visible at 08:00 | **30 of 57** open order lines need evidence before pick; **9 units** confirmed short | Demo tenant after reset | `/control-tower`; screenshot `01-control-tower-en-1440.png` |
| Three truths, never a fake zero | SKU-70015: ERP **15**, WMS **12**, shelf **10**; uncounted shows "Not counted" | Scenario A | `/reconciliation`; screenshot 02 |
| Counting minutes go where the orders are | **42 of 50** lines protected in 180 min (CP-SAT, optimal) vs **19–20** for "largest record gap first" | Business time 08:00; the baseline moves by a line as deadlines approach | `demo:check` output; `docs/evaluation.md` §2; screenshot 05 |
| Same, tight budget | **24 vs 7** lines in 60 min; **7 vs 3** in 12 min (scenario C) | Same | `docs/evaluation.md` §2 |
| **Shift agent (flagship)** | **38 → 41 of 52** order lines protected after a safety deferral and an urgent order; **3 of 3** urgent lines included; **1** line given up and shown | Scenario I, CP-SAT. Identical on 3 consecutive clean resets, production build | `npm run demo:check`; `docs/agent.md`; screenshots 13, 14 |
| Agent options compared | Carry on **38**, free minutes only **39**, re-plan **41** | Same | `/agent` "Order lines protected" |
| The agent decides fast | **0.9–1.0 s** end to end for the whole scenario (plan, counts, import, agent); the agent run alone about **0.29 s**, including two CP-SAT solves | Dev and production, this laptop | `docs/security.md` measurements; `demo:check` |
| Policy lab, equal labour | Short order lines per 14 days **4.9 → 3.2** with order-aware rules; vs largest gap **−1.65 [−2.32, −0.98]**, vs ABC **−0.80 [−1.28, −0.32]** | 20 seeds, simulation, 95% CIs | `/lab`; `artifacts/lab/saved-run-v1.json`; `docs/evaluation.md` |
| Honest about the model | PR-AUC **0.442** vs rules index **0.292** (prevalence 0.179) on unseen random-audit counts; but **no significant** cut in short lines vs rules (**−0.15 [−0.31, 0.01]**), so the rules are the default | Synthetic test worlds 201–203 | `/predict`; `docs/model-card.md` |

## How it behaves under failure (measured)

| Condition | Result |
|---|---|
| Intelligence service (Python) stopped | All pages up. The planner falls back to the TypeScript solver, labelled `GREEDY_TS`/fallback. Morning plan **42 of 50** (175 min); agent **32 → 37 of 51**, 3 urgent lines, identical on 3 clean runs |
| Intelligence service hung | Fallback in **1.6 s** (was 12 s before the readiness gate) |
| Database stopped | `/api/health` returns `down` (503); after restart, servers reconnect without a restart |
| No internet | No effect on the local demo. Zero external calls |
| Hosted (Netlify, no model service) | Same fallback figures as above, measured on the live site on 3 clean resets: plan **42 of 50**, agent **32 → 37 of 51** |

## Trust and safety facts

- **People decide.** The proposer cannot approve: database check constraint plus API tests. A tenant admin cannot approve. The agent has **no tool** to approve, count, correct, export, adjust inventory or close a case.
- **Blind counts are blind.** The expected quantity never reaches a floor operator, in the API or the HTML. This is tested.
- **No writes to source systems.** Corrections export as instructions; acknowledgment is **simulated** and labelled.
- **Security self-assessment (2026-12-11):** 41/41 live probes passed after fixes, covering authentication, roles, CSRF, malformed input, oversized bodies, bad ids, login brute force and floods. 9 findings were fixed (1 high). Open items are listed in `docs/security.md`. This is **not** a penetration test and **not** a compliance claim.
- **Tests:** 61 unit and integration, 13 Python, 47 browser tests (axe accessibility in EN and AR), all passing. The browser suite also passes against the production build.
- **AI cost: 0.** No language model, no paid API. The shift agent is a deterministic orchestrator with an exact solver.

## Product facts

- **Modules:**
  - control tower;
  - reconciliation (three truths);
  - order exposure;
  - risk ranking (model);
  - verification plan (CP-SAT);
  - shift agent;
  - blind-count field app;
  - exception cases with approvals;
  - reports;
  - policy lab;
  - admin.
- **6 roles,** with segregation of duties. Arabic RTL and English throughout, with real translations.
- **Stack:** Next.js 16, React 19, TypeScript, PostgreSQL 17 / Prisma, Python FastAPI, OR-Tools CP-SAT, scikit-learn, CatBoost.
- **Footprint:** runs entirely on one 8 GB laptop. Client JavaScript for all routes together is 262 KB gzipped. Production pages render in 13–60 ms (control tower 276 ms on a cold first request).

## FLOW's case and targets (from the Challenge 3 brief, not TALAFI results)

- **A-1187 at DC 407, Mon 16 Nov 09:15:** ERP **120**, WMS **64**, shelf **18**; an order for **40** ships **22** short.
- **Gaps explained:** shelf vs WMS **46** = 30 unrecorded damage + 16 picking error; WMS vs ERP **56** = 48 double posting + 8 posting delay. Found **12 days** after the first split (4 Nov).
- **Six months (Jun–Nov 2026, anonymized):** 1,015 discrepancies, 632 adjustments, 785 oversold lines. Unrecorded damage and picking error cause **332 of 632** adjustments (53%).
- **KPI targets (baselines illustrative):** accuracy 96.8% → ≥ 99.5%; oversold lines 149 → < 40 a month; adjustment index 118 → < 50; time to resolve 6.5 → ≤ 2 days.

## Pilot ask

One zone, read-only CSV exports, 4–6 weeks in shadow mode, with counts recorded alongside the book quantity and a fixed random-audit share. Measured against FLOW's four KPI targets above, from our own shadow-mode baseline. We do not claim we will reach them.

## Limits to state if asked

- All figures are synthetic.
- The agent's gain comes from **one** scenario, not a statistical evaluation.
- The policy order could change on real stock behaviour.
- No production deployment or penetration test. The public link (https://talafi-demo.netlify.app) is a synthetic demo with no model service: there, plans use the fallback solver (42 of 50; agent 32 → 37 of 51).
- No offline sync for floor phones.
- No LLM copilot.
- Source acknowledgment is simulated.
- Export latency between ERP and WMS limits freshness. Mitigations are in the Arabic PDF, page 8.
