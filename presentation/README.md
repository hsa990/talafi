# TALAFI pitch materials

For FLOW Hackathon 2026, Challenge 3. The format is 5 minutes of pitch plus 2 minutes of questions.

## Decks (merged v3 + v4, 12 Dec 2026)

The deck merges our v3 with the team's v4 draft: v4's direct answers to the brief's five questions, with its slips corrected, plus v3's product screens, simulation and pilot ask. The previous v3 is in git commit 2688949.

The pitch runs: 1 the hook (120 / 64 / 18); 2 the true stock was 30, rebuilt from FLOW's log; 3 FLOW's data, the two causes to fix first; 4 five floor rules for Monday; 5 the 06:00 report and the first hour; 6 the weekly count list and the simulation; 7 proof, FLOW's targets and the pilot ask. That is seven pitch slides, timed to 290 seconds, an end slide (8) with the logo and a QR code for the live demo, then the two slides the organisers require: 9, "Q&A / Judging", and 10, "Up Next: Team (3)". There are no backup slides: the evidence for questions is in the judge Q&A.

| File | What it is |
| --- | --- |
| `TALAFI_Pitch_EN.pptx`, `TALAFI_Pitch_AR.pptx` | Editable decks: English, and Arabic in right-to-left with mirrored diagrams. Notes with timings on every slide |
| `TALAFI_Pitch_EN.pdf`, `TALAFI_Pitch_AR.pdf` | Print versions: every build complete, slide 4 as a six-step film strip, fonts embedded |
| `Presenter_Script_EN.md`, `Presenter_Script_AR.md` | Timed script with click cues, generated from `build-v3/script.js` (the same text as the slide notes) |
| `Judge_QA_EN.md`, `Judge_QA_AR.md` | The ten most likely judge questions, plus others, with the pitch slide to go back to where one helps |
| `DESIGN-SYSTEM.md` | The v3 design system: the rails motif, colour roles, type, grid, motion, RTL rules |
| `VISUAL-QA.md` | The three refinement passes, the hostile-judge review per slide, and what could not be verified |
| `SOURCES-v3.md` | Every figure in the decks, its source file and whether it is brief, demo, synthetic, measured or a target |
| `previews/`, `contact-sheet-en.png`, `contact-sheet-ar.png` | Every slide rendered at 1920 px, and one sheet per language |
| `assets/v3/` | Product screenshots, the previous warehouse art (no longer used), the backgrounds (`bg-*.png`) and the logo files (`mark-*.png`) |
| `build-v3/` | The generator (see below) |

**Before presenting.** Install the fonts from `fonts/`, or PowerPoint will substitute others and the layout will shift. If you cannot install them, present the PDF.

**Motion.** Slides 1 to 3 use Morph (which falls back to a fade on older PowerPoint), and the other slides fade. Parts build on your clicks. No slide advances by itself. Three builds start on their own once their slide is showing: the wordmark on slide 3, step 1 on slide 4 and the rails on slide 7. Morph has not been checked in PowerPoint yet, so play slides 1 to 3 once before the event.

**Rebuild.** Needs pptxgenjs 3, Pillow, pypdfium2 and LibreOffice:

```bash
node build-v3/art.mjs                         # warehouse art (uses Playwright from apps/web)
node build-v3/backgrounds.mjs                 # backgrounds and logo files in the site's theme
python build-v3/crops.py                      # screenshot composites
node build-v3/build.js all                    # animated decks; add --print for the print variant
node build-v3/make-docs.js                    # presenter scripts
SCRATCH=<tmp dir> PPTX_SKILL=<pptx toolkit dir> build-v3/render.sh   # build, validate, PDFs, previews
```

Edit `build-v3/script.js` for anything spoken and `build-v3/build.js` for anything on a slide. Do not edit the `.pptx` by hand.

## Other files

| File | What it is |
| --- | --- |
| `DEMO-SCRIPT.md` | The live in-app walkthrough (Presentation Mode, scene 4), with fallbacks |
| `REFERENCES.md` | Wider evidence map: what is measured, simulated, external or a hypothesis |
| `fonts/` | Manrope and IBM Plex Sans Arabic (SIL Open Font License, licence files included) |
| `assets/story/`, `build/capture-story.mjs` | Product screens captured from a fresh synthetic demo tenant for slide 4 |
| `assets/brand/`, `build/make_marks.py` | Brand mark and the demo QR code |

## Rules the decks follow

- All product figures are synthetic and labelled. Pilot targets are hypotheses. External statistics name their source and caveat (see `SOURCES-v3.md` and `REFERENCES.md`).
- No FLOW or client data, no partner logos, no invented integrations or prices.
- Brand: deep green `#102D2B`, jade `#569F8C`, sand `#F1E9D7`; Manrope and IBM Plex Sans Arabic. The signature element is the Three Truths strip (ERP, WMS, shelf).
