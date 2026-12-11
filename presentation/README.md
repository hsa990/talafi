# TALAFI pitch materials

For FLOW Hackathon 2026, Challenge 3. The format is 5 minutes of pitch plus 2 minutes of questions. The pitch is 290 seconds over 7 slides, one per scene of Presentation Mode (`/presentation` in the app): hook, drift, TALAFI, live product, validation, rollout and safety, close. Slides 8 to 22 are backup.

## Files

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

## Before presenting

1. **Install the fonts** from `fonts/` (double-click each `.ttf` on macOS, or right-click and Install on Windows). Without them PowerPoint substitutes other fonts and the layout shifts. If you cannot install fonts, present the PDF.
2. Run through `DEMO-SCRIPT.md` 30 minutes before, including `npm run demo:check`.
3. Keep the PDF open as a backup in case the deck file fails.

## Motion

The seven pitch slides fade into each other, and their parts build on your clicks, as Presentation Mode does: 12 clicks across the pitch, each build 0.4 to 0.5 seconds, so they fit inside the 290 seconds while you speak. Slide 4 builds on its own, and no slide ever advances by itself. Each slide's notes end with what its clicks show. Backup slides have no motion, so you can jump to them. The PDFs show every slide fully built.

Backgrounds are flat brand colours with a faint grid of rack positions; the hook and closing slides add the TALAFI symbol (three records converging into one decision). No gradients.

## Rebuilding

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

## Rules the decks follow

- All product figures are synthetic and labelled. Pilot targets are hypotheses. External statistics name their source and caveat (see `REFERENCES.md`).
- No FLOW or client data, no partner logos, no invented integrations or prices.
- Brand: deep green `#102D2B`, jade `#569F8C`, sand `#F1E9D7`; Manrope and IBM Plex Sans Arabic. The signature element is the Three Truths strip (ERP, WMS, shelf).
