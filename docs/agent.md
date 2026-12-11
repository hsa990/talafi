# Shift agent: mid-shift re-planning

The shift agent is TALAFI's flagship innovation. When the shift changes after the morning plan is approved (a count is deferred for safety, an urgent order arrives, counts reveal a gap), it does four things:

1. It reads what changed.
2. It runs TALAFI's own tools.
3. It compares two ways to use the remaining count minutes with an exact optimiser.
4. It proposes the better one, with measured numbers, and stops for a supervisor to approve.

Judges can run it from the **Shift agent** page (`/agent`). Every step, decision and number on that page is read back from the database.

All figures here come from the synthetic demo tenant. They show the mechanism working, not field performance.

## Why this, and not something more fashionable

The challenge is to protect customer order lines with limited counting labour. The morning plan is the best use of that labour at 08:00, but the shift does not stay the way it was at 08:00. A conventional system, or a team with a dashboard, keeps executing the stale plan, so new urgent orders go unverified and the minutes freed by a deferral are wasted.

Each candidate below was compared against a simpler alternative. Research notes and sources are at the end.

| Candidate | Solves the challenge? | Simpler alternative | Effort | Security | Running cost | Reliability | Judging impact | Decision |
|---|---|---|---|---|---|---|---|---|
| **Event-aware re-planning agent with CP-SAT, commitments and human approval** | Directly: decides which order lines get verified stock for the rest of the shift | Keep the morning plan, or press "plan again" and replace everything | Medium (done) | Same role checks as the user; proposes only | None (local solver) | Deterministic; TypeScript fallback when Python is down | High: a live before-and-after on screen | **Built** |
| LLM copilot choosing tools | Indirectly: the same actions, chosen by a model | The fixed playbook below | Medium | Prompt injection through imported text; confidential data would leave the site | Paid API | Non-deterministic | Medium | **Not built**: no approved key or budget, and a model adds no decision the rules cannot make here. The tool registry is ready for one later, with the same permissions. |
| MCP server over the same tool registry | Lets an outside AI client operate TALAFI | The existing REST API | Low to medium | Adds an OAuth surface (MCP 2026-07-28 authorization) | None | Good | Low in a 5-minute demo: judges cannot see it without setting up a client | **Next step** |
| A2A (agent-to-agent) | No: there is no partner agent (WMS, ERP or carrier) to talk to | — | — | — | — | — | Low | No |
| Camera or voice counting on the floor | Speeds up counts | Number entry (current) | High | Camera data on devices | Device and model | Arabic speech recognition and lighting risk | Medium | No (time) |
| RAG or knowledge graph over SOPs | Answers "what do I do?" questions | Case history and rules shown in the app | Medium | Risk of invented guidance | Embeddings | No SOP corpus exists | Low | No |
| Digital twin | Tests policies safely | — | — | — | — | — | — | **Already exists**: the policy lab simulates a synthetic warehouse with common random numbers |
| Streaming platform (Kafka or similar) | Moves events | Signals derived from the database (current) | High | More infrastructure | Running service | More moving parts | Low | No: overkill at one site |
| Offline queue for floor phones | Poor Wi-Fi in aisles | Online only (current) | Medium | Local storage on devices | None | High value | Medium | Recommended next |

Why the re-planning agent is hard to copy convincingly:

- **It reasons over commitments.** Counts in progress are fixed. Each operator's new work starts after their committed minutes (`availableFromMin`). Minutes already spent on submitted counts are gone, and a deferral frees its minutes. Positions deferred for safety are not sent back out in the same shift.
- **It weighs coverage against disruption.** The objective is lexicographic in both solvers: covered order lines first, then keeping each count with the operator who already holds it, then fewer minutes. Earlier research warns that event-driven rescheduling makes schedules unstable. The stability tier is the answer to that: in the demo it cut operator changes from 6 to 1 at the same coverage.
- **It is safe to approve.** A re-plan stores the counts it would change. If any of them has started or moved by the time a supervisor approves, approval is refused (`PLAN_STALE`) and the agent must run again. Approval applies kept, moved, cancelled and added counts in one transaction. A case that was waiting only on a cancelled count goes back to triage, with the reason in its history.
- **It is checked twice.** Every solver result goes through `validateResult`, which now also rejects work scheduled inside committed time (`COMMITTED_TIME`). During development this check caught a CP-SAT service still running old code: TALAFI rejected the bad schedule and fell back to the TypeScript solver instead of proposing it.

