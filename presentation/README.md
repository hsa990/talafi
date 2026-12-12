# TALAFI pitch materials

For FLOW Hackathon 2026, Challenge 3. The format is 5 minutes of pitch plus 2 minutes of questions.

## Current decks (v3, 12 Dec 2026)

There are seven pitch slides, timed to 290 seconds, and an end slide (8) for questions, with the logo and a QR code for the live demo. There are no backup slides: the evidence for questions is in the judge Q&A.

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
| `assets/v3/` | Original warehouse art, screenshot composites, the backgrounds (`bg-*.png`) and the logo files (`mark-*.png`) |
| `build-v3/` | The generator (see below) |
| `archive/v2-2026-12-12/` | Backup copy of the previous decks, PDFs and scripts |

**Before presenting.** Install the fonts from `fonts/`, or PowerPoint will substitute others and the layout will shift. If you cannot install them, present the PDF.

**Motion.** Slides 1 to 3 use Morph (which falls back to a fade on older PowerPoint), and the other slides fade. Parts build on your clicks. No slide advances by itself. Three builds start on their own once their slide is showing: the wordmark on slide 3, step 1 on slide 4 and the rails on slide 7. Morph has not been checked in PowerPoint yet, so play slides 1 to 3 once before the event.

**Rebuild.** Needs pptxgenjs 3, Pillow, pypdfium2 and LibreOffice:

```bash
node build-v3/art.mjs                         # warehouse art (uses Playwright from apps/web)
node build-v3/backgrounds.mjs                 # backgrounds and logo files in the site's theme
python build-v3/crops.py                      # screenshot composites
node build-v3/build.js all                    # animated decks; add --print for the print variant
node build-v3/make-docs.js                    # presenter scripts
SCRATCH=<tmp dir> PPTX_SKILL=<pptx skill dir> build-v3/render.sh   # build, validate, PDFs, previews
```

Edit `build-v3/script.js` for anything spoken and `build-v3/build.js` for anything on a slide. Do not edit the `.pptx` by hand.

## Previous decks (v2, superseded)

The files below are the earlier 22-slide decks, kept for reference. A copy is also in `archive/v2-2026-12-12/`.

### Files

| File | What it is |
| --- | --- |
| `TALAFI-pitch-EN.pptx` | Editable English deck, 22 slides, presenter notes with timings on every slide |
| `TALAFI-pitch-AR.pptx` | Editable Arabic deck, right-to-left layout, Saudi business Arabic, same structure and notes |
| `TALAFI-pitch-EN.pdf`, `TALAFI-pitch-AR.pdf` | PDF copies with fonts embedded. Present from these if PowerPoint is missing the fonts |
| `SCRIPT-EN.md`, `SCRIPT-AR.md` | Timed run sheet and slide-by-slide presenter notes |
| `DEMO-SCRIPT.md` | The 75-second live scene (scene 4, slide 4), with fallbacks |
| `JUDGE-QA.md` | 22 difficult judge questions with evidence-based answers, plus short Arabic answers |
| `REFERENCES.md` | Evidence map: what is measured, simulated, external or a hypothesis, and where each figure comes from |
| `assets/` | Screenshots (2× scale), crops, brand mark and QR code |
| `fonts/` | Manrope and IBM Plex Sans Arabic (SIL Open Font License, licence files included) |
| `build/` | The generator: `content.js` (all copy and notes), `build-deck.js`, `motion.js` (transitions and builds), `make_backgrounds.py` (background art), `make-scripts.js`, `prep_assets.py`, `make_marks.py` |

### Before presenting

1. **Install the fonts** from `fonts/` (double-click each `.ttf` on macOS, or right-click and Install on Windows). Without them PowerPoint substitutes other fonts and the layout shifts. If you cannot install fonts, present the PDF.
2. Run through `DEMO-SCRIPT.md` 30 minutes before, including `npm run demo:check`.
3. Keep the PDF open as a backup in case the deck file fails.

### Motion

The seven pitch slides fade into each other, and their parts build on your clicks, as Presentation Mode does: 12 clicks across the pitch, each build 0.4 to 0.5 seconds, so they fit inside the 290 seconds while you speak. Slide 4 builds on its own, and no slide ever advances by itself. Each slide's notes end with what its clicks show. Backup slides have no motion, so you can jump to them. The PDFs show every slide fully built.

Backgrounds are flat brand colours with a faint grid of rack positions; the hook and closing slides add the TALAFI symbol (three records converging into one decision). No gradients.

### Rebuilding

The decks, PDFs and scripts are generated. Edit `build/content.js`, not the `.pptx`, so the English deck, the Arabic deck and the scripts stay in step.

```bash
cd presentation/build
npm install --no-save pptxgenjs@3      # once, or point NODE_PATH at an existing install
python make_backgrounds.py             # once: writes ../assets/bg/ (needs Pillow)
node build-deck.js all                 # writes ../TALAFI-pitch-EN.pptx and ../TALAFI-pitch-AR.pptx, with motion
node make-scripts.js                   # writes ../SCRIPT-EN.md and ../SCRIPT-AR.md
```

`build-deck.js` applies the brand theme colours when `PPTX_APPLY_THEME` points at the pptx skill's `apply_theme.js`; without it the slides still render correctly, because every colour is also set directly.

The raw 2× screenshots in `assets/screens/` are not committed (they are regenerated); the crops in `assets/crops/` are. To refresh the screenshots: from `apps/web`, run `SHOT_DPR=2 SHOT_OUT=../../presentation/assets/screens node scripts/screenshots.mjs` against a running local build, then `python build/prep_assets.py`. The screenshot script resets the demo tenant before and after.

PDFs are exported with LibreOffice using the fonts in `fonts/`.

### Rules the decks follow

- All product figures are synthetic and labelled. Pilot targets are hypotheses. External statistics name their source and caveat (see `REFERENCES.md`).
- No FLOW or client data, no partner logos, no invented integrations or prices.
- Brand: deep green `#102D2B`, jade `#569F8C`, sand `#F1E9D7`; Manrope and IBM Plex Sans Arabic. The signature element is the Three Truths strip (ERP, WMS, shelf).
