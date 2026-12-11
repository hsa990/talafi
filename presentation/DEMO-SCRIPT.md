# TALAFI live demo script (2 minutes, slide 5)

The demo fills 1:30 to 3:30 of the 5-minute pitch. It has five stops of 20 to 30 seconds each. Everything on screen is synthetic and labelled *Synthetic demo data / بيانات تجريبية*.

Full runbook and every failure mode: [`DEMO_GUIDE.md`](../DEMO_GUIDE.md). This page is the stage version only.

## 30 minutes before

1. `npm start` (production build). In a second terminal: `npm run demo:check`. The last line must read `All checks passed. Ready to demo.`
2. Right before going on stage, prepare the disruption (the fast path):

   ```bash
   cd apps/web && node scripts/scenario-disruption.mjs
   ```

   As the real roles, the script approves the morning plan, submits two counts, defers one count for safety and imports the urgent order. It stops before the agent.
3. Open three browser windows, each signed in from `/demo`:
   - A: **Noura Al-Harbi**, inventory controller, on `/control-tower`;
   - B: **Khalid Al-Otaibi**, supervisor, on `/priority`;
   - C: **Omar Al-Zahrani**, floor operator, on `/field` at phone width (390 px).
4. Zoom 100 %, notifications off, laptop on power. Keep the backup slides (11 to 14) one click away.

Because the disruption script already approved the morning plan, stop 3 shows the approved plan and its numbers. You do not need to click Propose live.

## The five stops

| Time | Window and page | Do | Say (one or two sentences) |
| --- | --- | --- | --- |
| 1:30 | A `/control-tower` | Point at the summary bar | "Eight o'clock. Thirty of fifty-seven open lines need evidence before pick, and nine units are confirmed short. Each row says why." |
| 1:50 | A `/reconciliation` | Open SKU-70015 | "Your example: ERP 15, WMS 12, shelf 10. We show all three and label the gap. If a figure is missing, it says Not counted, never zero." |
| 2:15 | B `/priority` | Point at the plan card and the timeline | "With 180 counting minutes and the same two operators, the exact solver protects 42 of 50 lines. Counting the biggest gaps first protects 19. The plan only reaches the floor after a different person approves it." |
| 2:40 | C `/field` | Open a task, tick both safety checks | "The operator never sees the expected quantity. The count stays locked until the safety checks are ticked, and deferring for safety is one tap with no penalty." |
| 3:00 | A `/agent`, then B `/priority` | Click **Run shift agent**. Point at *Order lines protected*. Switch to B and click **Approve** | "Mid-shift, a count was deferred and an urgent order arrived. Carrying on protects 38 of 52, free minutes alone 39, the re-plan 41 with all three urgent lines, and it shows the one line it gives up. The agent cannot approve. Khalid does." |
| 3:30 | Back to slides | Slide 6 | Continue with the slide 6 notes. |

### What to point at on `/agent`

- The notice *Since the morning plan was approved: the shift has changed*.
- The steps in order: read changes, pair exports, reconcile (reused), exposure, top-up option 39, re-plan option 41, Decision, Propose draft, Stop and hand to a supervisor.
- **Order lines protected**: 38, 39, **41 of 52**; SO-30001 and SO-30002 in green; one line given up in red.
- On B `/priority`: the mid-shift notice reads kept 18, moved 2, cancelled 2, added 4.

### Optional proof, only if time allows (about 10 seconds)

In window A, try to approve the draft. The request is refused because the proposer cannot approve.

## If something fails

| What happens | Do | Say |
| --- | --- | --- |
| The intelligence service is down, so the screen shows `fallback` / `GREEDY_TS` | Carry on | "This is the designed fallback: the TypeScript solver takes over and says so." Quote **42 of 50** and **32 to 37 of 51**. Never quote 38 to 41 in this mode. |
| *No change needed* on `/agent` | Run `node scripts/scenario-disruption.mjs` again, or skip to the backup slide 14 | "The agent only proposes a change when it protects at least one more line." |
| *The re-plan is stale* on Approve | Click **Run shift agent** again | "A count it would change has started, so the approval is refused. That is the safety check working." |
| Odd times or no upcoming picks | `npm run demo:reset`, then the disruption script | No comment needed |
| The local app will not start | Open https://talafi-demo.netlify.app/demo | Quote the fallback figures: **42 of 50** and **32 to 37 of 51**. |
| Nothing works | Backup slides 11 to 14 | "Same screens, captured from the same build." |

## After the pitch

```bash
npm run demo:reset
```