## Architecture

```
Shift agent page (/agent) ──POST /api/v1/agent/runs──► runShiftAgent(actor)
        ▲   polls GET /api/v1/agent while it runs           │  acts with the caller's role
        │                                                   ▼
        │   AgentRun / AgentStep rows ◄── Recorder.call(tool): role check → input schema → run → output schema → step row → audit
        │                                                   │
        │          tools (lib/server/agent/tools.ts), each wrapping an existing service:
        │            read_shift_signals      READ     deferrals, submitted counts, mismatches, imports, open counts
        │            check_source_pairing    READ     latestBatches (ERP/WMS snapshots with the same cutoff)
        │            run_reconciliation      ANALYSE  runReconciliation; controller and supervisor only
        │            measure_order_exposure  READ     getExposure
        │            solve_plan_option       ANALYSE  computePlan(mode TOP_UP | REPLAN): CP-SAT, else TS solver; saves nothing
        │            propose_plan            PROPOSE  savePlan → DRAFT verification plan linked to the run
        │                                                   │
        │          decision rule chooseOption (pure, tested)│
        └──────────── supervisor approves on /priority ◄────┘  approvePlan: stale check, apply changes, audit
```

- **Playbook.** Read signals → check pairing → reconcile → measure exposure → solve TOP_UP → solve REPLAN → decide → propose → hand off.
- **Decision rule** (`chooseOption`):
  - If neither option protects more lines than carrying on unchanged, nothing is proposed (status `NO_ACTION`).
  - The agent proposes the re-plan only if it protects at least `REPLAN_MIN_GAIN` (1) more line than the top-up.
  - Otherwise it proposes the top-up, which changes no assigned count.
- **Roles.** The agent runs as the person who started it. A manager may not reconcile, so for a manager that step is recorded as **Not permitted** and the run continues on the latest reconciliation.
- **No delegation of decisions.** The registry has no tool to approve a plan, submit or change a count, draft or approve a correction, export, adjust inventory or close a case. A test asserts this. Because the plan's proposer is the person who ran the agent, segregation still applies: a controller runs it and a supervisor approves.
- **Audit.** `AGENT_RUN_STARTED`, `AGENT_TOOL_CALL` (for every ANALYSE or PROPOSE call) and `AGENT_RUN_FINISHED`, plus the usual `PLAN_PROPOSED` and `PLAN_APPROVED`. Each count a re-plan cancels gets a `TASK_CANCELLED_BY_REPLAN` event.
- **Determinism.** CP-SAT now uses one search worker for problems up to 400 candidate counts, so the same inputs give the same schedule. A supervisor reviewing a plan and a judge re-running the demo both see the same thing.
- **Works without Python.** With the intelligence service down, both options are solved by the TypeScript solver. The integration suite runs this way.
- **Clocks.** The demo runs a business clock (08:00 at reset). Database-managed timestamps are wall-clock; `asWallClock` converts between the two. Outside the demo the two clocks are the same.

Code:
- `lib/server/agent/tools.ts`, `lib/server/agent/run.ts`
- `computePlan`, `savePlan`, the `TOP_UP`/`REPLAN` modes and the REPLAN approval path in `lib/server/services/planner.ts`
- `availableFromMin` and `preferredWorkerId` in `lib/domain/planner.ts` and `services/intelligence/app/optimizer/cpsat.py`
- UI in `components/pages/agent.tsx`, plus the mid-shift notice on the plan page.

## Measured demonstration (scenario I)

**Set-up** (`apps/web/scripts/scenario-disruption.mjs`, over HTTP as each real role, after `npm run demo:reset`):

1. The controller proposes the morning plan (CP-SAT) and the supervisor approves it.
2. Each operator submits their first count. Omar defers his second one ("Forklift working in the aisle").
3. The controller imports an urgent order file (`fixtures/demo/orders_urgent_2026-12-11.csv`, synthetic) with three lines picking at 10:00 and 10:30.
4. The controller runs the shift agent.

**Result** (live app, OR-Tools CP-SAT for both options; identical on two consecutive resets on 2026-12-11):

