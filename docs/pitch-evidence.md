# Five-minute pitch: evidence summary

Every figure below comes from a persisted artifact or a run of this repository on 2026-12-11. All of it is synthetic.

| Claim to make | Evidence | Where |
|---|---|---|
| Records and shelf disagree, and orders inherit it | Demo morning: 30 of 57 lines due within 48 hours need evidence; 9 units confirmed short | `/control-tower`, screenshot 01 |
| We show three truths and never invent zeros | SKU-70015: ERP 15 · WMS 12 · shelf 10; unknown shown as "Not counted" | `/reconciliation`, screenshot 02 |
| Stock is promised once | SO-10081 short 3 because SO-10080 claims the shared units | `/orders`, screenshot 03 |
| Counting minutes go where orders are | 180 min: 42 of 50 lines (CP-SAT optimal) vs 19–20 for largest-gap first (depends on the business minute the plan is made). 60 min: 24 vs 7 | `/priority`, screenshot 05 |
| The plan keeps up with the shift | After a safety deferral and an urgent order, the shift agent's re-plan protects 41 of 52 lines vs 38 if nothing changes, all 3 urgent lines included, 1 line given up and shown. A supervisor approves; the agent cannot | `/agent`, screenshots 13–14, `docs/agent.md` |
| Safe by construction | Live aisle without a window never scheduled; reach-truck qualification; safety checks gate the count | scenario F, screenshot 07 |
| Blind is really blind | No expected quantity in API or HTML for operators; tested | `tests/e2e/security.spec.ts` |
| People decide | Drafter cannot approve (DB constraint + API test); admin cannot approve | `tests/e2e/security.spec.ts` |
| It works over equal labour (simulation, 20 seeds) | Short lines 4.9 → 3.2 per 14 days; beats largest gap −1.65 [−2.32, −0.98], ABC −0.80 [−1.28, −0.32] | `/lab`, `docs/evaluation.md` |
| We are honest about AI | Model ranks better (PR-AUC 0.442 vs 0.292) but does not significantly cut short lines (−0.15 [−0.31, 0.01]); rules are default | `/lab`, `/predict` |

**Pilot ask:** one zone, read-only CSVs, 4–6 weeks of shadow mode, counts recorded with the book quantity and a fixed random-audit allowance.

Hypotheses to test, not results:
- FLOW's targets from the Challenge 3 brief (baselines illustrative): inventory accuracy 96.8% → ≥ 99.5%; oversold lines 149 → < 40 a month; adjustment value index 118 → < 50; time to resolve 6.5 → ≤ 2 days.
- These are FLOW's targets, not TALAFI results. The pilot measures against them from a shadow-mode baseline.

## Two-minute Q&A

- **Is any of this FLOW data?** No. It is all synthetic and labelled on every page.
- **What does the AI add today?** In simulation it finds more discrepancies before pick in the damage, misplaced and low-signal regimes (for example +1.8 [0.47, 3.13] when stock is misplaced). It does not significantly reduce short order lines, so it is optional and the rules are the default.
- **What if your Python service dies?** Import, reconciliation, exposure, cases, field work and planning keep working. The planner switches to its TypeScript solver and says so on screen.
- **Do you write to our ERP or WMS?** Never. Corrections export as instructions. The case closes only after your next snapshot agrees.
- **How long to start?** The CSV templates are in `docs/templates/`. Setup is one command on a laptop, so a shadow pilot needs exports, not integration work.
- **Is the shift agent an LLM?** No. It is a deterministic orchestrator: permissioned tools, an exact solver and a fixed decision rule, with every step stored. No paid API, and nothing leaves the site. The tool registry could later be exposed over MCP with the same permissions.
- **What is not built?** A language-model copilot, camera scanning, offline sync and a production deployment (the public demo link is synthetic and runs without the model service). See `docs/status.md`.
