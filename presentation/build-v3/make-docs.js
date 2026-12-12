// Writes Presenter_Script_EN.md and Presenter_Script_AR.md from script.js (the same text as the slide notes).
const fs = require('fs');
const path = require('path');
const { SCRIPT, TOTAL } = require('./script');

const ROOT = path.resolve(__dirname, '..');
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const T = {
  en: {
    title: 'TALAFI pitch: presenter script (English)',
    intro: [
      `Seven primary slides, ${TOTAL} seconds (${mmss(TOTAL)}), inside the 5-minute slot with 10 seconds spare. Slide 8 says thank you and carries the logo and a QR code for the live demo. Then move to slide 9, Q&A / Judging, for the 2 minutes of questions, and finish on slide 10, Up Next: Team (3), as the organisers require. There are no backup slides: the answers are in Judge_QA_EN.md.`,
      'Bracketed lines are cues: what to click and what appears. No slide advances by itself. Three builds start on their own once their slide is showing (the wordmark on slide 3, step 1 on slide 4, the rails on slide 7), so you never wait for them.',
      'Every figure below is in `PRESENTATION_FACTS.md`, `docs/evaluation.md`, `docs/security.md` or the demo database. Do not add figures on stage.',
    ],
    table: ['Slide', 'Time', 'Starts at', 'Clicks'],
    slide: 'Slide',
    rehearse: 'Rehearsal notes',
    tips: [
      'Run `npm run demo:reset` within the hour before presenting if you plan to show the live product; the slide 4 screens are already in the deck, so the pitch does not depend on the app, the network or any external API.',
      'Slide 4 is 75 seconds for six steps: about 12 seconds a step. If you run long, drop the second sentence of steps 3 and 4.',
      'Slide 5: say "synthetic" out loud. Judges will ask; it is better that they heard it first.',
      'If the projector cannot play animations, use the PDF: every slide is complete without builds, and slide 4 shows all six steps at once.',
    ],
  },
  ar: {
    title: 'عرض تلافي: نص المقدّم (العربية)',
    intro: [
      `سبع شرائح رئيسية مدتها ${TOTAL} ثانية (${mmss(TOTAL)})، ضمن فترة الدقائق الخمس مع عشر ثوانٍ احتياطية. الشريحة 8 للشكر وتحمل الشعار ورمز QR للعرض الحي، ثم انتقل إلى الشريحة 9 (Q&A / Judging) لدقيقتي الأسئلة، واختم بالشريحة 10 (Up Next: Team (3)) كما يطلب المنظمون. لا توجد شرائح احتياطية، والإجابات في Judge_QA_AR.md.`,
      'الأسطر بين القوسين إشارات: متى تنقر وماذا يظهر. لا تنتقل أي شريحة وحدها. ثلاث حركات تبدأ تلقائيًا بعد ظهور شرائحها (الشعار في الشريحة 3، والخطوة 1 في الشريحة 4، والمسارات في الشريحة 7)، فلا تنتظرها.',
      'كل رقم أدناه موثّق في `PRESENTATION_FACTS.md` أو `docs/evaluation.md` أو `docs/security.md` أو قاعدة بيانات العرض. لا تُضف أرقامًا على المسرح.',
    ],
    table: ['الشريحة', 'المدة', 'تبدأ عند', 'النقرات'],
    slide: 'الشريحة',
    rehearse: 'ملاحظات التدريب',
    tips: [
      'شغّل `npm run demo:reset` قبل العرض بأقل من ساعة إن كنت ستعرض المنتج مباشرة؛ شاشات الشريحة 4 موجودة داخل العرض، فلا يعتمد العرض على التطبيق أو الشبكة أو أي واجهة خارجية.',
      'الشريحة 4 مدتها 75 ثانية لست خطوات، أي نحو 12 ثانية لكل خطوة. إن تأخرت فاحذف الجملة الثانية في الخطوتين 3 و4.',
      'الشريحة 5: قل كلمة "اصطناعية" بصوت واضح. ستسأل اللجنة عنها، والأفضل أن تسمعها منك أولًا.',
      'إن لم يدعم جهاز العرض الحركات فاستخدم ملف PDF: كل شريحة مكتملة دون حركات، والشريحة 4 تعرض الخطوات الست معًا.',
    ],
  },
};

for (const lang of ['en', 'ar']) {
  const t = T[lang];
  const out = [`# ${t.title}`, '', ...t.intro.flatMap((p) => [p, '']), `| ${t.table.join(' | ')} |`, '| --- | --- | --- | --- |'];
  let at = 0;
  SCRIPT.forEach((s, i) => {
    const clicks = s.beats.filter((b) => /Click|نقرة/.test(b.cue[lang])).length;
    out.push(`| ${i + 1}. ${s.title[lang]} | ${s.secs} s | ${mmss(at)} | ${clicks} |`);
    at += s.secs;
  });
  out.push('');
  at = 0;
  SCRIPT.forEach((s, i) => {
    out.push(`## ${t.slide} ${i + 1}: ${s.title[lang]} (${s.secs} s, ${mmss(at)} to ${mmss(at + s.secs)})`, '');
    s.beats.forEach((b) => out.push(`*[${b.cue[lang]}]*`, '', b[lang], ''));
    at += s.secs;
  });
  out.push(`## ${t.rehearse}`, '', ...t.tips.map((x) => `- ${x}`), '');
  const file = path.join(ROOT, `Presenter_Script_${lang.toUpperCase()}.md`);
  fs.writeFileSync(file, out.join('\n'));
  console.log('wrote', file);
}