| Option | Order lines protected (of 52 in scope) | Urgent lines protected (of 3) | Changes to assigned counts |
|---|---|---|---|
| Carry on unchanged (conventional baseline) | **38** | 0 | — |
| Use free minutes only (9 free minutes) | 39 | not measured | none |
| **Re-plan unstarted counts (proposed)** | **41** | **3** (SO-30001/1, SO-30001/2, SO-30002/1) | 18 kept, 2 moved, 2 cancelled, 4 added |

- The re-plan also protects SO-20017/2.
- It gives up one line, SO-20006/1, which the morning plan would have protected. The page lists this line in red, and the supervisor sees the change counts before approving.
- Net gain: +3 order lines over carrying on unchanged.
- The run makes 7 tool calls and records 2 decisions. Both CP-SAT solves finish in about 0.1 to 0.6 s on the 8 GB development machine. The whole run takes about one second.
- "Protected" means every shelf position the line needs is scheduled to be blind-counted before its pick time. It is not a guarantee that the stock is there; a count can still reveal a shortage.

**Automated checks:**
- `tests/integration/agent.test.ts` (6, intelligence service down): the scenario end to end; every step recorded; the audit trail; the controller cannot approve; changes applied as shown; the count in progress untouched; no operator double-booked; `PLAN_STALE` when a count starts before approval; the manager's blocked reconciliation step; registry boundaries.
- `tests/unit/planner.test.ts` (2 new): committed minutes and the `COMMITTED_TIME` rejection; the stability preference and when it yields.
- `services/intelligence/tests/test_intelligence.py` (2 new): the same for CP-SAT, and that the same input gives the same schedule.
- `tests/e2e/ui-screens.spec.ts`: a controller runs the agent from the page; steps and decision visible; the plan is still a draft; axe clean.
- `tests/e2e/ui.spec.ts`: `/agent` in English and Arabic.
- `tests/e2e/security.spec.ts`: operators and client viewers get 403; cross-site runs are refused.

## Limitations (stated plainly)

- **No language model.** The agent is a deterministic orchestrator with fixed rules. It earns the name "agent" by perceiving, deciding and acting through permissioned tools, not by generating text.
- **A person starts it.** Signals are shown live on the page, but a run is never started in the background. A proposal needs an accountable person, and the proposer cannot approve.
- **The decision rule counts lines.** It does not weigh them by customer priority or value; the solver's line weights use uncertainty. The fixed threshold of one line is a policy choice, not a learned one.
- **The time model is simple.** Counts in progress are assumed to take their planned minutes from now. Elapsed time inside a count is not subtracted.
- **Moved operators are not notified.** An operator whose count moves sees it on their task list at the next refresh; there is no push notification.
- **Pre-existing importer gap.** Importing an order number that already exists skips it but still reports the file as accepted. This surfaced while building the scenario (the first fixture reused SO-10090). The fixture now uses unused numbers; the importer message is not yet fixed.
- **Synthetic data only.** All numbers come from the synthetic demo tenant and are specific to scenario I.

## Research notes and sources

- **MCP.** The latest stable revision is 2026-07-28. Its authorization model deprecates dynamic client registration in favour of Client ID Metadata Documents, and it asks servers to keep tool order deterministic. An MCP server over this registry would need that OAuth flow, which is why it is a next step rather than a demo feature. Sources: [MCP authorization (latest)](https://modelcontextprotocol.io/specification/latest/basic/authorization), [MCP security guide: what's new](https://microsoft.github.io/mcp-azure-security-guide/whats-new/), [July 2026 MCP revision](https://www.descope.com/blog/post/july-2026-mcp-revision).
- **Event-driven rescheduling.** It responds quickly but tends to produce unstable schedules. Rolling-horizon CP-SAT re-solves with a time limit are a common pattern. TALAFI's commitment model and stability tier address both points. Sources: [TU Delft thesis on e-grocery fulfilment rescheduling](https://repository.tudelft.nl/file/File_ee640f28-9b97-4818-aafd-aaa900a80231?preview=1), [SOAR: real-time order allocation with OR-Tools](https://arxiv.org/pdf/2605.03842), [Proactive and reactive CP for stochastic scheduling](https://arxiv.org/pdf/2409.09107).
