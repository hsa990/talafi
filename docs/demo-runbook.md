# Demo runbook

> Start with [DEMO_GUIDE.md](../DEMO_GUIDE.md): it covers preparation (`npm start`, `npm run demo:check`), the flagship scenario and backup scenarios. This page keeps the full five-minute product walk-through.

## Before the room (within the hour)

```bash
npm run dev
```

```bash
npm run demo:reset
```

The reset rebuilds only the synthetic demo tenant. Business time becomes **08:00, 11 Dec** and then advances in real time. A demo started hours after a reset shows later times and fewer upcoming picks.

Checklist:
- http://localhost:3000/demo loads.
- The badge reads *Synthetic demo data / بيانات تجريبية*.
- `curl -s http://127.0.0.1:8008/health` returns ok.
- Optional, for a ready-made shift-agent moment: `cd apps/web && node scripts/scenario-disruption.mjs`. This approves the morning plan, submits two counts, defers one and imports the urgent order. `/agent` then gives the documented figures: 38 → 41 lines protected, all three urgent lines included. Skip it if you will do the live path below. It approves a morning plan, so reset again before the live path.
- Fallback if the laptop fails: `artifacts/screenshots/` holds every step in EN and AR (`index.json` lists them). The saved lab run needs no live computation.

Sign in from `/demo` by picking a role. Each role is a separate seeded user, which is how segregation of duties is shown.

| Person | Role | Use for |
|---|---|---|
| Faisal Al-Qahtani | Operations manager | Control tower, reports, lab |
| Noura Al-Harbi | Inventory controller | Reconciliation, plan proposal, cases |
| Khalid Al-Otaibi | Supervisor | Approvals |
| Omar Al-Zahrani | Floor operator (reach truck) | Phone: blind counts |
| Client A viewer | Client viewer | Own orders only, no ERP/WMS figures |
| Lina Al-Mutairi | Tenant admin | Rules and audit; cannot approve |

## Five-minute path

| Time | Where | Say / do | Expected on screen |
|---|---|---|---|
| 0:00–0:40 | `/control-tower` (manager) | The problem: ERP, WMS and the shelf disagree, and orders pay for it | "30 of 57 open order lines need evidence before they are picked", 9 units confirmed short |
| 0:40–1:30 | `/reconciliation` (controller) → open SKU-70015 | Three truths, no zero for unknown | ERP 15 · WMS 12 · shelf 10 (scenario A). Filter "Needs attention". Import drawer shows the rejected ERP row |
| | `/orders` | Exposure per line, stock promised once | SO-10081 short 3 because SO-10080 claims the shared stock (scenario G) |
| 1:30–2:30 | `/predict` | A ranking, honestly labelled | Model score beside "Differed in testing"; synthetic banner; model card |
| | `/priority` → Rules, all zones, 180 min → Propose | The solver, not a guess | CP-SAT optimal: **42 of 50 lines** in 180 min; largest-gap baseline about **19–20** (it shifts as the business clock moves deadlines). Live aisle M-03-01 excluded for safety |
| | Switch to supervisor → Approve | Proposer cannot approve own plan | "Count tasks assigned" |
| 2:30–3:25 | Phone width, operator `/field` | Blind count: no expected number anywhere | Tick both safety checks → enter count → "Count recorded". The solver decides who gets which count. Any case under count names the operator, so sign in as that person (Omar or Saeed) from `/demo` |
| | Controller → `/exceptions` → EX for SKU-70015 | Triage → Investigating → draft ERP −5 and WMS −2 → submit | Supervisor approves with a reason. Drafter's own approve is blocked |
| | Export instructions → *Simulate source acknowledgment* | The ERP is not written to | Proposals show "Posted by source · Simulated" → controller confirms re-verified. Resolve is blocked while order lines are still short; "Resolve with remaining shortage" is offered |
| 3:25–4:10 | Controller → `/reconciliation` → Import → Orders → `orders_urgent_2026-12-11.csv` → Import. Then `/agent` → **Run shift agent** | The shift changed after the plan was approved. The agent reacts, but a supervisor decides | Steps appear one by one. It compares carrying on, free minutes only, and a re-plan of unstarted counts. Urgent lines SO-30001 and SO-30002 appear among the lines gained; any line given up is listed in red. **Waiting for a supervisor**. Then supervisor `/priority`: the mid-shift notice shows kept, moved, cancelled and added counts → Approve. Exact numbers depend on what was counted live; the prepared scenario gives 38 → 41 |
| 4:10–4:35 | `/lab` (manager) | Same minutes, 20 seeds | Short lines 4.9 → 3.2 with order-aware rules. **The model is not significantly better than the rules: −0.15 [−0.31, 0.01]**, so rules are the default |
| 4:35–4:55 | `/insights` | KPIs with n and method, and the pilot ask | Oversold lines by cause certainty; "Not measured" where data is missing |

## 60–90 second version

Control tower → reconciliation row SKU-70015 → priority (propose 180 min) → phone blind count → shift agent (prepared scenario: 38 → 41 lines) → lab conclusion.

## Deep links

`/control-tower` · `/reconciliation` · `/orders` · `/predict` · `/priority` · `/agent` · `/exceptions` · `/field` · `/insights` · `/lab` · `/admin`. Switch language with the العربية / English toggle.

## If something fails

| Symptom | Action |
|---|---|
| Intelligence service down | Planner shows "fallback" and solves in TypeScript. Say so: this is the designed degraded mode. Lab shows the saved run |
| Odd times or no upcoming picks | Clock drifted: `npm run demo:reset` |
| Port 3000 busy | `npm run dev` reuses running services; otherwise stop the other process |
| A case shows "Count assigned" | Its Next step panel names the operator, location and due time. Count as that operator, or as supervisor choose *Unassign* to send it back to triage |
| Someone imports one new export | Reconciliation keeps the matching pair and shows "A newer export is waiting for its pair". No case flood. Import the matching file to move on |
| Shift agent says "No change needed" | True when no option protects more lines than the counts already assigned. Import the urgent order or defer a count first, then run it again |
| Supervisor approval says the re-plan is stale | A count it would change was started after it was proposed. Run the shift agent again; this is the safety check working |
| Anything else | Switch to `artifacts/screenshots/` (13-shift-agent and 14-plan-replan show the agent) |
