// TALAFI pitch deck v3: 7 primary slides, an end slide, and the organisers' "Q&A / Judging" and "Up Next" slides, on backgrounds drawn from the site's brand (backgrounds.mjs).
// English and Arabic (right-to-left, mirrored layouts and diagrams), editable text, local assets.
// Usage: node build.js [en|ar|all] [--print]
//   --print writes the static variant used for the PDFs (slide 4 as a six-step filmstrip).
// Layout coordinates are written left to right in inches; the Arabic deck mirrors every x.
// Every figure is in PRESENTATION_FACTS.md, docs/evaluation.md, docs/security.md or the demo data.

const path = require('path');
const fs = require('fs');
const pptxgen = require('pptxgenjs');
const { SCRIPT } = require('./script');
const { addMotion } = require('./motion');

const ROOT = path.resolve(__dirname, '..');
const A = (p) => path.join(ROOT, 'assets', p);
const W = 13.333, H = 7.5, M = 0.75, CW = W - 2 * M;

const K = {
  night: '0B201D', forest: '102D2B', ivory: 'F8F9F6', sand: 'F1E9D7', ink: '192321', ink2: '4B5854', ink3: '66726E',
  jade: '569F8C', jadeL: '7CC3AE', jadeInk: '2A6656', white: 'FFFFFF', mutedD: '9DB5AE', lineD: '2C4A46', lineL: 'C6CEC8', lineS: 'D9CFB8',
  erpD: '8DB4D9', erpL: '3D6A92', wmsD: '6FBBA5', wmsL: '2A6656', shelfD: 'D9AE5F', shelfL: '9A6F22',
  riskD: 'E8877F', riskL: 'A8251C', amberD: 'E8B65A', amberL: '8A5300', ground: 'EEF1EC',
};
const THEME = {
  name: 'TALAFI', headFontFace: 'Manrope ExtraBold', bodyFontFace: 'Manrope',
  colors: { dk1: K.ink, lt1: K.white, dk2: K.forest, lt2: K.ivory, accent1: K.jade, accent2: K.jadeInk, accent3: K.sand, accent4: K.riskL, accent5: K.erpL, accent6: K.shelfL, hlink: K.jadeInk, folHlink: K.ink2 },
};
const PINS = JSON.parse(fs.readFileSync(A('v3/warehouse-pins.json'), 'utf8'));

