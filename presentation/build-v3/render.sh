#!/bin/zsh
# Build both decks and their print variants, export PDFs from the print variants, render PNG previews.
set -e
HERE=${0:A:h}; ROOT=${HERE:h}
S=${SCRATCH:?set SCRATCH to a scratch folder with deps/node_modules, pyv and lo-profile}
SK=${PPTX_SKILL:?set PPTX_SKILL to the pptx skill folder}
export NODE_PATH=$S/deps/node_modules PPTX_APPLY_THEME="$SK/scripts/apply_theme.js"
cd $HERE
node build.js all
PRINT_DIR=$S/print node build.js all --print
for L in EN AR; do
  $S/pyv/bin/python "$SK/scripts/office/validate.py" $ROOT/TALAFI_Pitch_$L.pptx | tail -1
  soffice -env:UserInstallation=file://$S/lo-profile --headless --convert-to pdf --outdir $S/print $S/print/TALAFI_Pitch_$L.pptx >/dev/null 2>&1
  cp $S/print/TALAFI_Pitch_$L.pdf $ROOT/TALAFI_Pitch_$L.pdf
  soffice -env:UserInstallation=file://$S/lo-profile --headless --convert-to pdf --outdir $S/anim $ROOT/TALAFI_Pitch_$L.pptx >/dev/null 2>&1
done
$S/pyv/bin/python $HERE/previews.py $ROOT
