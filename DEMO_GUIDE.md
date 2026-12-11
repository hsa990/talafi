# TALAFI demo guide

Everything shown is **synthetic** and labelled on every page (*Synthetic demo data / بيانات تجريبية*). Nothing in the demo needs the internet, an API key or a paid service.

The centrepiece is the **shift agent**. The morning count plan stops being right when the shift changes. The agent re-plans with an exact solver and proposes the result, and a supervisor approves it. The agent cannot approve.

## 1. Before the room (30 minutes before)

Run the production build. It is faster than dev mode and never compiles a page mid-demo.

```bash
npm start
```

Then, in a second terminal:

```bash
npm run demo:check
```

`demo:check` takes about 30 seconds and rehearses the whole story against the running app. It measures and prints each step; it does not assert fixed figures:
- health;
- all 7 demo accounts sign in;
- every role's pages render;
- the morning plan from a clean reset;
- scenario I plus the shift agent, twice, each from a clean reset.

It then **leaves a clean reset**: business time 08:00, nothing proposed. The last line must read `All checks passed. Ready to demo.`

What a passing run printed on 2026-12-11, production build, commit `a548f65`:

```
✓ health: ok · database ok · demo tenant present · intelligence ready · planner cpsat
✓ 42 of 50 order lines protected in 180 min · solver CPSAT (OPTIMAL) · largest-gap baseline 19
✓ run 1: PROPOSED: 38 → 41 of 52 lines · choice REPLAN · solver CPSAT · urgent lines gained 3 · lines given up 1
✓ run 2: … identical    ✓ run 3: … identical    ✓ repeatable: 38->41
```

Checklist:
- [ ] `demo:check` passed within the last 30 minutes. The business clock advances in real time after a reset.
- [ ] Browser at http://localhost:3000/demo, zoom 100%. On a wall screen at 1800px or wider, the interface scales up automatically.
- [ ] A second browser profile or window ready for the supervisor. Each role is a separate seeded person, which is how segregation of duties is shown.
- [ ] `artifacts/screenshots/` open in Finder as the last-resort fallback.
- [ ] Laptop on power, notifications off, Wi-Fi optional.

## 2. Demo accounts

Sign in from `/demo` by picking a person. There are no passwords: demo sign-in exists only when `DEMO_MODE=true`, and only into the synthetic tenant.

| Person | Role | Use for |
|---|---|---|
| Faisal Al-Qahtani | Operations manager | Control tower, reports, lab |
| Noura Al-Harbi | Inventory controller | Reconciliation, imports, running the shift agent |
| Khalid Al-Otaibi | Supervisor | Approving plans and corrections |
| Omar Al-Zahrani | Floor operator (reach truck) | Phone: blind counts |
| Saeed Al-Ghamdi | Floor operator | Second counter |
| Client A viewer | Client viewer | Own orders only, no ERP or WMS figures |
| Lina Al-Mutairi | Tenant admin | Rules and audit; cannot approve anything |

## 3. The controlled scenario: "the shift changed" (about 3 minutes)

| Element | What the audience sees |
|---|---|
| Realistic problem | At 08:00 the approved plan protects 38 order lines. Then a forklift blocks an aisle, so one count is deferred for safety, and an urgent three-line order arrives. The morning plan does not know either fact. |
| Meaningful interaction | Real people in real roles: operators count and defer, the controller imports the order and runs the agent, and the supervisor reviews and approves. |
| Actual technical execution | The agent calls TALAFI's own permissioned tools: read changes, pair exports, reconcile, measure exposure. It then solves two options with OR-Tools CP-SAT, top-up and re-plan, and every step is stored with its timing. |
| Verified outcome | The draft plan, with kept, moved, cancelled and added counts, is visible on `/priority` and approved by a different person. A re-plan is refused as stale if a count it would change has started. |
| Measurable value | **38 → 41 of 52 order lines protected, with the same people and minutes.** All 3 urgent lines are included, and the 1 line given up is listed in red. |

### Fast path (prepared set-up, recommended on stage)

1. Before going on, prepare the disruption. In a terminal:

   ```bash
   cd apps/web && node scripts/scenario-disruption.mjs
   ```

   As the real roles, this approves the morning plan, submits two counts, defers one for safety and imports the urgent order. It stops before the agent.
2. On stage, sign in as the controller and open `/agent`. The notice reads *Since the morning plan was approved: the shift has changed*, with the deferred and submitted counts and the imported file.
3. Click **Run shift agent**. Narrate the steps as they appear:
   - what changed;
   - exports paired;
   - reconciliation reused;
   - exposure;
   - top-up option: 39 lines;
   - re-plan option: 41 lines;
   - **Decision**: propose the re-plan;
   - **Propose draft**;
   - **Stop and hand to a supervisor**.