function build(lang, print) {
  const ar = lang === 'ar';
  const L = (en, a) => (ar ? a : en);
  const iso = (s) => (ar ? `\u200E${s}\u200E` : s); // left-to-right marks keep signed numbers intact inside Arabic
  const F = ar
    ? { x: ['IBM Plex Sans Arabic', true], b: ['IBM Plex Sans Arabic', true], s: ['IBM Plex Sans Arabic SemiBold', false], r: ['IBM Plex Sans Arabic', false] }
    : { x: ['Manrope ExtraBold', false], b: ['Manrope', true], s: ['Manrope SemiBold', false], r: ['Manrope', false] };
  const NUM = { x: ['Manrope ExtraBold', false], s: ['Manrope SemiBold', false], r: ['Manrope', false] };

  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = L('TALAFI: inventory and order assurance', 'تلافي: ضمان المخزون والطلبات');
  pres.author = 'TALAFI team';
  pres.company = 'TALAFI';
  pres.rtlMode = ar;
  pres.theme = { headFontFace: F.x[0], bodyFontFace: F.r[0] };

  // Build groups (motion.js): shapes made while G is set are named "<G>.u<U>.<n>".
  let G = null, U = 0, seq = 0, slideNo = 0;
  const ANIM = [];
  const nm = (o) => o.name || (G ? `${G}.u${U}.${seq++}` : undefined);
  const tag = (g, u = 0) => { G = g; U = u; };
  const untag = () => { G = null; };
  const motion = (transition, groups = []) => { if (!print) ANIM.push({ slide: slideNo, transition, groups }); };
  const mx = (x, w = 0) => (ar ? W - x - w : x);
  const al = (a) => (ar ? ({ left: 'right', right: 'left' }[a] || a) : a);

  function T(s, t, o) {
    const face = o.fontAr ? (o.f === 'x' ? ['IBM Plex Sans Arabic', true] : ['IBM Plex Sans Arabic SemiBold', false]) : o.num ? NUM[o.num] : F[o.f || 'r'];
    s.addText(t, {
      x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, isTextBox: true, margin: o.margin ?? 0,
      fontFace: face[0], bold: face[1], fontSize: o.size || 16, color: o.color || K.ink,
      align: o.align === 'center' ? 'center' : al(o.align || 'left'), valign: o.valign || 'top',
      rtlMode: o.rtl || (ar && !o.ltr), lang: ar ? 'ar-SA' : 'en-US', lineSpacingMultiple: o.ls || (o.num ? 0.92 : ar ? 1.18 : 1.08),
      paraSpaceAfter: o.psa, fit: 'none', hyperlink: o.link, charSpacing: o.cs, objectName: nm(o),
    });
  }
  function R(s, o) {
    s.addShape(o.r ? pres.shapes.ROUNDED_RECTANGLE : pres.shapes.RECTANGLE, {
      x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, rectRadius: o.r,
      fill: o.fill ? { color: o.fill, transparency: o.t || 0 } : { type: 'none' },
      line: o.line ? { color: o.line, width: o.lw || 0.75, dashType: o.dash } : { type: 'none' }, objectName: nm(o),
    });
  }
  function O(s, o) {
    s.addShape(pres.shapes.OVAL, {
      x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, fill: o.fill ? { color: o.fill } : { type: 'none' },
      line: o.line ? { color: o.line, width: o.lw || 1 } : { type: 'none' }, objectName: nm(o),
    });
  }
  function Ln(s, o) {
    let x1 = mx(o.x1), x2 = mx(o.x2);
    const x = Math.min(x1, x2), y = Math.min(o.y1, o.y2);
    const flipH = (x2 < x1) !== (o.y2 < o.y1);
    s.addShape(pres.shapes.LINE, {
      x, y, w: Math.max(Math.abs(x2 - x1), 0.0001), h: Math.max(Math.abs(o.y2 - o.y1), 0.0001), flipH,
      line: { color: o.color, width: o.lw || 1, dashType: o.dash, endArrowType: o.arrow }, objectName: nm(o),
    });
  }
  function I(s, file, o) {
    s.addImage({ path: A(file), x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, altText: o.alt, objectName: nm(o) });
  }
  const shot = (base) => `v3/${base}-${lang}.png`;

  let section0 = null;
  function slide(bg, section, art) {
    if (section !== section0) { pres.addSection({ title: section }); section0 = section; }
    const s = pres.addSlide({ sectionTitle: section });
    s.background = art ? { path: A(`v3/bg-${art}${ar ? '-rtl' : ''}.png`) } : { color: bg };
    slideNo += 1;
    seq = 0;
    untag();
    return s;
  }
  const dark = (bg) => bg === K.night || bg === K.forest;
  // Footer: the site's logo lockup (mark + TALAFI | تلافي) and the page number, at the reading-end corner.
  function folio(s, bg, n, withLogo = true) {
    const d = dark(bg);
    T(s, String(n), { x: W - M - 0.3, y: 7.0, w: 0.3, h: 0.25, size: 10.5, num: 'r', color: d ? K.mutedD : K.ink3, align: 'right', ltr: true });
    if (!withLogo) return;
    const lx = W - M - 2.25;
    I(s, `v3/mark-${d ? 'dark' : 'light'}${ar ? '-rtl' : ''}.png`, { x: lx, y: 6.965, w: 0.3, h: 0.3, alt: 'TALAFI' });
    T(s, [
      { text: 'TALAFI', options: { fontFace: 'Manrope ExtraBold', bold: false, charSpacing: 1 } },
      { text: '  |  ', options: { fontFace: 'Manrope', bold: false, color: d ? K.lineD : K.lineL } },
      { text: 'تلافي', options: { fontFace: 'IBM Plex Sans Arabic SemiBold', bold: false } },
    ], { x: lx + 0.38, y: 7.0, w: 1.45, h: 0.25, size: 11, color: d ? K.ivory : K.ink, align: 'left', rtl: true });
  }
  function provenance(s, bg, t) {
    T(s, t, { x: M, y: 6.98, w: 9.1, h: 0.27, size: 10, color: dark(bg) ? K.mutedD : K.ink3 });
  }
  function title(s, bg, t, w = 11.83, size = 36) {
    T(s, t, { x: M, y: 0.55, w, h: 0.8, size, f: 'x', color: dark(bg) ? K.ivory : K.ink, valign: 'top' });
  }
  function notes(s, key) {
    const sc = SCRIPT.find((x) => x.key === key);
    if (!sc) return;
    const lines = [`${sc.title[lang]}  (${sc.secs} s)`, ''];
    sc.beats.forEach((b) => lines.push(`[${b.cue[lang]}]`, b[lang], ''));
    lines.push(L('Every figure on this slide is listed in presentation/SOURCES-v3.md.', 'كل رقم في هذه الشريحة موثّق في presentation/SOURCES-v3.md.'));
    s.addNotes(lines.join('\n'));
  }

  // Record rails: the motif. Named "!!rail-*" so PowerPoint's Morph carries them from slide to slide.
  const RAILS = [
    { key: 'erp', d: K.erpD, l: K.erpL, label: 'ERP' },
    { key: 'wms', d: K.wmsD, l: K.wmsL, label: 'WMS' },
    { key: 'shelf', d: K.shelfD, l: K.shelfL, label: L('Shelf', 'الرف') },
  ];
  const rail = (s, r, x, y, w, onDark, h = 0.07) => R(s, { x, y, w, h, fill: onDark ? r.d : r.l, name: `!!rail-${r.key}` });

  // ============ S1 (night): the hook ============
  {
    const bg = K.night;
    const s = slide(bg, L('Pitch', 'العرض'), 'mark');
    T(s, L('FLOW Hackathon 2026, challenge 3. DC 407, article A-1187, Monday 07:40', 'هاكاثون فلو 2026، التحدي الثالث. مركز التوزيع 407، الصنف A-1187، الإثنين 07:40'), { x: M, y: 0.62, w: 11, h: 0.3, size: 13, f: 's', color: K.mutedD });
    T(s, L('The system says yes.', 'النظام يقول نعم.'), { x: M, y: 1.05, w: 11, h: 0.85, size: 46, f: 'x', color: K.ivory });
    const cols = [
      { r: RAILS[0], n: '120', sub: L("The client's order system", 'نظام الطلبات لدى العميل') },
      { r: RAILS[1], n: '64', sub: L("FLOW's warehouse system", 'نظام المستودع لدى فلو') },
      { r: RAILS[2], n: '18', sub: L('On the shelf at 07-14-B', 'على الرف في 07-14-B') },
    ];
    const cw = 3.75, gap = (CW - 3 * cw) / 2;
    cols.forEach((c, i) => {
      const x = M + i * (cw + gap);
      rail(s, c.r, x, 5.28, cw, true);
      tag(i < 2 ? 'c1' : 'c2', i < 2 ? i : 0);
      T(s, c.n, { x, y: 2.7, w: cw, h: 2.5, size: 132, num: 'x', color: c.r.d, align: 'left', valign: 'bottom', ltr: true });
      T(s, c.r.label, { x, y: 5.45, w: 1.2, h: 0.35, size: 17, f: 's', color: K.ivory });
      T(s, c.sub, { x: x + 1.1, y: 5.47, w: cw - 1.1, h: 0.35, size: 13, color: K.mutedD, valign: 'middle' });
      untag();
    });
    tag('c2', 1);
    T(s, L('The shelf says no.', 'والرف يقول لا.'), { x: M, y: 1.85, w: 11, h: 0.85, size: 46, f: 'x', color: K.shelfD });
    tag('c3', 0);
    T(s, [
      { text: L('The ERP accepts an order for 40. ', 'يقبل نظام العميل طلبًا بأربعين وحدة. '), options: { color: K.ivory } },
      { text: L('It ships 22 short.', 'ويُشحن ناقصًا 22 وحدة'), options: { color: K.riskD } },
    ], { x: M, y: 6.1, w: 10, h: 0.55, size: 24, f: 's' });
    untag();
    provenance(s, bg, L("FLOW's own case in the Challenge 3 brief: the position on Mon 16 Nov, 09:15. Not a TALAFI measurement.", 'الحالة الواردة في وثيقة التحدي الثالث من فلو: الوضع يوم الإثنين 16 نوفمبر الساعة 09:15. ليست قياسًا من تلافي.'));
    folio(s, bg, slideNo);
    notes(s, 's1');
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.15 }, { id: 'c2', effect: 'fade', stagger: 0.2 }, { id: 'c3', effect: 'fade' }]);
  }

  // ============ S2 (ivory): discovered too late ============
  {
    const bg = K.ivory;
    const s = slide(bg, L('Pitch', 'العرض'), 'ivory');
    title(s, bg, L('The problem is discovered too late', 'المشكلة تُكتشف بعد فوات الأوان'), 9.4);
    T(s, L("Article A-1187, 2 to 16 November: five of FLOW's six root causes hit one box in two weeks. Each slip was small.", 'الصنف A-1187 من 2 إلى 16 نوفمبر: خمسة من أسباب فلو الستة أصابت صنفًا واحدًا خلال أسبوعين، وكل خطأ كان صغيرًا.'), { x: M, y: 1.3, w: 8.6, h: 0.6, size: 16, color: K.ink2 });
    // 48-hour commitment
    T(s, '48 h', { x: W - M - 2.0, y: 0.45, w: 2.0, h: 0.85, size: 50, num: 'x', color: K.jadeInk, align: 'right', ltr: true });
    T(s, L("FLOW's order-to-dispatch commitment, including peak periods", 'التزام فلو من الطلب إلى الشحن، بما في ذلك مواسم الذروة'), { x: W - M - 2.7, y: 1.3, w: 2.7, h: 0.55, size: 12, color: K.ink2, align: 'right' });
    const IX = M, IY = 2.32, IW = PINS.size.w, IH = PINS.size.h;
    I(s, ar ? 'v3/warehouse-rtl.png' : 'v3/warehouse.png', { x: IX, y: IY, w: IW, h: IH, alt: L('Conceptual drawing of a warehouse: receiving dock, forklift put-away, pallet racks, pick shelving with a cart, outbound truck', 'رسم توضيحي لمستودع: رصيف استلام، ورافعة شوكية، ورفوف منصات، ورفوف التقاط مع عربة، وشاحنة شحن') });
    const zones = [L('Receiving', 'الاستلام'), L('Put-away', 'التخزين في الموقع'), L('Storage', 'الحفظ'), L('Picking', 'الالتقاط'), L('Dispatch', 'الشحن')];
    PINS.zones.forEach((zx, i) => T(s, zones[i], { x: IX + zx - 0.9, y: 2.02, w: 1.8, h: 0.3, size: 13, f: 's', color: K.ink, align: 'center' }));
    // rails under the floor
    RAILS.forEach((r, i) => {
      T(s, r.label, { x: M, y: 5.43 + i * 0.2, w: 0.62, h: 0.2, size: 10.5, f: 's', color: r.l, valign: 'middle' });
      rail(s, r, M + 0.7, 5.5 + i * 0.2, CW - 0.7, false);
    });
    // faults
    // The A-1187 history from FLOW's brief, numbered by date and pinned to the station where each slip happened.
    const faults = [
      { at: PINS.faults[0], t: L('Double posting', 'ترحيل مزدوج'), d: L('ERP +48, 4 Nov', '48 وحدة وهمية، 4 نوفمبر') },
      { at: PINS.faults[2], t: L('Unrecorded damage', 'تالف لم يُسجَّل'), d: L('Shelf −30, 9 Nov', `الرف ${iso('−30')}، 9 نوفمبر`) },
      { at: PINS.faults[3], t: L('Picking error', 'خطأ التقاط'), d: L('Shelf −16, 12 Nov', `الرف ${iso('−16')}، 12 نوفمبر`) },
      { at: PINS.faults[1], t: L('Return not booked', 'مرتجع لم يُسجَّل'), d: L('12 units waiting, 14 Nov', '12 وحدة تنتظر، 14 نوفمبر') },
      { at: { x: 10.3, y: 1.5 }, t: L('Posting delay', 'تأخر الترحيل'), d: L('ERP misses −8, 15 Nov', '8 وحدات لم تُرحَّل، 15 نوفمبر'), left: true },
    ];
    faults.forEach((f, i) => {
      tag('c1', i);
      const px = IX + f.at.x, py = IY + f.at.y, lw = 1.95;
      const lx = f.left ? px - 0.24 - lw : px + 0.24;
      Ln(s, { x1: px, y1: py + 0.17, x2: px, y2: 5.95, color: K.riskL, lw: 1, dash: 'dash' });
      O(s, { x: px - 0.17, y: py - 0.17, w: 0.34, h: 0.34, fill: K.riskL });
      T(s, String(i + 1), { x: px - 0.17, y: py - 0.17, w: 0.34, h: 0.34, size: 13, num: 's', color: K.white, align: 'center', valign: 'middle', ltr: true });
      R(s, { x: lx, y: py - 0.26, w: lw, h: 0.52, fill: K.ivory, r: 0.05 });
      T(s, f.t, { x: lx + 0.07, y: py - 0.25, w: lw - 0.1, h: 0.27, size: 13, f: 's', color: K.riskL, valign: 'middle' });
      T(s, f.d, { x: lx + 0.07, y: py + 0.0, w: lw - 0.1, h: 0.24, size: 11, color: K.ink2, valign: 'middle' });
      untag();
    });
    tag('c2', 0);
    const fx = IX + PINS.zones[3] - 0.95;
    R(s, { x: fx, y: 6.08, w: CW - (fx - M), h: 0.7, fill: 'FBECEA', r: 0.06 });
    T(s, L('Found here: at the pick face on 16 Nov, 12 days after the first split', 'يُكتشف هنا: عند الالتقاط يوم 16 نوفمبر، بعد 12 يومًا من أول انحراف'), { x: fx + 0.18, y: 6.08, w: CW - (fx - M) - 0.3, h: 0.7, size: 15, f: 's', color: K.riskL, valign: 'middle' });
    tag('c2', 1);
    T(s, ar ? 'بين الرف ونظام المستودع 46 وحدة: 30 تالفة و16 التُقطت خطأً. وبين نظامَي المستودع والعميل 56 وحدة: 48 رُحّلت مرتين و8 لم تُرحَّل.' : [
      { text: L('46', '46'), options: { bold: true, color: K.shelfL } },
      { text: L(' between shelf and WMS: 30 damaged plus 16 mispicked. ', ' بين الرف ونظام المستودع: 30 تالفة و16 التُقطت خطأً. ') },
      { text: L('56', '56'), options: { bold: true, color: K.erpL } },
      { text: L(' between WMS and ERP: 48 posted twice plus 8 never posted.', ' بين نظامَي المستودع والعميل: 48 رُحّلت مرتين و8 لم تُرحَّل.') },
    ], { x: M, y: 6.08, w: fx - M - 0.3, h: 0.7, size: 15, color: K.ink, valign: 'middle' });
    untag();
    provenance(s, bg, L("Conceptual drawing, not DC 407. Events and quantities from the A-1187 history in FLOW's Challenge 3 brief.", 'رسم توضيحي وليس مركز التوزيع 407. الأحداث والكميات من سجل الصنف A-1187 في وثيقة التحدي الثالث من فلو.'));
    folio(s, bg, slideNo);
    notes(s, 's2');
    motion('morph', [{ id: 'c1', effect: 'fade', stagger: 0.12 }, { id: 'c2', effect: 'fade', stagger: 0.15 }]);
  }

  // ============ S3 (forest): the reveal ============
  {
    const bg = K.forest;
    const s = slide(bg, L('Pitch', 'العرض'), 'ledger');
    tag('a1', 0);
    T(s, ar ? 'تلافي' : 'TALAFI', { x: M, y: 0.5, w: 4.6, h: 1.15, size: 66, f: 'x', color: K.ivory, ltr: !ar });
    T(s, ar ? 'TALAFI' : 'تلافي', { x: M + (ar ? 3.0 : 3.85), y: 0.72, w: 2.4, h: 0.85, size: 40, f: 'x', fontAr: !ar, num: ar ? 'x' : undefined, color: K.jadeL, ltr: ar, rtl: !ar });
    tag('a1', 1);
    T(s, ar ? 'نتنبأ. نرتّب الأولويات. نستبق.' : 'Predict. Prioritize. Prevent.', { x: M, y: 1.72, w: 7.2, h: 0.6, size: 28, f: 's', color: K.jadeL });
    untag();
    T(s, L('An assurance layer beside the ERP and the WMS. It reads the exports they already produce.', 'طبقة ضمان بجانب ERP وWMS، تقرأ الملفات التي يصدّرانها أصلًا.'), { x: 8.35, y: 0.78, w: W - M - 8.35, h: 1.0, size: 16, color: K.mutedD });
    // sources -> TALAFI
    const srcs = [L('ERP export', 'ملف ERP'), L('WMS export', 'ملف WMS'), L('Shelf counts', 'عدّ الرف')];
    RAILS.forEach((r, i) => {
      const y = 3.55 + i * 0.55;
      T(s, srcs[i], { x: M, y: y - 0.3, w: 2.2, h: 0.26, size: 12, f: 's', color: r.d });
      rail(s, r, M, y, 2.55, true);
    });
    R(s, { x: M + 2.55, y: 3.0, w: 0.09, h: 2.15, fill: K.jade });
    // mechanism columns
    const cols = [
      { v: L('Predict', 'نتنبأ'), m: L('Predictive inventory intelligence', 'ذكاء تنبؤي للمخزون'), d: L('Ranks the shelf positions most likely to be wrong, even where the two systems agree.', 'يرتّب مواقع الرفوف الأرجح أن يكون سجلها خاطئًا، حتى حين يتطابق النظامان.') },
      { v: L('Prioritize', 'نرتّب الأولويات'), m: L('Order-aware verification optimisation', 'تحسين التحقق وفق الطلبات'), d: L('Plans the few blind counts that protect the most order lines within the labour on shift.', 'يخطط لعدد محدود من عمليات العدّ الأعمى تحمي أكبر عدد من بنود الطلبات ضمن العمالة المتاحة.') },
      { v: L('Prevent', 'نستبق'), m: L('Evidence-based intervention', 'تدخّل قائم على الدليل'), d: L('One person reviews the evidence, another approves, and the fix goes to the system owner as an instruction.', 'شخص يراجع الدليل وآخر يعتمده، ثم يُرسل التصحيح إلى مالك النظام في صورة تعليمات.') },
    ];
    const c0 = M + 3.05, ccw = (W - M - c0 - 0.5) / 3;
    Ln(s, { x1: M + 2.64, y1: 3.0, x2: W - M, y2: 3.0, color: K.lineD, lw: 1.25 });
    cols.forEach((c, i) => {
      const x = c0 + i * (ccw + 0.25);
      tag(`c${i + 1}`, 0);
      Ln(s, { x1: M + 2.64, y1: 3.0, x2: x + 0.11, y2: 3.0, color: K.jade, lw: 2.5 });
      O(s, { x: x, y: 2.89, w: 0.22, h: 0.22, fill: K.jadeL });
      T(s, c.v, { x, y: 3.3, w: ccw, h: 0.6, size: 30, f: 'x', color: K.ivory });
      T(s, c.m, { x, y: 3.95, w: ccw, h: 0.6, size: 15, f: 's', color: K.jadeL });
      T(s, c.d, { x, y: 4.6, w: ccw, h: 1.1, size: 14, color: K.mutedD });
      untag();
    });
    tag('c3', 1);
    Ln(s, { x1: M, y1: 6.05, x2: W - M, y2: 6.05, color: K.lineD, lw: 0.75 });
    T(s, L('Not a WMS, not an ERP, not a fourth stock record. TALAFI never writes to source systems.', 'ليس نظام إدارة مستودع ولا ERP ولا سجلًا رابعًا للمخزون. تلافي لا يكتب في الأنظمة المصدر أبدًا.'), { x: M, y: 6.2, w: CW, h: 0.45, size: 17, f: 's', color: K.ivory });
    untag();
    folio(s, bg, slideNo, false);
    notes(s, 's3');
    motion('morph', [{ id: 'a1', effect: 'fade', delay: 0.5, stagger: 0.25 }, { id: 'c1', effect: 'fade' }, { id: 'c2', effect: 'fade' }, { id: 'c3', effect: 'fade', stagger: 0.2 }]);
  }

  // ============ S4 (night): the product, one position end to end ============
  const STEPS = [
    { label: L('Risk predicted', 'خطر متوقَّع'), state: L('Predicted, not yet confirmed', 'متوقَّع، لم يتأكد بعد'), sc: K.amberD, fig: L('12th of 86', 'المرتبة 12 من 86'),
      d: L('Armchair SKU-70022 at M-06-01. ERP and WMS both say 20, so a record check sees nothing. Its shelf was last counted 42 days ago.', 'كرسي بذراعين SKU-70022 في M-06-01. يقول ERP وWMS كلاهما 20، فلا ترى المطابقة شيئًا. وآخر عدّ للرف قبل 42 يومًا.'), img: 's4-1-risk' },
    { label: L('Orders exposed', 'طلبات معرّضة'), state: L('Exposed if the shelf is short', 'معرّضة إن نقص الرف'), sc: K.amberD, fig: L('18 of 20', '18 من 20'),
      d: L('Three order lines due for picking need 18 of the 20 units the records show.', 'ثلاثة بنود طلبات مستحقة للالتقاط تحتاج 18 من الوحدات العشرين في السجلات.'), img: null },
    { label: L('Counts planned', 'عدّ مخطَّط'), state: L('Plan proposed, awaiting a supervisor', 'خطة مقترحة بانتظار المشرف'), sc: K.jadeL, fig: L('42 of 50', '42 من 50'),
      d: L('CP-SAT picks 25 blind counts that cover 42 of 50 open lines in 180 minutes. Largest record gap first covers 19.', 'يختار CP-SAT خمسًا وعشرين عملية عدّ أعمى تغطي 42 من 50 بندًا مفتوحًا في 180 دقيقة، مقابل 19 لأكبر فجوة أولًا.'), img: 's4-3-plan' },
    { label: L('Shelf verified', 'تحقّق من الرف'), state: L('Confirmed discrepancy', 'فرق مؤكد'), sc: K.riskD, fig: L('17, not 20', '17 لا 20'),
      d: L('Omar counts 17 without seeing the expected quantity. Seven possible causes checked; none explains the gap.', 'يعدّ عمر 17 دون أن يرى الكمية المتوقعة. فُحصت سبعة أسباب محتملة ولم يفسّر أيٌّ منها الفرق.'), img: 's4-4-count',
      note: L('Floor app shown on another task. The M-06-01 count is in the case record.', 'تطبيق الأرضية معروض على مهمة أخرى، وعدّ M-06-01 مسجَّل في الحالة.') },
    { label: L('Fix approved', 'تصحيح معتمد'), state: L('Intervention approved', 'تدخّل معتمد'), sc: K.jadeL, fig: iso('WMS −3'),
      d: L('Noura proposes, Khalid approves; nobody approves their own. TALAFI sends an instruction and writes nothing itself.', 'تقترح نورة ويعتمد خالد، ولا يعتمد أحد اقتراحه. يرسل تلافي التعليمات ولا يكتب شيئًا بنفسه.'), img: 's4-5-approved' },
    { label: L('Orders protected', 'طلبات محمية'), state: L('Remaining shortage, shown early', 'نقص متبقٍّ، ظاهر مبكرًا'), sc: K.riskD, fig: L('2 of 3', '2 من 3'),
      d: L('Two orders protected. SO-10022 is still one unit short and goes to the client for a decision, before the dock.', 'حُمي طلبان. وما زال SO-10022 ينقصه وحدة واحدة، ويُعرض على العميل لاتخاذ قرار قبل رصيف الشحن.'), img: 's4-6-after' },
  ];

  function ordersDiagram(s, x, y, w, h, onPrint) {
    // Built from the demo data: SKU-70022, records 20, open lines SO-10020/21/22 x 6 units.
    R(s, { x, y, w, h, fill: K.ground });
    const pad = onPrint ? 0.18 : 0.45, cw = (w - 2 * pad) / 20;
    T(s, L('SKU-70022 at M-06-01: units the records show', 'الصنف SKU-70022 في M-06-01: الوحدات في السجلات'), { x: x + pad, y: y + pad * 0.7, w: w - 2 * pad, h: 0.35, size: onPrint ? 9 : 15, f: 's', color: K.ink });
    const by = y + h * 0.32;
    for (let i = 0; i < 20; i++) R(s, { x: x + pad + i * cw, y: by, w: cw - 0.04, h: h * 0.14, fill: K.wmsL });
    T(s, L('20 in ERP and WMS', '20 في ERP وWMS'), { x: x + pad, y: by + h * 0.15, w: w - 2 * pad, h: 0.3, size: onPrint ? 8 : 12, color: K.ink2 });
    const oy = by + h * 0.3;
    ['SO-10020', 'SO-10021', 'SO-10022'].forEach((o, k) => {
      R(s, { x: x + pad + k * 6 * cw, y: oy, w: 6 * cw - 0.06, h: h * 0.14, fill: K.white, line: K.amberL, lw: 1.5 });
      T(s, `${o}: 6`, { x: x + pad + k * 6 * cw, y: oy, w: 6 * cw - 0.06, h: h * 0.14, size: onPrint ? 8 : 13, num: 's', color: K.ink, align: 'center', valign: 'middle', ltr: true });
    });
    T(s, L('3 order lines due for picking need 18', '3 بنود طلبات مستحقة تحتاج 18'), { x: x + pad, y: oy + h * 0.16, w: w - 2 * pad, h: 0.3, size: onPrint ? 8 : 12, color: K.ink2 });
  }

  if (!print) {
    const bg = K.night;
    const s = slide(bg, L('Pitch', 'العرض'), 'quiet');
    title(s, bg, L('From hidden risk to an approved fix', 'من خطر خفي إلى تصحيح معتمد'), 11);
    // progress rail
    const px0 = M, pw = CW, step = pw / 6, py = 1.62;
    Ln(s, { x1: px0 + step / 2, y1: py, x2: px0 + pw - step / 2, y2: py, color: K.lineD, lw: 1.25 });
    STEPS.forEach((st, i) => {
      const cx = px0 + step * i + step / 2;
      O(s, { x: cx - 0.08, y: py - 0.08, w: 0.16, h: 0.16, fill: '0E2724', line: K.mutedD, lw: 1 });
      T(s, st.label, { x: cx - step / 2, y: py + 0.16, w: step, h: 0.28, size: 12, f: 's', color: K.mutedD, align: 'center' });
    });
    const FX = M, FY = 2.25, FW = 8.3, FH = 4.65, PX = M + FW + 0.35, PW = W - M - PX;
    STEPS.forEach((st, i) => {
      tag(i === 0 ? 'a1' : `c${i}`, 0);
      const cx = px0 + step * i + step / 2;
      O(s, { x: cx - 0.1, y: py - 0.1, w: 0.2, h: 0.2, fill: st.sc });
      T(s, st.label, { x: cx - step / 2, y: py + 0.16, w: step, h: 0.28, size: 12, f: 's', color: K.ivory, align: 'center' });
      if (st.img) I(s, shot(st.img), { x: FX, y: FY, w: FW, h: FH, alt: st.d });
      else ordersDiagram(s, FX, FY, FW, FH, false);
      R(s, { x: PX - 0.3, y: FY, w: PW + 0.3, h: FH, fill: K.forest, line: K.lineD, lw: 0.75, r: 0.04 });
      O(s, { x: PX, y: FY + 0.36, w: 0.14, h: 0.14, fill: st.sc });
      T(s, st.state, { x: PX + 0.24, y: FY + 0.28, w: PW - 0.54, h: 0.32, size: 13, f: 's', color: st.sc, valign: 'middle' });
      T(s, st.fig, { x: PX, y: FY + 0.75, w: PW - 0.3, h: 0.9, size: ar ? 36 : 40, f: 'x', color: K.ivory, valign: 'top' });
      T(s, st.d, { x: PX, y: FY + 1.7, w: PW - 0.3, h: 2.0, size: 15, color: K.mutedD });
      if (st.note) T(s, st.note, { x: PX, y: FY + 3.8, w: PW - 0.3, h: 0.6, size: 10.5, color: K.mutedD });
      untag();
    });
    provenance(s, bg, L('Live product screens and data from the synthetic demo tenant (seeded scenario, 11 Dec). Names are fictional.', 'شاشات وبيانات حية من المنتج على مستأجر العرض الاصطناعي (سيناريو مُعدّ، 11 ديسمبر). الأسماء خيالية.'));
    folio(s, bg, slideNo);
    notes(s, 's4');
    motion('fade', [{ id: 'a1', effect: 'fade', delay: 0.4 }, ...[1, 2, 3, 4, 5].map((n) => ({ id: `c${n}`, effect: 'fade' }))]);
  } else {
    // Print variant: all six steps at once, so the PDF tells the whole story.
    const bg = K.night;
    const s = slide(bg, L('Pitch', 'العرض'), 'quiet');
    title(s, bg, L('From hidden risk to an approved fix', 'من خطر خفي إلى تصحيح معتمد'), 11);
    const gw = (CW - 2 * 0.5) / 3, gh = gw * (4.65 / 8.3);
    STEPS.forEach((st, i) => {
      const x = M + (i % 3) * (gw + 0.5), y = 1.4 + Math.floor(i / 3) * (gh + 0.75);
      if (st.img) I(s, shot(st.img), { x, y, w: gw, h: gh, alt: st.d });
      else ordersDiagram(s, x, y, gw, gh, true);
      O(s, { x, y: y + gh + 0.12, w: 0.12, h: 0.12, fill: st.sc });
      T(s, `${i + 1}. ${st.label}: ${st.fig}`, { x: x + 0.2, y: y + gh + 0.04, w: gw - 0.2, h: 0.3, size: 12.5, f: 's', color: K.ivory });
      T(s, st.state, { x: x + 0.2, y: y + gh + 0.34, w: gw - 0.2, h: 0.3, size: 11, color: st.sc });
    });
    provenance(s, bg, L('Live product screens and data from the synthetic demo tenant (seeded scenario, 11 Dec). Names are fictional.', 'شاشات وبيانات حية من المنتج على مستأجر العرض الاصطناعي (سيناريو مُعدّ، 11 ديسمبر). الأسماء خيالية.'));
    folio(s, bg, slideNo);
    notes(s, 's4');
  }

  // ============ S5 (ivory): evidence ============
  {
    const bg = K.ivory;
    const s = slide(bg, L('Pitch', 'العرض'), 'ivory');
    title(s, bg, L('Same labour, fewer short orders', 'العمالة نفسها، ونقص أقل في الطلبات'));
    T(s, L('Policy simulation: 20 synthetic warehouse runs of 14 days, every policy given the same 90 counting minutes a day.', 'محاكاة السياسات: 20 تشغيلًا لمستودع اصطناعي مدة كل منها 14 يومًا، وكل سياسة تحصل على 90 دقيقة عدّ يوميًا.'), { x: M, y: 1.38, w: 8.8, h: 0.6, size: 15, color: K.ink2 });
    const rows = [
      { l: L('No verification', 'بلا عدّ'), v: 4.9, g: 'c1' },
      { l: L('Random counts', 'عدّ عشوائي'), v: 4.65, g: 'c1' },
      { l: L('Largest record gap first', 'أكبر فجوة أولًا'), v: 4.85, g: 'c1' },
      { l: L('ABC cycle counting', 'عدّ دوري ABC'), v: 4.0, g: 'c1' },
      { l: L('TALAFI order-aware rules', 'قواعد تلافي المرتبطة بالطلبات'), v: 3.2, g: 'c2', hi: true },
      { l: L('TALAFI rules + risk model', 'قواعد تلافي مع نموذج الخطر'), v: 3.05, g: 'c2', hi: true },
    ];
    const lx = M, lw = 2.75, bx = M + 2.95, scale = 0.8, ry0 = 2.15, rh = 0.52;
    rows.forEach((r, i) => {
      const y = ry0 + i * rh;
      T(s, r.l, { x: lx, y, w: lw, h: 0.4, size: 14, f: r.hi ? 's' : 'r', color: r.hi ? K.jadeInk : K.ink2, align: 'right', valign: 'middle' });
      tag(r.g, r.g === 'c1' ? i : i - 4);
      R(s, { x: bx, y: y + 0.06, w: r.v * scale, h: 0.28, fill: r.hi ? K.jade : K.lineL });
      T(s, r.v.toFixed(2), { x: bx + r.v * scale + 0.1, y, w: 0.8, h: 0.4, size: 15, num: 's', color: r.hi ? K.jadeInk : K.ink2, valign: 'middle', ltr: true });
      untag();
    });
    Ln(s, { x1: bx, y1: ry0 - 0.05, x2: bx, y2: ry0 + 6 * rh, color: K.ink3, lw: 0.75 });
    T(s, L('Short order lines per 14 days, mean of 20 runs. Lower is better.', 'بنود الطلبات الناقصة كل 14 يومًا، متوسط 20 تشغيلًا. الأقل أفضل.'), { x: bx, y: ry0 + 6 * rh + 0.05, w: 5, h: 0.3, size: 11.5, color: K.ink3 });
    // focal difference
    tag('c2', 2);
    const fx = 8.75;
    T(s, '−1.65', { x: fx, y: 2.05, w: W - M - fx, h: 1.2, size: 80, num: 'x', color: K.jadeInk, ltr: true, align: ar ? 'right' : 'left' });
    T(s, L('short lines per 14 days vs largest gap first', 'بندًا ناقصًا أقل كل 14 يومًا مقارنة بأكبر فجوة أولًا'), { x: fx, y: 3.25, w: W - M - fx, h: 0.55, size: 14, f: 's', color: K.ink });
    T(s, L(`95% CI ${'−2.32'} to ${'−0.98'}. Against ABC: ${'−0.80'} (${'−1.28'} to ${'−0.32'}).`, `فترة الثقة 95%: من ${iso('−2.32')} إلى ${iso('−0.98')}. ومقارنةً بعدّ ABC الدوري: ${iso('−0.80')}، بفترة ثقة من ${iso('−1.28')} إلى ${iso('−0.32')}.`), { x: fx, y: 3.85, w: W - M - fx, h: 0.6, size: 12.5, color: K.ink2 });
    T(s, L(`The model adds ${'−0.15'} (${'−0.31'} to 0.01): not significant, so the rules are the default.`, `يضيف النموذج ${iso('−0.15')} فقط، بفترة ثقة من ${iso('−0.31')} إلى 0.01، أي دون دلالة إحصائية، لذا تبقى القواعد هي الافتراضي.`), { x: fx, y: 4.5, w: W - M - fx, h: 0.6, size: 12.5, color: K.ink2 });
    untag();
    // FLOW KPI strip: the brief's baseline and target, then what our evidence says (synthetic) or that it is not simulated.
    tag('c3', 0);
    Ln(s, { x1: M, y1: 5.72, x2: W - M, y2: 5.72, color: K.lineL, lw: 0.75 });
    T(s, L("FLOW's four KPIs", 'مؤشرات فلو الأربعة'), { x: M, y: 5.82, w: 2.2, h: 0.3, size: 14, f: 's', color: K.ink });
    T(s, L('Baseline to target, from the brief', 'من خط الأساس إلى الهدف، كما في وثيقة التحدي'), { x: M, y: 6.13, w: 2.05, h: 0.5, size: 11, color: K.ink3 });
    const kpis = [
      { k: L('Inventory accuracy', 'دقة المخزون'), v: L('96.8% to 99.5%+', `${iso('96.8%')} إلى ${iso('99.5%+')}`), n: L('Simulated: ABC keeps records more accurate, 90.8% vs 84.9%', `في المحاكاة: عدّ ABC أدق للسجلات، ${iso('90.8%')} مقابل ${iso('84.9%')}`), sim: true },
      { k: L('Oversold lines a month', 'البنود المبيعة بلا مخزون شهريًا'), v: L('149 to under 40', '149 إلى أقل من 40'), n: L('Simulated: short lines 4.90 to 3.20 per 14 days, −35%', `في المحاكاة: من 4.90 إلى 3.20 بندًا ناقصًا كل 14 يومًا، ${iso('−35%')}`), sim: true },
      { k: L('Adjustment value', 'قيمة التسويات'), v: L('118 to under 50', '118 إلى أقل من 50'), n: L('An index. Not simulated; same-day damage and return booking', 'مؤشر، لم يُحاكَ. تسجيل التالف والمرتجع فورًا') },
      { k: L('Time to resolve a gap', 'زمن حل الفرق'), v: L('6.5 days to 2 or less', '6.5 أيام إلى يومين'), n: L('Not simulated. Cases open with the evidence attached', 'لم يُحاكَ. الحالة تُفتح ومعها الدليل') },
    ];
    const kx0 = M + 2.3, kw = (W - M - kx0) / 4;
    kpis.forEach((k, i) => {
      const x = kx0 + i * kw;
      Ln(s, { x1: x - 0.12, y1: 5.85, x2: x - 0.12, y2: 6.88, color: K.lineL, lw: 0.75 });
      T(s, k.k, { x, y: 5.82, w: kw - 0.22, h: 0.28, size: 13, f: 's', color: K.ink3 });
      T(s, k.v, { x, y: 6.08, w: kw - 0.22, h: 0.32, size: ar ? 15 : 16, f: 'x', color: K.ink });
      T(s, k.n, { x, y: 6.42, w: kw - 0.22, h: 0.46, size: 10.5, color: k.sim ? K.jadeInk : K.amberL });
    });
    untag();
    provenance(s, bg, L("Bars: synthetic simulation (artifacts/lab/saved-run-v1.json). Baselines (illustrative) and targets: FLOW's brief. No FLOW outcomes yet.", 'الأعمدة: محاكاة اصطناعية (artifacts/lab/saved-run-v1.json). خطوط الأساس (توضيحية) والأهداف: وثيقة فلو. لا نتائج من فلو بعد.'));
    folio(s, bg, slideNo);
    notes(s, 's5');
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.1 }, { id: 'c2', effect: 'wipe', stagger: 0.15 }, { id: 'c3', effect: 'fade' }]);
  }

  // ============ S6 (sand): adoption ============
  {
    const bg = K.sand;
    const s = slide(bg, L('Pitch', 'العرض'), 'sand');
    title(s, bg, L('Start without replacing existing systems', 'نبدأ دون استبدال الأنظمة القائمة'), 11);
    const stages = [
      { t: L('Authorised exports', 'ملفات تصدير معتمدة'), d: L('Read-only ERP and WMS files for one zone', 'ملفات ERP وWMS للقراءة فقط لمنطقة واحدة') },
      { t: L('Shadow-mode reconciliation', 'مطابقة في وضع الظل'), d: L('Daily three-way check; each count logged against the book quantity', 'مطابقة ثلاثية يومية، وكل عدّ يُسجَّل مقابل الكمية الدفترية') },
      { t: L('Controlled pilot', 'تجربة مضبوطة'), d: L('Planned blind counts plus a fixed random-audit share', 'عدّ أعمى مخطَّط مع نسبة تدقيق عشوائي ثابتة') },
      { t: L('Evaluation and calibration', 'تقييم ومعايرة'), d: L("Retrain on FLOW history; measure against FLOW's four KPI targets", 'إعادة تدريب على بيانات فلو والقياس على أهداف مؤشراتها الأربعة') },
      { t: L('Authorised integration', 'تكامل معتمد'), d: L('Only after sign-off; still no automatic adjustments', 'بعد الموافقة فقط، ودون أي تسوية تلقائية') },
    ];
    const sy = 1.95, sw = CW / 5;
    Ln(s, { x1: M + 0.11, y1: sy, x2: W - M - sw + 0.11, y2: sy, color: K.lineS, lw: 1.25 });
    stages.forEach((st, i) => {
      const x = M + i * sw;
      tag('c1', i);
      if (i) Ln(s, { x1: M + 0.11, y1: sy, x2: x + 0.11, y2: sy, color: K.jadeInk, lw: 2.5 });
      O(s, { x, y: sy - 0.11, w: 0.22, h: 0.22, fill: K.jadeInk });
      T(s, st.t, { x, y: sy + 0.28, w: sw - 0.25, h: 0.6, size: 16, f: 's', color: K.ink });
      T(s, st.d, { x, y: sy + 0.9, w: sw - 0.3, h: 0.8, size: 13, color: K.ink2 });
      untag();
    });
    tag('c1', 5);
    R(s, { x: M + sw, y: sy - 0.55, w: sw * 2 - 0.25, h: 0.3, fill: 'E6DCC3', r: 0.05 });
    T(s, L('4 to 6 weeks, one zone, shadow mode', 'من 4 إلى 6 أسابيع، منطقة واحدة، وضع الظل'), { x: M + sw + 0.12, y: sy - 0.55, w: sw * 2 - 0.4, h: 0.3, size: 12, f: 's', color: K.ink2, valign: 'middle' });
    untag();
    // product evidence + guardrails
    const ey = 4.2, ew = 3.62, eh = ew * (1390 / 2352);
    [['ev-recon', L('Daily reconciliation report', 'تقرير المطابقة اليومية')], ['ev-exceptions', L('Exception dashboard, by likely cause', 'لوحة الاستثناءات حسب السبب المرجّح')]].forEach(([img, label], i) => {
      const x = M + i * (ew + 0.3);
      tag('c2', i);
      T(s, label, { x, y: ey - 0.36, w: ew, h: 0.3, size: 13, f: 's', color: K.ink });
      R(s, { x: x - 0.02, y: ey - 0.02, w: ew + 0.04, h: eh + 0.04, fill: K.lineS });
      I(s, shot(img), { x, y: ey, w: ew, h: eh, alt: label });
      untag();
    });
    const gx = M + 2 * (ew + 0.3) + 0.2, gw = W - M - gx;
    tag('c2', 2);
    T(s, L('Safety and oversight', 'السلامة والرقابة'), { x: gx, y: ey - 0.36, w: gw, h: 0.3, size: 13, f: 's', color: K.ink });
    const guards = [
      L('Read-only on ERP and WMS', 'قراءة فقط من ERP وWMS'),
      L('Blind counts: the expected quantity is never shown', 'عدّ أعمى: لا تُعرض الكمية المتوقعة أبدًا'),
      L('The proposer cannot approve; admins cannot bypass', 'لا يعتمد المقترِح اقتراحه، ولا يتجاوز المدير الضوابط'),
      L('Every change has an audit trail', 'لكل تغيير سجل تدقيق'),
      L('The core runs with the AI offline', 'النواة تعمل مع توقف الذكاء الاصطناعي'),
    ];
    guards.forEach((g, i) => {
      O(s, { x: gx, y: ey + 0.1 + i * 0.5, w: 0.11, h: 0.11, fill: K.jadeInk });
      T(s, g, { x: gx + 0.22, y: ey + i * 0.5, w: gw - 0.22, h: 0.48, size: 13, color: K.ink });
    });
    untag();
    provenance(s, bg, L('Product screens from the synthetic demo tenant. The 4 to 6 week shadow pilot is our proposal, to agree with FLOW.', 'شاشات المنتج من مستأجر العرض الاصطناعي. تجربة الظل من 4 إلى 6 أسابيع مقترح منا يُتفق عليه مع فلو.'));
    folio(s, bg, slideNo);
    notes(s, 's6');
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.12 }, { id: 'c2', effect: 'fade', stagger: 0.15 }]);
  }

  // ============ S7 (night): the close ============
  {
    const bg = K.night;
    const s = slide(bg, L('Pitch', 'العرض'), 'node');
    T(s, L('Protect the next shipment,', 'نحمي الشحنة القادمة،'), { x: M, y: 0.9, w: 10, h: 0.85, size: 44, f: 'x', color: K.ivory });
    T(s, L('not just the inventory record.', 'لا مجرد أرقام المخزون.'), { x: M, y: 1.75, w: 10, h: 0.85, size: 44, f: 'x', color: K.mutedD });
    const ny = 4.75, nx = 6.1;
    tag('a1', 0);
    RAILS.forEach((r, i) => {
      const y = ny - 0.5 + i * 0.5;
      R(s, { x: M, y: y - 0.035, w: 3.6, h: 0.07, fill: r.d });
      Ln(s, { x1: M + 3.6, y1: y, x2: nx, y2: ny, color: r.d, lw: 5 });
      T(s, r.label, { x: M, y: y - 0.36, w: 1.5, h: 0.28, size: 12, f: 's', color: r.d });
    });
    tag('a1', 1);
    O(s, { x: nx - 0.3, y: ny - 0.3, w: 0.6, h: 0.6, fill: K.jade });
    R(s, { x: nx + 0.3, y: ny - 0.035, w: 0.9, h: 0.07, fill: K.jade });
    T(s, L('One verified decision, made by a person', 'قرار واحد متحقَّق منه، يتخذه إنسان'), { x: nx - 1.6, y: ny + 0.45, w: 3.2, h: 0.6, size: 14, f: 's', color: K.jadeL, align: 'center' });
    tag('c1', 0);
    const bx = 8.15, bw = W - M - bx;
    T(s, [
      { text: 'TALAFI', options: { fontFace: 'Manrope ExtraBold', bold: false } },
      { text: '  |  ', options: { fontFace: 'Manrope', bold: false, color: K.mutedD } },
      { text: 'تلافي', options: { fontFace: 'IBM Plex Sans Arabic', bold: true } },
    ], { x: bx, y: 3.75, w: bw, h: 0.8, size: 38, f: 'x', color: K.ivory, align: 'left', rtl: true });
    T(s, 'Predict. Prioritize. Prevent.', { x: bx, y: 4.6, w: bw, h: 0.45, size: 20, num: 's', color: K.jadeL, ltr: true, align: 'left' });
    T(s, 'نتنبأ بالخلل، ونستبق أثره.', { x: bx, y: 5.1, w: bw, h: 0.55, size: 22, fontAr: true, color: K.ivory, rtl: true, align: 'left' });
    untag();
    folio(s, bg, slideNo, false);
    notes(s, 's7');
    motion('fade', [{ id: 'a1', effect: 'wipe', delay: 0.4, stagger: 0.3 }, { id: 'c1', effect: 'fade', stagger: 0.15 }]);
  }

  // ============ S8 (forest): end slide, the site's logo as the sign-off ============
  {
    const bg = K.forest;
    const s = slide(bg, L('End', 'الختام'), 'end');
    I(s, `v3/mark-dark${ar ? '-rtl' : ''}.png`, { x: M, y: 0.7, w: 0.62, h: 0.62, alt: 'TALAFI' });
    T(s, [
      { text: 'TALAFI', options: { fontFace: 'Manrope ExtraBold', bold: false, charSpacing: 2 } },
      { text: '  |  ', options: { fontFace: 'Manrope', bold: false, color: K.lineD } },
      { text: 'تلافي', options: { fontFace: 'IBM Plex Sans Arabic', bold: true } },
    ], { x: M + 0.8, y: 0.74, w: 4.5, h: 0.55, size: 24, color: K.ivory, align: 'left', valign: 'middle', rtl: true });
    T(s, L('Thank you.', 'شكرًا لكم.'), { x: M, y: 2.2, w: 7, h: 1.1, size: 66, f: 'x', color: K.ivory });
    T(s, L('Questions are welcome.', 'يسعدنا تلقي أسئلتكم.'), { x: M, y: 3.35, w: 7, h: 0.6, size: 26, f: 's', color: K.mutedD });
    T(s, 'Predict. Prioritize. Prevent.', { x: M, y: 4.15, w: 7, h: 0.45, size: 20, num: 's', color: K.jadeL, ltr: true, align: 'left' });
    // Live demo: the QR on an ivory tile, as the site shows it.
    const qx = M, qy = 5.2, qs = 1.2;
    R(s, { x: qx, y: qy, w: qs, h: qs, fill: K.white, r: 0.06 });
    I(s, 'brand/qr-demo.png', { x: qx + 0.07, y: qy + 0.07, w: qs - 0.14, h: qs - 0.14, alt: 'talafi-demo.netlify.app/demo' });
    T(s, L('Try the live demo', 'جرّب العرض الحي'), { x: qx + qs + 0.3, y: qy + 0.1, w: 5, h: 0.4, size: 17, f: 's', color: K.ivory });
    T(s, 'talafi-demo.netlify.app/demo', { x: qx + qs + 0.3, y: qy + 0.5, w: 5, h: 0.32, size: 14, num: 's', color: K.jadeL, ltr: true, align: 'left' });
    T(s, L('Synthetic data. No model service there, so plans use the fallback solver.', 'بيانات اصطناعية، ودون خدمة النموذج هناك، فتستخدم الخطط المحلّل الاحتياطي.'), { x: qx + qs + 0.3, y: qy + 0.84, w: 5.6, h: 0.32, size: 11.5, color: K.mutedD });
    folio(s, bg, slideNo, false);
    s.addNotes(L('End slide. The QR code opens the live demo. Move to the next slide, Q&A / Judging, for questions.', 'شريحة الختام. رمز QR يفتح العرض الحي. انتقل إلى الشريحة التالية (الأسئلة والتحكيم) لتلقي الأسئلة.'));
    motion('fade');
  }

  // ============ S9, S10 (forest): the organisers' closing slides ============
  // Required by the judges: "Q&A / Judging", then "Up Next: Team (N)" naming the team that presents after us.
  // The English wording is the organisers' and stays in both decks; the Arabic deck adds a translation under it.
  const NEXT_TEAM = 3;
  function signoff(head, sub, note) {
    const bg = K.forest;
    const s = slide(bg, L('Judging', 'التحكيم'), 'end');
    I(s, `v3/mark-dark${ar ? '-rtl' : ''}.png`, { x: M, y: 0.7, w: 0.62, h: 0.62, alt: 'TALAFI' });
    T(s, [
      { text: 'TALAFI', options: { fontFace: 'Manrope ExtraBold', bold: false, charSpacing: 2 } },
      { text: '  |  ', options: { fontFace: 'Manrope', bold: false, color: K.lineD } },
      { text: 'تلافي', options: { fontFace: 'IBM Plex Sans Arabic', bold: true } },
    ], { x: M + 0.8, y: 0.74, w: 4.5, h: 0.55, size: 24, color: K.ivory, align: 'left', valign: 'middle', rtl: true });
    T(s, head, { x: M, y: 2.75, w: 11, h: 1.3, size: 80, num: 'x', color: K.ivory, ltr: true, align: 'left', valign: 'middle' });
    if (ar) T(s, sub, { x: M, y: 4.2, w: 11, h: 0.7, size: 30, f: 's', color: K.mutedD });
    folio(s, bg, slideNo, false);
    s.addNotes(note);
    motion('fade');
  }
  signoff('Q&A / Judging', 'الأسئلة والتحكيم',
    L('Questions and judging. Stay on this slide; the answers are in presentation/Judge_QA_EN.md.', 'الأسئلة والتحكيم. ابقَ على هذه الشريحة؛ الإجابات في presentation/Judge_QA_AR.md.'));
  signoff(`Up Next: Team (${NEXT_TEAM})`, `الفريق التالي: الفريق ${NEXT_TEAM}`,
    L(`Hand over to Team ${NEXT_TEAM}.`, `سلّم المنصة للفريق ${NEXT_TEAM}.`));

  return { pres, ANIM };
}

async function main() {
  const which = process.argv[2] || 'all';
  const print = process.argv.includes('--print');
  const langs = which === 'all' ? ['en', 'ar'] : [which];
  const { applyTheme } = require(process.env.PPTX_APPLY_THEME);
  const outDir = print ? (process.env.PRINT_DIR || path.join(ROOT, 'build-v3', 'print')) : ROOT;
  fs.mkdirSync(outDir, { recursive: true });
  for (const lang of langs) {
    const { pres, ANIM } = build(lang, print);
    const file = path.join(outDir, `TALAFI_Pitch_${lang.toUpperCase()}.pptx`);
    await pres.writeFile({ fileName: file });
    await applyTheme(file, { ...THEME, headFontFace: lang === 'ar' ? 'IBM Plex Sans Arabic' : THEME.headFontFace, bodyFontFace: lang === 'ar' ? 'IBM Plex Sans Arabic' : THEME.bodyFontFace });
    if (ANIM.length) await addMotion(file, ANIM, lang === 'ar');
    console.log('wrote', file);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
