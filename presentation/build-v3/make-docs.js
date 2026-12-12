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
      `Eight slides, ${TOTAL} seconds (${mmss(TOTAL)}), inside the 5-minute slot with 10 seconds spare. Slide 8 says thank you and carries the logo and a QR code for the live demo. Then move to slide 9, Q&A / Judging, for the 2 minutes of questions, and finish on slide 10, Up Next: Team (3), as the organisers require. There are no backup slides: the answers are in Judge_QA_EN.md.`,
      'The deck answers every item in FLOW\'s brief on screen: the A-1187 rebuild (slide 2), the two causes to fix first (slide 3), same-day damage and returns controls (slide 4), the daily WMS-vs-ERP report and the first hour (slide 5), smarter cycle counting (slide 6) and the proof for the client (slide 7).',
      'Bracketed lines are cues: what to click and what appears. No slide advances by itself, and nothing builds on its own.',
      'Every figure below is in FLOW\'s Challenge 3 brief, `PRESENTATION_FACTS.md`, `docs/evaluation.md` or the demo database. Do not add figures on stage.',
    ],
    table: ['Slide', 'Time', 'Starts at', 'Clicks'],
    slide: 'Slide',
    rehearse: 'Rehearsal notes',
    tips: [
      'Run `npm run demo:reset` within the hour before presenting if you plan to show the live product; the product screens are already in the deck, so the pitch does not depend on the app, the network or any external API.',
      'Slide 5 is the longest, at 55 seconds. If you run long, drop the last sentence of the first-hour beat.',
      'Slide 6: say "synthetic" out loud. Judges will ask; it is better that they heard it first.',
      'Say "if the returns pass inspection" on slide 2 and "to agree with the client" for the first hour: both are assumptions, not facts from the brief.',
      'If the projector cannot play animations, use the PDF: every slide is complete without builds.',
    ],
  },
  ar: {
    title: 'عرض تلافي: نص المقدّم (العربية)',
    intro: [
      `ثماني شرائح مدتها ${TOTAL} ثانية (${mmss(TOTAL)})، ضمن فترة الدقائق الخمس مع عشر ثوانٍ احتياطية. الشريحة 8 للشكر وتحمل الشعار ورمز QR للعرض الحي، ثم انتقل إلى الشريحة 9 (Q&A / Judging) لدقيقتي الأسئلة، واختم بالشريحة 10 (Up Next: Team (3)) كما يطلب المنظمون. لا توجد شرائح احتياطية، والإجابات في Judge_QA_AR.md.`,
      'يجيب العرض على الشاشة عن كل ما تطلبه وثيقة فلو: إعادة بناء سجل A-1187 (الشريحة 2)، والسببان اللذان نبدأ بهما (3)، وضوابط التالف والمرتجعات في اليوم نفسه (4)، والتقرير اليومي بين WMS وERP والساعة الأولى (5)، والعدّ الدوري الأذكى (6)، وطريقة إثبات التحسن للعميل (7).',
      'الأسطر بين القوسين إشارات: متى تنقر وماذا يظهر. لا تنتقل أي شريحة وحدها، ولا تبدأ أي حركة تلقائيًا.',
      'كل رقم أدناه موثّق في وثيقة التحدي الثالث من فلو أو `PRESENTATION_FACTS.md` أو `docs/evaluation.md` أو قاعدة بيانات العرض. لا تُضف أرقامًا على المسرح.',
    ],
    table: ['الشريحة', 'المدة', 'تبدأ عند', 'النقرات'],
    slide: 'الشريحة',
    rehearse: 'ملاحظات التدريب',
    tips: [
      'شغّل `npm run demo:reset` قبل العرض بأقل من ساعة إن كنت ستعرض المنتج مباشرة؛ شاشات المنتج موجودة داخل العرض، فلا يعتمد العرض على التطبيق أو الشبكة أو أي واجهة خارجية.',
      'الشريحة 5 هي الأطول (55 ثانية). إن تأخرت فاحذف الجملة الأخيرة من فقرة الساعة الأولى.',
      'الشريحة 6: قل كلمة "اصطناعية" بصوت واضح. ستسأل اللجنة عنها، والأفضل أن تسمعها منك أولًا.',
      'قل "إن اجتازت المرتجعات الفحص" في الشريحة 2، و"يُتفق عليه مع العميل" في الساعة الأولى: كلاهما افتراض منا لا معلومة من الوثيقة.',
      'إن لم يدعم جهاز العرض الحركات فاستخدم ملف PDF: كل شريحة مكتملة دون حركات.',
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