4. Point at **Order lines protected**:
   - carry on unchanged: 38;
   - free minutes only: 39;
   - re-plan: **41 of 52**;
   - urgent lines SO-30001 and SO-30002 in green;
   - one line given up in red.
5. Switch to the supervisor and open `/priority`. The mid-shift notice shows kept 18, moved 2, cancelled 2 and added 4. Click **Approve**.
6. Optional proof: sign in as the controller and try to approve. The approval is refused, because the proposer cannot approve.

### Live path (everything clicked by hand, about 4 minutes)

1. As the controller, open `/priority` and click **Propose** (Rules, all zones, 180 min). The plan protects 42 of 50 lines, against 19–20 for the largest-gap baseline.
2. As the supervisor, approve the plan.
3. As Omar, at phone width on `/field`, tick both safety checks and record a count. On his second task, choose **Defer for safety**.
4. As the controller, open `/reconciliation`, then **Import** → Orders → `orders_urgent_2026-12-11.csv`.
5. Continue from step 2 of the fast path. The exact numbers depend on what was counted live. The fast path is the one that reproduces 38 → 41.

## 4. Five-minute pitch path

The full product walk-through (control tower → three truths → exposure → prediction → plan → blind count → case → shift agent → lab) stays in [docs/demo-runbook.md](docs/demo-runbook.md), with the expected screen at each step. The 60–90 second version is:
- control tower;
- SKU-70015 three truths;
- propose the 180-minute plan;
- phone blind count;
- shift agent (38 → 41);
- lab conclusion.

## 5. Backup scenarios

| Failure | What happens | What to do and say |
|---|---|---|
| **No internet** | Nothing changes. TALAFI makes no external calls: fonts are local, there is no LLM, and the database and model run on the laptop | Carry on |
| **Intelligence service down** (Python or model) | Health shows `degraded`; planning and the agent switch to the TypeScript solver, labelled `GREEDY_TS` and "fallback" on screen. Prediction refresh returns a clear 503; saved scores still show | Say so: this is the designed degraded mode. Measured fallback figures: morning plan **42 of 50** in 175 min; agent **32 → 37 of 51**, 3 urgent lines, 3 given up, identical on 3 clean runs. Do not quote 38 → 41 in this mode |
| **Intelligence service hung** | The readiness probe times out at 1.5 s and calls go straight to the fallback. Measured: plan in 1.6 s instead of a 12 s wait | As above |
| **Rate limit** (`Too many requests. Try again in N s.`) | Per-user limits, for example 10 agent runs or plans a minute | Wait the stated seconds, or sign in as another planner role (supervisor) |
| **"The shift agent is already running"** | One run per tenant. A run cut off by a restart is closed automatically as interrupted on the next run | Click again after it finishes |
| **"No change needed"** | True when no option beats the counts already assigned | Run the scenario script first, or defer a count or import the urgent order |
| **Approval says the re-plan is stale** | A count it would change was started after the proposal: the safety check working | Run the agent again |
| **Odd times, no upcoming picks** | The business clock drifted since the reset | `npm run demo:reset` (or `npm run demo:check`) |
| **Database down** | Health returns `down` (HTTP 503); pages error | Ctrl+C, then `npm start` again; the database restarts with its data |
| **Production build problem** | — | `npm run dev` (dev mode, same data) and continue |
| **Laptop works but its app won't start** | — | The public demo: https://talafi-demo.netlify.app/demo. It runs on the fallback solver, so quote **42 of 50** and **32 → 37 of 51** there. To start from 08:00, reset it (`DEPLOYMENT.md`, Netlify) |
| **Laptop unusable** | — | Screenshots: `artifacts/screenshots/` (30 images, EN and AR; `13-shift-agent-*` and `14-plan-replan-en-1440.png` show the agent), the Arabic overview `docs/solution-ar/talafi-solution-ar.pdf`, and `PRESENTATION_FACTS.md` |

## 6. What is simulated, and what is not built

Say these out loud if asked. They are also labelled in the UI.

- **Simulated:** source-system acknowledgment of a correction (*Simulate source acknowledgment*, shown as "Simulated"). TALAFI never writes to an ERP or WMS.
- **Synthetic:** all data, the model's training worlds and the policy-lab results.
- **Not built:**
  - a language-model copilot (no key or budget was approved; the shift agent uses no LLM);
  - camera scanning;
  - offline sync for floor phones;
  - a production deployment (the public link https://talafi-demo.netlify.app is a synthetic demo without the model service);
  - a penetration test.

## 7. After the demo

```bash
npm run demo:reset
```
