// TALAFI pitch deck: 7 content slides, an end slide, and the organisers' "Q&A / Judging" and "Up Next" slides, on backgrounds drawn from the site's brand (backgrounds.mjs).
// Content merges our v3 deck (product, simulation, pilot ask) with the team's v4 deck (FLOW's log, data, floor rules, 06:00 report),
// with v4's factual slips corrected against FLOW's Challenge 3 brief.
// English and Arabic (right-to-left, mirrored layouts), editable text, local assets.
// Usage: node build.js [en|ar|all] [--print]   (--print writes the motion-free copy used for the PDFs)
// Layout coordinates are written left to right in inches; the Arabic deck mirrors every x.
// Every figure is in FLOW's brief, PRESENTATION_FACTS.md, docs/evaluation.md or the demo data; see SOURCES-v3.md.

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

  const nb = (x) => (ar ? x : x.replace(/(\d) (Nov|Jun|Dec|h|min|days)\b/g, '$1\u00A0$2'));
  function T(s, t, o) {
    // Arabic paragraphs made of several runs need the direction on each run, or LibreOffice lays them out left to right.
    // Lockups that set rtl themselves keep their own run order.
    const runDir = ar && !o.ltr && !o.rtl;
    t = Array.isArray(t)
      ? t.map((r) => ({ text: nb(r.text), options: runDir ? { rtlMode: true, lang: 'ar-SA', ...(r.options || {}) } : r.options }))
      : nb(t);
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

  // ============ S2 (ivory): the A-1187 log rebuilt, every split with its earliest catch point ============
  {
    const bg = K.ivory;
    const s = slide(bg, L('Pitch', 'العرض'), 'ivory');
    title(s, bg, L('The true stock was 30, not 120', 'المخزون الحقيقي كان 30 لا 120'), 9.4);
    T(s, L("We rebuilt FLOW's A-1187 log, events 1 to 18. Undo each split and the WMS and the ERP land on the same number.", 'أعدنا بناء سجل الصنف A-1187 من وثيقة فلو، الأحداث من 1 إلى 18. صحّح كل انحراف، فيتفق WMS وERP على الرقم نفسه.'), { x: M, y: 1.3, w: 8.75, h: 0.6, size: 15, color: K.ink2 });
    const X = { split: M, cause: M + 3.0, wms: M + 4.75, erp: M + 5.5, ctc: M + 6.5 }, TW = 8.75, CTW = TW - 6.5;
    const head = (t, x, w, color, al2) => T(s, t, { x, y: 2.0, w, h: 0.3, size: 11.5, f: 's', color: color || K.ink3, align: al2 || 'left', valign: 'bottom' });
    head(L('Split in the log', 'الانحراف في السجل'), X.split, 2.9);
    head(L("FLOW's cause", 'السبب حسب فلو'), X.cause, 1.7);
    head('WMS', X.wms, 0.7, K.wmsL, 'right');
    head('ERP', X.erp, 0.7, K.erpL, 'right');
    head(L('Earliest catch', 'أبكر نقطة اكتشاف'), X.ctc, CTW);
    Ln(s, { x1: M, y1: 2.34, x2: M + TW, y2: 2.34, color: K.ink3, lw: 0.75 });
    const num = (t, x, y, h, color, size = 15) => T(s, t, { x, y, w: 0.7, h, size, num: 's', color, align: 'right', valign: 'middle', ltr: true });
    // The position everyone sees on Monday
    T(s, L('Position, Mon 16 Nov 09:15', 'الوضع، الإثنين 16 نوفمبر 09:15'), { x: X.split, y: 2.38, w: 2.9, h: 0.46, size: 13.5, f: 's', color: K.ink, valign: 'middle' });
    num('64', X.wms, 2.38, 0.46, K.wmsL);
    num('120', X.erp, 2.38, 0.46, K.erpL);
    T(s, L('Found at the pick face: shelf 18', 'اكتُشف عند الالتقاط: على الرف 18'), { x: X.ctc, y: 2.38, w: CTW, h: 0.46, size: 12, color: K.riskL, valign: 'middle' });
    const rows = [
      { t: L('GR 90413 posted twice', 'استلام GR 90413 رُحّل مرتين'), d: L('Wed 4 Nov 10:15, event 6', 'الأربعاء 4 نوفمبر 10:15، الحدث 6'), c: L('Double posting', 'ترحيل مزدوج'), k: K.erpL, wms: '', erp: '−48', at: L('At the posting: the ERP rejects a repeat reference', 'عند الترحيل: يرفض ERP المرجع المكرر') },
      { t: L('SO 32105 missed by the ERP', 'الطلب SO 32105 لم يصل إلى ERP'), d: L('Sun 15 Nov 23:00, event 16', 'الأحد 15 نوفمبر 23:00، الحدث 16'), c: L('Posting delay', 'تأخر الترحيل'), k: K.erpL, wms: '', erp: '−8', at: L('At 00:30, 16 Nov: alert on the failed batch', 'الساعة 00:30 يوم 16: تنبيه بفشل الدفعة') },
      { t: L('30 damaged units in Recovery', '30 وحدة تالفة في منطقة الاسترداد'), d: L('Mon 9 Nov 15:10, event 9', 'الإثنين 9 نوفمبر 15:10، الحدث 9'), c: L('Unrecorded damage', 'تالف لم يُسجَّل'), k: K.shelfL, wms: '−30', erp: '−30', at: L('At the damage: scan into Recovery', 'عند التلف: مسح ضوئي قبل دخول الاسترداد') },
      { t: L('16 units shipped as A-1178', '16 وحدة شُحنت على أنها A-1178'), d: L('Thu 12 Nov 09:30, event 12', 'الخميس 12 نوفمبر 09:30، الحدث 12'), c: L('Picking error', 'خطأ التقاط'), k: K.shelfL, wms: '−16', erp: '−16', at: L('At the pick: scan the carton, not the label', 'عند الالتقاط: مسح الكرتونة لا ملصق الموقع') },
      { t: L('12 returns from Store 198', '12 مرتجعًا من المتجر 198'), d: L('Sat 14 Nov 12:30, event 14', 'السبت 14 نوفمبر 12:30، الحدث 14'), c: L('Returns not booked', 'مرتجع لم يُسجَّل'), k: K.shelfL, wms: '+12', erp: '+12', at: L('At the returns desk: book to a hold', 'عند مكتب المرتجعات: تسجيل في موقع حجز') },
    ];
    rows.forEach((r, i) => {
      const y = 2.9 + i * 0.6;
      tag('c1', i);
      Ln(s, { x1: M, y1: y - 0.03, x2: M + TW, y2: y - 0.03, color: K.lineL, lw: 0.5 });
      T(s, r.t, { x: X.split, y: y + 0.02, w: 2.95, h: 0.3, size: 13.5, f: 's', color: K.ink });
      T(s, r.d, { x: X.split, y: y + 0.3, w: 2.9, h: 0.24, size: 10.5, color: K.ink3 });
      T(s, r.c, { x: X.cause, y, w: 1.7, h: 0.56, size: 12.5, f: 's', color: r.k, valign: 'middle' });
      if (r.wms) num(iso(r.wms), X.wms, y, 0.56, K.wmsL);
      num(iso(r.erp), X.erp, y, 0.56, K.erpL);
      T(s, r.at, { x: X.ctc, y, w: CTW, h: 0.56, size: 12, color: K.ink2, valign: 'middle' });
      untag();
    });
    tag('c2', 0);
    R(s, { x: M, y: 5.93, w: TW, h: 0.44, fill: 'E3ECE7' });
    T(s, L('After every correction', 'بعد كل التصحيحات'), { x: X.split + 0.1, y: 5.93, w: 2.8, h: 0.44, size: 13.5, f: 's', color: K.ink, valign: 'middle' });
    num('30', X.wms, 5.93, 0.44, K.jadeInk, 16);
    num('30', X.erp, 5.93, 0.44, K.jadeInk, 16);
    T(s, L('Shelf 18 + 12 returns = 30', 'الرف 18 + 12 مرتجعًا = 30'), { x: X.ctc, y: 5.93, w: CTW, h: 0.44, size: 12.5, f: 's', color: K.jadeInk, valign: 'middle' });
    T(s, L('Shelf vs WMS, 46 = 30 damaged + 16 mispicked. WMS vs ERP, 56 = 48 posted twice + 8 never posted.', 'بين الرف وWMS ‏46 = 30 تالفة + 16 التُقطت خطأً. وبين WMS وERP ‏56 = 48 رُحّلت مرتين + 8 لم تُرحَّل.'), { x: M, y: 6.45, w: TW, h: 0.4, size: 12.5, color: K.ink, valign: 'middle' });
    // The answer
    tag('c2', 1);
    const PX = 9.95, PW = W - M - PX;
    T(s, '30', { x: PX, y: 1.95, w: PW, h: 1.25, size: 96, num: 'x', color: K.jadeInk, ltr: true, align: ar ? 'right' : 'left', valign: 'top' });
    T(s, L('units really available on Monday at 07:40', 'وحدة متاحة فعلًا يوم الإثنين الساعة 07:40'), { x: PX, y: 3.2, w: PW, h: 0.55, size: 14, f: 's', color: K.ink });
    T(s, L('if the 12 returns pass inspection', 'إن اجتازت المرتجعات الاثنتا عشرة الفحص'), { x: PX, y: 3.75, w: PW, h: 0.3, size: 11.5, color: K.ink3 });
    Ln(s, { x1: PX, y1: 4.17, x2: W - M, y2: 4.17, color: K.lineL, lw: 0.75 });
    T(s, L('Still in the building', 'ما زال داخل المبنى'), { x: PX, y: 4.27, w: PW, h: 0.3, size: 13, f: 's', color: K.ink });
    T(s, L('30 in Recovery: book them to a blocked damage location. 12 in the returns area: book to a hold, inspect, put away.', '30 في منطقة الاسترداد: تُسجَّل في موقع محجوز للتالف. و12 في منطقة المرتجعات: تُسجَّل في موقع حجز، ثم تُفحص وتُخزَّن.'), { x: PX, y: 4.58, w: PW, h: 1.05, size: 12, color: K.ink2 });
    T(s, L('Promise 30, warn the store before the dock: 10 short, not 22.', 'نَعِد بثلاثين ونُبلغ المتجر قبل الرصيف: ينقص 10 لا 22.'), { x: PX, y: 5.7, w: PW, h: 0.7, size: 12, f: 's', color: K.riskL });
    untag();
    provenance(s, bg, L("Balances from the A-1187 log in FLOW's Challenge 3 brief (events 1 to 18). Catch points assume the floor rules on slide 4.", 'الأرصدة من سجل الصنف A-1187 في وثيقة التحدي الثالث من فلو (الأحداث 1 إلى 18). نقاط الاكتشاف تفترض قواعد الأرضية في الشريحة 4.'));
    folio(s, bg, slideNo);
    notes(s, 's2');
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.12 }, { id: 'c2', effect: 'fade', stagger: 0.2 }]);
  }

  // ============ S3 (ivory): FLOW's six months, and the two causes to fix first ============
  {
    const bg = K.ivory;
    const s = slide(bg, L('Pitch', 'العرض'), 'ivory');
    title(s, bg, L("FLOW's data: fix damage and picking errors first", 'بيانات فلو: نبدأ بالتالف وأخطاء الالتقاط'), 11.8);
    T(s, L("Six months, June to November: 1,015 discrepancies and 632 adjustments, by FLOW's six root causes.", 'ستة أشهر من يونيو إلى نوفمبر: 1,015 فرقًا و632 تسوية، موزعة على أسباب فلو الستة.'), { x: M, y: 1.3, w: 11.5, h: 0.4, size: 15, color: K.ink2 });
    // Colour says where the cause lives: on the floor (the shelf record, ochre) or in the interface (the ERP record, blue).
    const tone = { floor: [K.shelfL, 'EAD9B8'], ifc: [K.erpL, 'D2DFEB'], other: [K.ink3, 'DCE1DD'] };
    const rows = [
      { l: L('Posting delay', 'تأخر الترحيل'), d: 278, a: 69, t: 'ifc' },
      { l: L('Picking error', 'خطأ الالتقاط'), d: 231, a: 158, t: 'floor', hi: true },
      { l: L('Unrecorded damage', 'تالف لم يُسجَّل'), d: 191, a: 174, t: 'floor', hi: true },
      { l: L('Receiving discrepancy', 'فرق الاستلام'), d: 129, a: 89, t: 'other' },
      { l: L('Returns not booked', 'مرتجعات لم تُسجَّل'), d: 105, a: 73, t: 'other' },
      { l: L('Double posting', 'ترحيل مزدوج'), d: 81, a: 69, t: 'ifc' },
    ];
    const lw = 2.3, bx = M + 2.45, bw = 3.4, sc = bw / 278, y0 = 2.0, rh = 0.56;
    rows.forEach((r, i) => {
      const y = y0 + i * rh, [solid, tint] = tone[r.t];
      tag('c1', i);
      T(s, r.l, { x: M, y, w: lw, h: 0.42, size: 14, f: r.hi ? 's' : 'r', color: r.hi ? K.ink : K.ink2, align: 'right', valign: 'middle' });
      R(s, { x: bx, y: y + 0.07, w: r.d * sc, h: 0.28, fill: tint });
      R(s, { x: bx, y: y + 0.07, w: r.a * sc, h: 0.28, fill: solid });
      T(s, L(`${r.d} found, ${r.a} adjusted`, `${r.d} فرقًا، ${r.a} تسوية`), { x: bx + r.d * sc + 0.1, y, w: 2.1, h: 0.42, size: 12, color: K.ink2, valign: 'middle' });
      untag();
    });
    Ln(s, { x1: bx, y1: y0 - 0.02, x2: bx, y2: y0 + 6 * rh - 0.1, color: K.ink3, lw: 0.75 });
    T(s, L('Solid: adjusted. Light: found but not adjusted, often a late posting that corrected itself. Ochre: on the floor. Blue: in the interface.', 'الداكن: تسوية. الفاتح: فرق لم يحتج تسوية، غالبًا ترحيل متأخر صحّح نفسه. الأصفر الداكن: على الأرضية. الأزرق: في الواجهة.'), { x: M, y: 5.4, w: 8.0, h: 0.5, size: 11, color: K.ink3 });
    // Right: the answer to guiding question 1
    const PX = 9.05, PW = W - M - PX;
    const pick = (n, head, body, y) => {
      O(s, { x: PX, y: y + 0.03, w: 0.3, h: 0.3, fill: K.shelfL });
      T(s, n, { x: PX, y: y + 0.03, w: 0.3, h: 0.3, size: 12, num: 's', color: K.white, align: 'center', valign: 'middle', ltr: true });
      T(s, head, { x: PX + 0.42, y, w: PW - 0.42, h: 0.36, size: 16, f: 's', color: K.ink, valign: 'middle' });
      T(s, body, { x: PX + 0.42, y: y + 0.38, w: PW - 0.42, h: 0.55, size: 12, color: K.ink2 });
    };
    tag('c2', 0);
    pick('1', L('Unrecorded damage', 'التالف غير المسجَّل'), L(`191 found, 174 adjusted: 91%. Up 36% since June.`, `191 فرقًا و174 تسوية: 91%. ارتفع 36% منذ يونيو.`), 2.0);
    tag('c2', 1);
    pick('2', L('Picking error', 'خطأ الالتقاط'), L('231 found, 158 adjusted: 68%. Lookalikes stored side by side.', '231 فرقًا و158 تسوية: 68%. أصناف متشابهة متجاورة.'), 2.95);
    tag('c2', 2);
    T(s, L('Together, 332 of 632 adjustments: 53%. Both happen on the floor, so floor rules fix them.', 'معًا 332 من 632 تسوية: 53%. وكلاهما يقع على الأرضية، فتعالجه قواعد الأرضية.'), { x: PX, y: 3.9, w: PW, h: 0.75, size: 13, f: 's', color: K.ink });
    tag('c3', 0);
    Ln(s, { x1: PX, y1: 4.75, x2: W - M, y2: 4.75, color: K.lineL, lw: 0.75 });
    T(s, L('In parallel, at IT: the interface', 'وبالتوازي لدى تقنية المعلومات: الواجهة'), { x: PX, y: 4.85, w: PW, h: 0.32, size: 14, f: 's', color: K.erpL });
    T(s, L('Posting delay and double posting: 359 found, 35% of all, and why the ERP runs ahead of the WMS. No floor labour: reject repeat references, alert on a failed batch.', 'تأخر الترحيل والترحيل المزدوج: 359 فرقًا، 35% من الكل، وسبب تقدّم ERP على WMS. دون عمالة أرضية: رفض المرجع المكرر، وتنبيه عند فشل الدفعة.'), { x: PX, y: 5.2, w: PW, h: 1.0, size: 12, color: K.ink2 });
    tag('c3', 1);
    Ln(s, { x1: M, y1: 6.28, x2: W - M, y2: 6.28, color: K.lineL, lw: 0.75 });
    T(s, ar ? 'من يونيو إلى نوفمبر: الفروق من 150 إلى 200 (+33%)، والبنود المبيعة بلا مخزون من 118 إلى 149 (+26%). والمرتجعات غير المسجّلة الأسرع نموًا: +47%.' : 'Jun to Nov: discrepancies 150 to 200 (+33%), oversold lines 118 to 149 (+26%). Returns not booked grow fastest: +47%.', { x: M, y: 6.33, w: CW, h: 0.45, size: 13, f: 's', color: K.ink, valign: 'middle' });
    untag();
    provenance(s, bg, L("Source: FLOW's Challenge 3 brief, Tables A to C, Jun to Nov 2026.", 'المصدر: وثيقة التحدي الثالث من فلو، الجداول A إلى C، من يونيو إلى نوفمبر 2026.'));
    folio(s, bg, slideNo);
    notes(s, 's3');
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.08 }, { id: 'c2', effect: 'fade', stagger: 0.2 }, { id: 'c3', effect: 'fade', stagger: 0.2 }]);
  }

  // ============ S4 (sand): five same-day floor rules ============
  {
    const bg = K.sand;
    const s = slide(bg, L('Pitch', 'العرض'), 'sand');
    title(s, bg, L('What changes on the floor on Monday', 'ما الذي يتغيّر على الأرضية يوم الإثنين'), 11);
    T(s, L('Five same-day rules. Rules 2 and 3 are the damage and returns controls the brief asks for. Each is a scan step, not paperwork, and each closes a split in A-1187.', 'خمس قواعد في اليوم نفسه، منها ضوابط التالف والمرتجعات التي تطلبها الوثيقة (2 و3). كل قاعدة خطوة مسح ضوئي لا أوراق، وكل واحدة تغلق انحرافًا في A-1187.'), { x: M, y: 1.28, w: 11, h: 0.6, size: 14.5, color: K.ink2 });
    const X = { rule: M + 0.5, own: M + 6.35, a: M + 8.45 };
    const head = (t, x, w) => T(s, t, { x, y: 1.98, w, h: 0.3, size: 11.5, f: 's', color: K.ink3, valign: 'bottom' });
    head(L('The rule', 'القاعدة'), X.rule, 5.7);
    head(L('Owner', 'المسؤول'), X.own, 1.95);
    head(L('On A-1187', 'على الصنف A-1187'), X.a, CW - 8.45);
    Ln(s, { x1: M, y1: 2.32, x2: W - M, y2: 2.32, color: K.ink3, lw: 0.75 });
    const rules = [
      { k: L('Receiving. ', 'الاستلام. '), r: L('Blind count against the ASN at the check area. Any variance is booked before put-away.', 'عدّ أعمى مقابل إشعار الشحن المسبق في منطقة الفحص، وأي فرق يُسجَّل قبل التخزين.'), o: L('Receiver', 'موظف الاستلام'), a: L('96 of 96, clean. Still 129 receiving gaps in six months.', '96 من 96، سليم. ومع ذلك 129 فرق استلام في ستة أشهر.') },
      { k: L('Damage. ', 'التالف. '), r: L('No carton enters Recovery without a scan: article, quantity, location, photo, then a blocked location.', 'لا تدخل كرتونة منطقة الاسترداد دون مسح: الصنف والكمية والموقع وصورة، ثم موقع محجوز.'), o: L('Whoever moves it', 'من ينقلها'), a: L('30 units booked on 9 Nov, not found on 16 Nov.', 'تُسجَّل الوحدات الثلاثون يوم 9 نوفمبر، لا تُكتشف يوم 16.') },
      { k: L('Returns. ', 'المرتجعات. '), r: L('Scan into a returns hold on arrival: in stock, not sellable. Put away within 24 h or it turns red.', 'مسح إلى موقع حجز المرتجعات عند الوصول: ضمن المخزون وغير قابلة للبيع. تُخزَّن خلال 24 ساعة وإلا تظهر بالأحمر.'), o: L('Returns desk', 'مكتب المرتجعات'), a: L('12 units visible on 14 Nov, not lost.', '12 وحدة ظاهرة يوم 14 نوفمبر، لا ضائعة.') },
      { k: L('Interface. ', 'الواجهة. '), r: L('The ERP rejects a second GR or SO with the same reference. A batch not confirmed by 00:30 raises an alert.', 'يرفض ERP استلامًا أو طلبًا ثانيًا بالمرجع نفسه، والدفعة التي لا تُؤكَّد بحلول 00:30 تطلق تنبيهًا.'), o: L('IT, interface owner', 'تقنية المعلومات، مالك الواجهة'), a: L('Duplicate stopped on 4 Nov. Failed batch flagged at 00:30 on 16 Nov.', 'يُوقف التكرار يوم 4 نوفمبر، ويُرصد فشل الدفعة الساعة 00:30 يوم 16.') },
      { k: L('Lookalikes. ', 'الأصناف المتشابهة. '), r: L('Scan the carton barcode, not the location label. Lookalikes never in adjacent slots.', 'مسح باركود الكرتونة لا ملصق الموقع، ولا تُوضع الأصناف المتشابهة في مواقع متجاورة.'), o: L('Picker, layout lead', 'المُلتقِط ومسؤول التخطيط'), a: L('Mispick caught on 12 Nov. The claim on 13 Nov triggers a count.', 'يُكتشف الخطأ يوم 12 نوفمبر، والمطالبة يوم 13 تطلق عدًّا.') },
    ];
    rules.forEach((r, i) => {
      const y = 2.38 + i * 0.72;
      tag('c1', i);
      if (i) Ln(s, { x1: M, y1: y - 0.03, x2: W - M, y2: y - 0.03, color: K.lineS, lw: 0.75 });
      O(s, { x: M, y: y + 0.13, w: 0.32, h: 0.32, fill: K.jadeInk });
      T(s, String(i + 1), { x: M, y: y + 0.13, w: 0.32, h: 0.32, size: 13, num: 's', color: K.white, align: 'center', valign: 'middle', ltr: true });
      T(s, [{ text: r.k, options: { fontFace: F.s[0], bold: F.s[1] } }, { text: r.r }], { x: X.rule, y: y + 0.04, w: 5.7, h: 0.62, size: 14, color: K.ink, valign: 'middle' });
      T(s, r.o, { x: X.own, y: y + 0.04, w: 1.95, h: 0.62, size: 13, f: 's', color: K.ink2, valign: 'middle' });
      T(s, r.a, { x: X.a, y: y + 0.04, w: CW - 8.45, h: 0.62, size: 12.5, color: K.ink2, valign: 'middle' });
      untag();
    });
    tag('c2', 0);
    R(s, { x: M, y: 6.08, w: CW, h: 0.62, fill: 'E6DCC3', r: 0.05 });
    T(s, [
      { text: L('Safety first. ', 'السلامة أولًا. '), options: { fontFace: F.s[0], bold: F.s[1] } },
      { text: L('Upper racks with an order picker, never by climbing. Counts in live aisles only outside release waves. Leaking or sharp cartons: cordon off and call the supervisor.', 'الرفوف العليا بآلة التقاط لا بالتسلق، والعدّ في الممرات النشطة خارج موجات الإطلاق فقط، والكراتين المسرّبة أو الحادة تُطوَّق ويُستدعى المشرف.') },
    ], { x: M + 0.2, y: 6.08, w: CW - 0.4, h: 0.62, size: 12.5, color: K.ink, valign: 'middle' });
    untag();
    provenance(s, bg, L("Our proposal for DC 407, built from FLOW's six root causes and the A-1187 log. Owners to agree with the site.", 'مقترح منا لمركز التوزيع 407، مبني على أسباب فلو الستة وسجل A-1187. المسؤولون يُتفق عليهم مع الموقع.'));
    folio(s, bg, slideNo);
    notes(s, 's4');
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.12 }, { id: 'c2', effect: 'fade' }]);
  }

  // ============ S5 (night): the 06:00 report on FLOW's log, then the first hour in the product ============
  {
    const bg = K.night;
    const s = slide(bg, L('Pitch', 'العرض'), 'quiet');
    title(s, bg, L('At 06:00, A-1187 is flagged 11 days early', 'تقرير 06:00 يرصد A-1187 قبل 11 يومًا'), 11.8);
    T(s, L("TALAFI reads the ERP and WMS exports and checks them every morning, replayed here on FLOW's own log. It writes to neither system, and it cannot see the shelf: the floor rules and blind counts cover that.", 'يقرأ تلافي ملفات ERP وWMS ويطابقها كل صباح، وهنا نعيد تشغيله على سجل فلو نفسه. لا يكتب في أي من النظامين، ولا يرى الرف، ولهذا وُضعت قواعد الأرضية والعدّ الأعمى.'), { x: M, y: 1.3, w: 11.6, h: 0.6, size: 13.5, color: K.mutedD });
    const X = [0, 1.6, 2.4, 3.2, 4.45, 8.25].map((o) => M + o), Wd = [1.6, 0.8, 0.8, 1.0, 3.7, CW - 8.25];
    const hd = [L('06:00 run', 'تشغيل 06:00'), 'ERP', 'WMS', L('Gap', 'الفرق'), L('Status raised', 'الحالة'), L('Case', 'الإجراء')];
    const hc = [K.mutedD, K.erpD, K.wmsD, K.mutedD, K.mutedD, K.mutedD];
    hd.forEach((t, i) => T(s, t, { x: X[i], y: 1.98, w: Wd[i], h: 0.28, size: 11, f: 's', color: hc[i], align: i >= 1 && i <= 3 ? 'right' : 'left', valign: 'bottom', ltr: i >= 1 && i <= 2 }));
    Ln(s, { x1: M, y1: 2.3, x2: W - M, y2: 2.3, color: K.lineD, lw: 0.75 });
    const rep = [
      { d: L('Thu 5 Nov', 'الخميس 5 نوفمبر'), e: '154', w: '106', g: '+48', st: L('Suspected duplicate', 'ازدواج مشتبه'), sc: K.amberD, c: L('GR 90413 posted twice', 'GR 90413 رُحّل مرتين') },
      { d: L('Tue 10 Nov', 'الثلاثاء 10 نوفمبر'), e: '136', w: '88', g: '+48', st: L('Suspected duplicate, open 5 days', 'ازدواج مشتبه، مفتوح منذ 5 أيام'), sc: K.amberD, c: L('Escalated to the supervisor', 'رُفع إلى المشرف') },
      { d: L('Mon 16 Nov', 'الإثنين 16 نوفمبر'), e: '120', w: '64', g: '+56', st: L('Suspected duplicate + posting overdue', 'ازدواج مشتبه + ترحيل متأخر'), sc: K.riskD, c: L('SO 32105 missing: hold the article', 'SO 32105 مفقود: حجز الصنف') },
    ];
    rep.forEach((r, i) => {
      const y = 2.33 + i * 0.37;
      tag('c1', i);
      T(s, r.d, { x: X[0], y, w: Wd[0], h: 0.36, size: 13, f: 's', color: K.ivory, valign: 'middle' });
      T(s, r.e, { x: X[1], y, w: Wd[1], h: 0.36, size: 14, num: 's', color: K.erpD, align: 'right', valign: 'middle', ltr: true });
      T(s, r.w, { x: X[2], y, w: Wd[2], h: 0.36, size: 14, num: 's', color: K.wmsD, align: 'right', valign: 'middle', ltr: true });
      T(s, iso(r.g), { x: X[3], y, w: Wd[3], h: 0.36, size: 14, num: 's', color: K.ivory, align: 'right', valign: 'middle', ltr: true });
      O(s, { x: X[4] + 0.05, y: y + 0.13, w: 0.1, h: 0.1, fill: r.sc });
      T(s, r.st, { x: X[4] + 0.25, y, w: Wd[4] - 0.25, h: 0.36, size: 12.5, color: r.sc, valign: 'middle' });
      T(s, r.c, { x: X[5], y, w: Wd[5], h: 0.36, size: 12.5, color: K.mutedD, valign: 'middle' });
      untag();
    });
    // The first hour: four owners, each on its product screen
    tag('c2', 0);
    T(s, L('First hour after an alert', 'الساعة الأولى بعد التنبيه'), { x: M, y: 3.52, w: 6, h: 0.32, size: 15, f: 's', color: K.ivory });
    Ln(s, { x1: M, y1: 3.98, x2: W - M, y2: 3.98, color: K.lineD, lw: 1.25 });
    untag();
    const hour = [
      { t: L('0 to 15 min', 'من 0 إلى 15 دقيقة'), o: L('Inventory controller', 'مراقب المخزون'), d: L('Acknowledges; checks the interface log, Recovery and the returns hold. No answer in 15 min: the supervisor.', 'يستلم التنبيه ويفحص سجل الواجهة والاسترداد وحجز المرتجعات. دون رد خلال 15 دقيقة: المشرف.'), img: 'ev-exceptions' },
      { t: L('15 to 30 min', 'من 15 إلى 30 دقيقة'), o: L('Client key user', 'المستخدم الرئيسي لدى العميل'), d: L("Holds the article's available-to-promise until the count is in. To agree with the client.", 'يوقف الكمية المتاحة للوعد لهذا الصنف حتى يصل العدّ. يُتفق عليه مع العميل.'), img: 's4-6-after' },
      { t: L('30 to 60 min', 'من 30 إلى 60 دقيقة'), o: L('Floor operator', 'عامل الأرضية'), d: L('Blind count of the location and its lookalike neighbour, at ground level only.', 'عدّ أعمى للموقع وجاره المتشابه، في المستوى الأرضي فقط.'), img: 's4-4-count' },
      { t: L('At 60 min', 'عند 60 دقيقة'), o: L('Supervisor', 'المشرف'), d: L('Tags one of the six causes and approves the fix. The proposer never approves.', 'يحدد أحد الأسباب الستة ويعتمد التصحيح، ولا يعتمد المقترِح اقتراحه.'), img: 's4-5-approved' },
    ];
    const cw = (CW - 3 * 0.3) / 4, ih = 1.5;
    hour.forEach((h, i) => {
      const x = M + i * (cw + 0.3);
      tag('c2', i + 1);
      O(s, { x: x - 0.0, y: 3.9, w: 0.16, h: 0.16, fill: K.jadeL });
      R(s, { x: x - 0.02, y: 4.12 - 0.02, w: cw + 0.04, h: ih + 0.04, fill: K.lineD });
      I(s, shot(h.img), { x, y: 4.12, w: cw, h: ih, alt: h.d });
      T(s, h.t, { x, y: 5.72, w: cw, h: 0.24, size: 11.5, f: 's', color: K.jadeL, valign: 'middle' });
      T(s, h.o, { x, y: 5.95, w: cw, h: 0.28, size: 13.5, f: 's', color: K.ivory, valign: 'middle' });
      T(s, h.d, { x, y: 6.25, w: cw, h: 0.68, size: 11, color: K.mutedD });
      untag();
    });
    provenance(s, bg, L("Report rows replay the A-1187 balances at 06:00. Screens: TALAFI on the synthetic demo tenant. First-hour owners: our proposal.", 'صفوف التقرير تعيد أرصدة A-1187 الساعة 06:00. الشاشات: تلافي على مستأجر العرض الاصطناعي. مسؤولو الساعة الأولى: مقترح منا.'));
    folio(s, bg, slideNo);
    notes(s, 's5');
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.2 }, { id: 'c2', effect: 'fade', stagger: 0.18 }]);
  }

  // ============ S6 (ivory): what to count each week, and the simulation ============
  {
    const bg = K.ivory;
    const s = slide(bg, L('Pitch', 'العرض'), 'ivory');
    title(s, bg, L('Same labour, fewer short orders', 'العمالة نفسها، ونقص أقل في الطلبات'));
    T(s, L('Which items to count each week, and where the counting minutes go.', 'أي الأصناف نعدّ كل أسبوع، وأين تذهب دقائق العدّ.'), { x: M, y: 1.3, w: 9, h: 0.4, size: 15, color: K.ink2 });
    const LW = 4.7;
    tag('c1', 0);
    T(s, L('The count list, rebuilt every Monday', 'قائمة العدّ، تُبنى من جديد كل إثنين'), { x: M, y: 1.95, w: LW, h: 0.32, size: 15, f: 's', color: K.ink });
    untag();
    const list = [
      [L('A-class movers', 'الأصناف سريعة الحركة (A)'), L('Weekly, not every 30 days.', 'أسبوعيًا، لا كل 30 يومًا.')],
      [L('Open exception or claim', 'استثناء أو مطالبة مفتوحة'), L('Counted within 24 hours.', 'تُعدّ خلال 24 ساعة.')],
      [L('Lookalike pairs', 'الأصناف المتشابهة'), L('Counted together: A-1187 with A-1178.', 'تُعدّ معًا: A-1187 مع A-1178.')],
      [L('Damage or returns in 7 days', 'تالف أو مرتجعات خلال 7 أيام'), L('Those locations join the list.', 'تنضم مواقعها إلى القائمة.')],
      [L('A fixed random share', 'نسبة عشوائية ثابتة'), L('Keeps the accuracy sample honest.', 'تُبقي عيّنة الدقة نزيهة.')],
    ];
    list.forEach(([k, d], i) => {
      const y = 2.42 + i * 0.6;
      tag('c1', i + 1);
      O(s, { x: M, y: y + 0.1, w: 0.12, h: 0.12, fill: K.jadeInk });
      T(s, k, { x: M + 0.25, y, w: LW - 0.25, h: 0.3, size: 14, f: 's', color: K.ink });
      T(s, d, { x: M + 0.25, y: y + 0.28, w: LW - 0.25, h: 0.28, size: 12.5, color: K.ink2 });
      untag();
    });
    tag('c1', 6);
    R(s, { x: M, y: 5.5, w: LW, h: 1.2, fill: 'E3ECE7', r: 0.05 });
    T(s, L('Then TALAFI sends the counts where the open orders are. Demo: 25 blind counts cover 42 of 50 open lines in 180 minutes; largest gap first covers 19.', 'ثم يوجّه تلافي العدّ إلى حيث الطلبات المفتوحة. في العرض: 25 عدًّا أعمى تغطي 42 من 50 بندًا مفتوحًا في 180 دقيقة، مقابل 19 لأكبر فجوة أولًا.'), { x: M + 0.18, y: 5.5, w: LW - 0.36, h: 1.2, size: 12.5, color: K.ink, valign: 'middle' });
    untag();
    // Simulation
    const RX = M + 5.25, RW = W - M - RX;
    T(s, L('Policy simulation: 20 synthetic warehouse runs of 14 days, every policy given the same 90 counting minutes a day.', 'محاكاة السياسات: 20 تشغيلًا لمستودع اصطناعي مدة كل منها 14 يومًا، وكل سياسة تحصل على 90 دقيقة عدّ يوميًا.'), { x: RX, y: 1.95, w: RW, h: 0.5, size: 12, color: K.ink3 });
    const rows = [
      { l: L('No verification', 'بلا عدّ'), v: 4.9, g: 'c2' },
      { l: L('Random counts', 'عدّ عشوائي'), v: 4.65, g: 'c2' },
      { l: L('Largest record gap first', 'أكبر فجوة أولًا'), v: 4.85, g: 'c2' },
      { l: L('ABC cycle counting', 'عدّ دوري ABC'), v: 4.0, g: 'c2', base: true },
      { l: L('TALAFI order-aware rules', 'قواعد تلافي المرتبطة بالطلبات'), v: 3.2, g: 'c3', hi: true },
      { l: L('TALAFI rules + risk model', 'قواعد تلافي مع نموذج الخطر'), v: 3.05, g: 'c3', hi: true },
    ];
    const lw = 2.55, bx = RX + 2.7, scale = 0.5, ry0 = 2.55, rh = 0.43;
    rows.forEach((r, i) => {
      const y = ry0 + i * rh;
      T(s, r.l, { x: RX, y, w: lw, h: 0.36, size: 13, f: r.hi || r.base ? 's' : 'r', color: r.hi ? K.jadeInk : r.base ? K.ink : K.ink2, align: 'right', valign: 'middle' });
      tag(r.g, r.g === 'c2' ? i : i - 4);
      R(s, { x: bx, y: y + 0.06, w: r.v * scale, h: 0.24, fill: r.hi ? K.jade : r.base ? K.ink3 : K.lineL });
      T(s, r.v.toFixed(2), { x: bx + r.v * scale + 0.08, y, w: 0.6, h: 0.36, size: 13.5, num: 's', color: r.hi ? K.jadeInk : K.ink2, valign: 'middle', ltr: true });
      untag();
    });
    Ln(s, { x1: bx, y1: ry0 - 0.02, x2: bx, y2: ry0 + 6 * rh - 0.05, color: K.ink3, lw: 0.75 });
    T(s, L('Short order lines per 14 days, mean of 20 runs. Lower is better.', 'بنود الطلبات الناقصة كل 14 يومًا، متوسط 20 تشغيلًا. الأقل أفضل.'), { x: RX, y: ry0 + 6 * rh + 0.04, w: RW, h: 0.28, size: 11, color: K.ink3, align: 'right' });
    tag('c3', 2);
    T(s, iso('−20%'), { x: RX, y: 5.5, w: 2.5, h: 0.9, size: 52, num: 'x', color: K.jadeInk, ltr: true, align: ar ? 'right' : 'left', valign: 'middle' });
    T(s, L(`short order lines against ABC cycle counting: 4.00 to 3.20. 95% CI ${'−1.28'} to ${'−0.32'} lines.`, `بنود ناقصة أقل مقارنة بعدّ ABC الدوري: من 4.00 إلى 3.20. فترة الثقة 95%: من ${iso('−1.28')} إلى ${iso('−0.32')} بند.`), { x: RX + 2.6, y: 5.52, w: RW - 2.6, h: 0.62, size: 12.5, f: 's', color: K.ink });
    T(s, L(`Against no counting, ${'−35%'}. The risk model adds ${'−0.15'}, not significant, so the rules stay the default.`, `ومقارنة بعدم العدّ ${iso('−35%')}. ويضيف نموذج الخطر ${iso('−0.15')} دون دلالة إحصائية، فتبقى القواعد هي الافتراضي.`), { x: RX + 2.6, y: 6.2, w: RW - 2.6, h: 0.6, size: 11.5, color: K.ink2 });
    untag();
    provenance(s, bg, L('Bars: synthetic simulation (artifacts/lab/saved-run-v1.json). Plan figures: TALAFI demo tenant, synthetic. No FLOW outcomes yet.', 'الأعمدة: محاكاة اصطناعية (artifacts/lab/saved-run-v1.json). أرقام الخطة: مستأجر العرض في تلافي، اصطناعية. لا نتائج من فلو بعد.'));
    folio(s, bg, slideNo);
    notes(s, 's6');
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.1 }, { id: 'c2', effect: 'wipe', stagger: 0.1 }, { id: 'c3', effect: 'wipe', stagger: 0.15 }]);
  }

  // ============ S7 (sand): proof for the client, FLOW's targets, and the pilot ask ============
  {
    const bg = K.sand;
    const s = slide(bg, L('Pitch', 'العرض'), 'sand');
    title(s, bg, L('Easy to prove, and safe to start', 'سهل الإثبات، وآمن البدء'), 11);
    T(s, L('How the client sees that accuracy really improved, and what we ask from FLOW.', 'كيف يرى العميل أن الدقة تحسّنت فعلًا، وما الذي نطلبه من فلو.'), { x: M, y: 1.3, w: 10, h: 0.4, size: 15, color: K.ink2 });
    const AX = M, AW = 3.45, BX = M + 3.8, BW = 4.5, CX = M + 8.65, CWd = CW - 8.65;
    const dots = (items, x, w, y0, step, color) => items.forEach((t, i) => {
      O(s, { x, y: y0 + i * step + 0.1, w: 0.11, h: 0.11, fill: color });
      T(s, t, { x: x + 0.24, y: y0 + i * step, w: w - 0.24, h: step - 0.05, size: 13, color: K.ink });
    });
    tag('c1', 0);
    T(s, L("Proof, measured FLOW's way", 'إثبات بطريقة فلو نفسها'), { x: AX, y: 1.95, w: AW, h: 0.32, size: 15, f: 's', color: K.ink });
    dots([
      L('Accuracy = locations with no difference ÷ locations counted, on the random blind sample only.', 'الدقة = المواقع المعدودة بلا فرق ÷ المواقع المعدودة، على العيّنة العشوائية العمياء فقط.'),
      L('A pilot zone against a control zone: same weeks, same KPIs.', 'منطقة تجربة مقابل منطقة مقارنة: الأسابيع نفسها والمؤشرات نفسها.'),
      L('A read-only client viewer: weekly KPIs and every approved correction.', 'عرض للعميل للقراءة فقط: المؤشرات أسبوعيًا وكل تصحيح معتمد.'),
    ], AX, AW, 2.42, 0.98, K.jadeInk);
    tag('c2', 0);
    T(s, L("FLOW's four targets, and our lever", 'أهداف فلو الأربعة، وأداتنا لكل منها'), { x: BX, y: 1.95, w: BW, h: 0.32, size: 15, f: 's', color: K.ink });
    const kpi = [
      [L('Inventory accuracy', 'دقة المخزون'), L('96.8% to 99.5%+', `${iso('96.8%')} إلى ${iso('99.5%+')}`), L('Random blind sample; ABC counting stays the base.', 'عيّنة عشوائية عمياء، ويبقى عدّ ABC هو الأساس.')],
      [L('Oversold lines a month', 'البنود المبيعة بلا مخزون شهريًا'), L('149 to under 40', '149 إلى أقل من 40'), L('The 06:00 report, the interface fix, order-aware counts.', 'تقرير 06:00، وإصلاح الواجهة، والعدّ المرتبط بالطلبات.')],
      [L('Adjustment value', 'قيمة التسويات'), L('118 to under 50', '118 إلى أقل من 50'), L('Same-day damage booking: 91% of damage is adjusted.', 'تسجيل التالف في اليوم نفسه: 91% من التالف ينتهي بتسوية.')],
      [L('Time to resolve a gap', 'زمن حل الفرق'), L('6.5 days to 2 or less', '6.5 أيام إلى يومين أو أقل'), L('A named first-hour owner; cases open with the evidence.', 'مسؤول محدد للساعة الأولى، والحالة تُفتح ومعها الدليل.')],
    ];
    kpi.forEach(([k, v, d], i) => {
      const y = 2.42 + i * 0.78;
      tag('c2', i + 1);
      if (i) Ln(s, { x1: BX, y1: y - 0.06, x2: BX + BW, y2: y - 0.06, color: K.lineS, lw: 0.75 });
      T(s, k, { x: BX, y, w: 2.3, h: 0.3, size: 13, f: 's', color: K.ink });
      T(s, v, { x: BX + 2.3, y, w: BW - 2.3, h: 0.3, size: 13, f: 's', color: K.jadeInk, align: 'right' });
      T(s, d, { x: BX, y: y + 0.3, w: BW, h: 0.4, size: 12, color: K.ink2 });
      untag();
    });
    tag('c3', 0);
    R(s, { x: CX, y: 1.95, w: CWd, h: 3.62, fill: K.forest, r: 0.05 });
    T(s, L('Our ask', 'ما نطلبه'), { x: CX + 0.25, y: 2.1, w: CWd - 0.5, h: 0.3, size: 13, f: 's', color: K.jadeL });
    T(s, L('A 4 to 6 week shadow pilot', 'تجربة ظل من 4 إلى 6 أسابيع'), { x: CX + 0.25, y: 2.42, w: CWd - 0.5, h: 0.9, size: ar ? 19 : 20, f: 'x', color: K.ivory });
    [
      L('One zone of DC 407, read-only ERP and WMS exports.', 'منطقة واحدة في مركز التوزيع 407، وملفات ERP وWMS للقراءة فقط.'),
      L('Every count logged against the book. No writes to your systems.', 'كل عدّ يُسجَّل مقابل الكمية الدفترية، ولا كتابة في أنظمتكم.'),
      L('Week 6: pilot against control on the four targets.', 'في الأسبوع السادس: التجربة مقابل المقارنة على الأهداف الأربعة.'),
    ].forEach((t, i) => {
      O(s, { x: CX + 0.25, y: 3.53 + i * 0.72, w: 0.1, h: 0.1, fill: K.jadeL });
      T(s, t, { x: CX + 0.47, y: 3.43 + i * 0.72, w: CWd - 0.7, h: 0.7, size: 12.5, color: K.ivory });
    });
    tag('c3', 1);
    T(s, [
      { text: L('People and peak. ', 'الناس والذروة. '), options: { fontFace: F.s[0], bold: F.s[1] } },
      { text: L('A one-page card at each station and a buddy on the first shift. At peak the rules add seconds per carton; counting flexes, and the 06:00 report never stops.', 'بطاقة من صفحة واحدة عند كل محطة، ورفيق في الوردية الأولى. وفي الذروة تضيف القواعد ثوانيَ لكل كرتونة، ويتكيّف العدّ، ولا يتوقف تقرير 06:00 أبدًا.') },
    ], { x: M, y: 5.72, w: CW, h: 0.5, size: 12.5, color: K.ink, valign: 'middle' });
    T(s, L('Built in: read-only, blind counts, the proposer never approves, a full audit trail, and the core runs with the AI offline.', 'مبني فيه: قراءة فقط، وعدّ أعمى، ولا يعتمد المقترِح اقتراحه، وسجل تدقيق كامل، والنواة تعمل مع توقف الذكاء الاصطناعي.'), { x: M, y: 6.25, w: CW, h: 0.45, size: 12.5, f: 's', color: K.jadeInk, valign: 'middle' });
    untag();
    provenance(s, bg, L("Baselines (illustrative) and targets: FLOW's brief. The pilot is our proposal, to agree with FLOW.", 'خطوط الأساس (توضيحية) والأهداف: وثيقة فلو. التجربة مقترح منا يُتفق عليه مع فلو.'));
    folio(s, bg, slideNo);
    notes(s, 's7');
    motion('fade', [{ id: 'c1', effect: 'fade' }, { id: 'c2', effect: 'fade', stagger: 0.12 }, { id: 'c3', effect: 'fade', stagger: 0.2 }]);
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
    notes(s, 's8');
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
