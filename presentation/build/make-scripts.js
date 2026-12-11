// Writes SCRIPT-EN.md and SCRIPT-AR.md (timed script plus slide-by-slide presenter notes)
// from the same content.js the decks are built from, so script and slides never drift.
const fs = require('fs');
const path = require('path');
const CONTENT = require('./content');

// Same order as build-deck.js: 7 pitch scenes (Presentation Mode), then backup.
const ORDER = ['hook', 'drift', 'layer', 'demo', 'evidence', 'rollout', 'close',
  'b1', 'b2', 'b3', 'b4', 'agent', 'trust', 'pilot', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b12'];
const PITCH = 7;

const T = {
  en: {
    title: 'TALAFI pitch: timed script and presenter notes',
    intro: [
      'Format: 5 minutes, then 2 minutes of questions. The pitch is 290 seconds over 7 slides, one per Presentation Mode scene (/presentation); slides 8 to 22 are backup for questions or a failed demo.',
      'Generated from `presentation/build/content.js`, the same source as the decks. Edit there and run `node make-scripts.js`.',
      'Rules while speaking: every figure is from the synthetic demo warehouse or the simulation unless the slide cites an outside source. Pilot targets are hypotheses, never results.',
    ],
    timed: 'Timed run sheet',
    cols: '| Time | Slide | What must land |',
    notes: 'Slide-by-slide notes',
    pitch: 'Pitch', backup: 'Backup slides (use only when asked or when the demo fails)',
    slide: 'Slide', time: 'Time', onSlide: 'On the slide', say: 'Say',
  },
  ar: {
    title: 'عرض تلافي: النص المؤقّت وملاحظات المقدّم',
    intro: [
      'المدة: 5 دقائق، ثم دقيقتان للأسئلة. العرض 290 ثانية على 7 شرائح، شريحة لكل مشهد في وضع العرض (/presentation)، والشرائح 8 إلى 22 احتياطية للأسئلة أو لتعطل العرض الحي.',
      'هذا الملف مولَّد من `presentation/build/content.js`، المصدر نفسه للعرضين. عدّل هناك ثم شغّل `node make-scripts.js`.',
      'قواعد أثناء العرض: كل رقم من المستودع التجريبي أو المحاكاة ما لم تذكر الشريحة مصدراً خارجياً. أهداف التجربة فرضيات وليست نتائج.',
    ],
    timed: 'جدول التوقيت',
    cols: '| الوقت | الشريحة | ما يجب أن يصل |',
    notes: 'ملاحظات كل شريحة',
    pitch: 'العرض', backup: 'الشرائح الاحتياطية (عند السؤال أو تعطل العرض الحي فقط)',
    slide: 'الشريحة', time: 'الوقت', onSlide: 'على الشريحة', say: 'قل',
  },
};

function heading(c) { return c.title || c.headline || c.big || ''; }
function timing(notes) {
  const m = /^\[([^\]]+)\]/.exec(notes || '');
  return m ? m[1] : '';
}
function body(notes) { return (notes || '').replace(/^\[[^\]]+\]\s*/, '').trim(); }
function firstLine(notes) { return body(notes).split('\n').find((l) => l.trim()) || ''; }
function onSlide(c) {
  return c.sub || c.lead || c.subtitle || c.caption || '';
}

for (const lang of ['en', 'ar']) {
  const C = CONTENT[lang], t = T[lang];
  const out = [`# ${t.title}`, '', ...t.intro.map((l) => `- ${l}`), '', `## ${t.timed}`, '', t.cols, '| --- | --- | --- |'];
  ORDER.slice(0, PITCH).forEach((k, i) => {
    const c = C[k];
    out.push(`| ${timing(c.notes)} | ${i + 1}. ${heading(c).replace(/\|/g, '/')} | ${firstLine(c.notes).replace(/\|/g, '/')} |`);
  });
  out.push('', `## ${t.notes}`, '', `### ${t.pitch}`, '');
  ORDER.forEach((k, i) => {
    if (i === PITCH) out.push(`### ${t.backup}`, '');
    const c = C[k];
    out.push(`#### ${t.slide} ${i + 1}: ${heading(c)}`, '');
    const tm = timing(c.notes);
    if (tm) out.push(`**${t.time}:** ${tm}`, '');
    const os = onSlide(c);
    if (os) out.push(`**${t.onSlide}:** ${os}`, '');
    out.push(`**${t.say}:**`, '', ...body(c.notes).split('\n').filter(Boolean).map((l) => `> ${l}`), '');
  });
  const file = path.join(__dirname, '..', `SCRIPT-${lang.toUpperCase()}.md`);
  fs.writeFileSync(file, out.join('\n'));
  console.log('wrote', path.relative(process.cwd(), file));
}
