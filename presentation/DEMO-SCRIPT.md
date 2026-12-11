# TALAFI live demo script (75 seconds, scene 4)

The live demo is scene 4 of Presentation Mode (`/presentation`), from 1:35 to 2:50 of the 290-second pitch. It walks one SKU through five server steps on the synthetic demo tenant, then shows the impact. Every figure on screen comes from the server response, and the scene is labelled *Synthetic demo data / بيانات تجريبية*. Slide 4 of the decks shows the same steps if you present from PowerPoint.

Full runbook and every failure mode: [`DEMO_GUIDE.md`](../DEMO_GUIDE.md). This page is the stage version only.

## 30 minutes before

1. `npm start` (production build) or `npm run dev`. In a second terminal: `npm run demo:check`. The last line must read `All checks passed. Ready to demo.`
2. Run `npm run demo:reset` so the walkthrough starts from the seeded morning. Run it again after any rehearsal that went through scene 4 live.
3. Open `/presentation` full screen (press F). If you have a second screen, press V for the presenter view: notes, the timer with each scene's budget, and the next scene.
4. Zoom 100 %, notifications off, laptop on power. Keep `/judges` in a second tab for questions.

The deck never moves on its own. → / Space / PageDown advances one step; ← goes back; 1 to 7 jump to a scene; L switches English and Arabic and keeps your place; ? lists every key.

## The steps of scene 4

| Step | What the screen shows (from the API) | Say (one sentence) |
| --- | --- | --- |
| 1. Risk | SKU-70022 at M-06-01: ERP 20, WMS 20, shelf not counted for 42 days; model rank 12 of 86; three orders need 18 units | "ERP and WMS agree, so reconciliation sees nothing wrong, but the model ranks this position 12 of 86." |
| 2. Plan | Exact solver: 42 of 50 at-risk lines in 180 minutes, against 19 for biggest gaps first; this position is in the plan | "Same minutes, same two operators: 42 lines protected instead of 19, and this position is in the plan." |
| 3. Blind count | Omar counts 17; the expected 20 never reaches his phone | "He never sees the expected quantity. He finds 17. Now the gap is confirmed, not predicted." |
| 4. Investigate | Five known causes checked, none matches: *Unexplained*, event history requested | "No cause matches, so it says unexplained and asks for history instead of guessing." |
| 5. Correct | WMS −3 proposed by Noura Al-Harbi, approved by Khalid Al-Otaibi, sent as an instruction | "Two people, and an instruction, not a write into the WMS." |
| 6. Impact | 2 orders protected; SO-10022 still 1 unit short, client decision required | "Fixing a record does not create stock, and we say so." |

## If something fails

| What happens | Do | Say |
| --- | --- | --- |
| A step fails or the network drops | Press **M**: the scene switches to the recorded replay (captured from the same build on a fresh demo tenant), labelled *Replay · recorded* with its capture time | "This is the recorded run of the same steps." |
| The intelligence service is down | Carry on. The plan step shows the labelled TypeScript fallback | "The designed fallback takes over and says so." Quote the plan figure on screen; never quote 38 to 41 in this mode. |
| The local app will not start | Present from the PDF; slide 4 and backup slides 8 to 10 show the same screens | "Same screens, captured from the same build." |
| You need the product itself | Press **D** to jump to the product; the pill at the bottom (or **B**) returns to the same scene | No comment needed |

## Optional, for questions only

- The shift agent re-plan (backup slides 11 and 12): `cd apps/web && node scripts/scenario-disruption.mjs`, then `/agent` as Noura and approve as Khalid on `/priority`. The proposer cannot approve.
- The copilot (`/copilot`): ask "Which orders are at risk?" It answers from read-only tools and lists its sources. Without an approved key it runs in evidence mode.

## After the pitch

```bash
npm run demo:reset
```
