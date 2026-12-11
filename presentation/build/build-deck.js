// Builds the TALAFI pitch deck in English and Arabic (right-to-left) as editable .pptx files.
// Usage: node build-deck.js [en|ar|all]   (needs pptxgenjs; run prep_assets.py and make_marks.py first)
// Layout coordinates are written left-to-right; the Arabic deck mirrors every x position.

const path = require('path');
const pptxgen = require('pptxgenjs');
const CONTENT = require('./content');
const ALT_EN = {
  ct_full: 'Control tower: 30 of 57 open order lines need evidence before pick', ct_summary: 'Control tower summary bar', ct_lines: 'Order lines at risk, earliest pick first',
  recon: 'Reconciliation table with ERP, WMS and shelf quantities side by side', plan_card: 'Verification plan: 42 of 50 lines in 180 minutes, awaiting approval',
  plan_gantt: 'Count schedule for two operators across the 180-minute budget', agent_protected: 'Shift agent: order lines protected under three options, 38, 39 and 41 of 52',
  agent_steps: 'Shift agent run steps, ending with a hand-off to a supervisor', phone_count: 'Floor app blind count for location A-18-01, safety checks first',
  phone_tasks: 'Floor app list of assigned counts', case: 'Exception case with records, history and possible causes', orders: 'Order exposure list', lab: 'Policy lab results',
};
const ALT_AR = {
  ct_full: 'برج المراقبة: 30 من 57 بنداً مفتوحاً تحتاج دليلاً قبل الالتقاط', ct_summary: 'شريط ملخص برج المراقبة', ct_lines: 'بنود الطلبات المعرضة للخطر، الأقرب التقاطاً أولاً',
  recon: 'جدول المطابقة بكميات ERP وWMS والرف جنباً إلى جنب', plan_card: 'خطة التحقق: 42 من 50 بنداً في 180 دقيقة بانتظار الاعتماد',
  plan_gantt: 'جدول العدّ لمشغّلَين ضمن ميزانية 180 دقيقة', agent_protected: 'وكيل الوردية: البنود المحمية في ثلاثة خيارات، 38 و39 و41 من 52',
  agent_steps: 'خطوات تشغيل وكيل الوردية حتى التسليم للمشرف', phone_count: 'عدّ أعمى في تطبيق الأرضية للموقع A-18-01 بعد فحوص السلامة',
  phone_tasks: 'قائمة العدّات المسندة في تطبيق الأرضية', case: 'حالة استثناء مع السجلات والتاريخ والأسباب المحتملة', orders: 'قائمة تعرّض الطلبات', lab: 'نتائج مختبر السياسات',
};

const ROOT = path.resolve(__dirname, '..');
const A = (p) => path.join(ROOT, 'assets', p);
const W = 13.333;
const H = 7.5;

// Brand tokens from DESIGN.md
const K = {
  deep: '102D2B', jade: '569F8C', sand: 'F1E9D7', ivory: 'F8F9F6', white: 'FFFFFF', ink: '192321', ink2: '4B5854', ink3: '66726E',
  border: 'DFE3DE', borderStrong: 'C6CEC8', surface2: 'F2F4F0', accentInk: '2A6656', accentSoft: 'E5F1ED', navInk: 'E4ECE9', navMuted: '9DB5AE',
  danger: 'A8251C', dangerSoft: 'FBECEA', success: '1D6A4C', successSoft: 'E3F1E9', warning: '8A5300', erp: '3D6A92', wms: '2A6656', shelf: '9A6F22', muted: 'B9C2BD',
};

const THEME_COLORS = {
  dk1: K.ink, lt1: K.white, dk2: K.deep, lt2: K.ivory, accent1: K.jade, accent2: K.accentInk, accent3: K.sand,
  accent4: K.danger, accent5: K.erp, accent6: K.shelf, hlink: K.accentInk, folHlink: K.ink2,
};

function build(lang) {
  const T = CONTENT[lang];
  const rtl = lang === 'ar';
  const F = rtl
    ? { body: 'IBM Plex Sans Arabic', medium: 'IBM Plex Sans Arabic Medium', semi: 'IBM Plex Sans Arabic SemiBold', bold: 'IBM Plex Sans Arabic', xbold: 'IBM Plex Sans Arabic', xboldIsBold: true }
    : { body: 'Manrope', medium: 'Manrope Medium', semi: 'Manrope SemiBold', bold: 'Manrope', xbold: 'Manrope ExtraBold', xboldIsBold: false };
  const fontLatin = { body: 'Manrope', semi: 'Manrope SemiBold', xbold: 'Manrope ExtraBold' }; // numbers and codes keep the Latin face

  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = T.meta.title;
  pres.author = 'TALAFI team';
  pres.company = 'TALAFI';
  pres.rtlMode = rtl;
  pres.theme = { headFontFace: F.xbold, bodyFontFace: F.body };

  // Build groups (see motion.js): shapes made while G is set are named "<G>.u<U>.<n>".
  let G = null, U = 0, seq = 0;
  const nm = (o = {}) => o.name || (G ? `${G}.u${U}.${seq++}` : undefined);
  const tag = (g, u = 0) => { G = g; U = u; };
  const untag = () => { G = null; };
  const ANIM = [];
  let slideNo = 0;
  const motion = (transition, groups = []) => ANIM.push({ slide: slideNo, transition, groups });
  const mx = (x, w) => (rtl ? W - x - w : x);
  const al = (a = 'left') => (rtl ? (a === 'left' ? 'right' : a === 'right' ? 'left' : a) : a);
  const fontOpts = (weight) => {
    if (weight === 'xbold') return { fontFace: F.xbold, bold: F.xboldIsBold };
    if (weight === 'bold') return { fontFace: F.bold, bold: true };
    return { fontFace: F[weight] || F.body, bold: false };
  };

  // Text box. o: {x,y,w,h,size,weight,color,align,valign,latin,lineSpacing,...}
  function text(s, t, o) {
    const f = o.latin ? { fontFace: fontLatin[o.weight] || fontLatin.body, bold: false } : fontOpts(o.weight || 'body');
    s.addText(t, {
      x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, isTextBox: true, margin: o.margin ?? 0,
      fontSize: o.size || 16, color: o.color || K.ink, align: o.align ? al(o.align) : al('left'), valign: o.valign || 'top',
      rtlMode: rtl && !o.ltr, lang: rtl ? 'ar-SA' : 'en-US', lineSpacingMultiple: o.lineSpacing || (rtl ? 1.12 : 1.05),
      paraSpaceAfter: o.paraSpaceAfter, fit: 'none', hyperlink: o.hyperlink, objectName: nm(o), ...f,
    });
  }
  function bullets(s, items, o) {
    const runs = items.map((it, i) => ({ text: it, options: { bullet: { indent: 16 }, breakLine: i < items.length - 1, rtlMode: rtl && !(o && o.ltr) } }));
    text(s, runs, { paraSpaceAfter: 8, ...o });
  }
  function rect(s, o) {
    const shape = o.radius ? pres.shapes.ROUNDED_RECTANGLE : pres.shapes.RECTANGLE;
    s.addShape(shape, {
      x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, rectRadius: o.radius, fill: o.fill ? { color: o.fill } : { type: 'none' },
      line: o.line ? { color: o.line, width: o.lineWidth || 0.75, dashType: o.dash } : { type: 'none' },
      shadow: o.shadow ? { type: 'outer', color: K.deep, opacity: 0.14, blur: 10, offset: 3, angle: 90 } : undefined, objectName: nm(o),
    });
  }
  function oval(s, o) {
    s.addShape(pres.shapes.OVAL, { x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, fill: { color: o.fill }, line: { type: 'none' }, objectName: nm(o) });
  }
  // Horizontal or vertical line with optional arrowhead at its logical end
  function line(s, x1, y1, x2, y2, o = {}) {
    let ax1 = x1, ax2 = x2;
    if (rtl) { ax1 = W - x1; ax2 = W - x2; }
    const flipH = ax2 < ax1;
    const flipV = y2 < y1;
    s.addShape(pres.shapes.LINE, {
      x: Math.min(ax1, ax2), y: Math.min(y1, y2), w: Math.abs(ax2 - ax1), h: Math.abs(y2 - y1), flipH, flipV,
      line: { color: o.color || K.borderStrong, width: o.width || 1.25, endArrowType: o.arrow ? 'triangle' : undefined, dashType: o.dash }, objectName: nm(o),
    });
  }
  function image(s, file, o) {
    if (o.frame !== false) rect(s, { x: o.x, y: o.y, w: o.w, h: o.h, radius: o.radius ?? 0.08, fill: K.white, shadow: true });
    s.addImage({ path: A(file), x: mx(o.x, o.w), y: o.y, w: o.w, h: o.h, altText: o.alt || altFor(file), objectName: nm(o) });
  }
  function altFor(file) {
    const k = path.basename(file).replace(/-(en|ar)\.png$/, '');
    return (rtl ? ALT_AR : ALT_EN)[k] || '';
  }
  function shot(name) { return `crops/${name}-${rtl && CROPS_AR.has(name) ? 'ar' : 'en'}.png`; }
  const CROPS_AR = new Set(['ct_full', 'ct_summary', 'ct_lines', 'recon', 'plan_card', 'plan_gantt', 'agent_protected', 'agent_steps', 'phone_count', 'phone_tasks', 'case', 'orders', 'lab']);

  // Layouts (slide masters): the frame only. Content is composed per slide.
  const titleOpts = (color) => ({
    x: mx(0.6, W - 1.2), y: 0.5, w: W - 1.2, h: 0.75, fontFace: F.xbold, bold: F.xboldIsBold, fontSize: rtl ? 30 : 32, color, align: al('left'),
    valign: 'top', margin: 0, rtlMode: rtl,
  });
  const footer = (dark, label) => {
    const objs = [
      { image: { x: mx(0.6, 0.22), y: 6.98, w: 0.22, h: 0.22, path: A(dark ? 'brand/mark-ivory.png' : 'brand/mark-deep.png'), altText: rtl ? 'شعار تلافي' : 'TALAFI logo' } },
      { text: { text: rtl ? 'تلافي' : 'TALAFI', options: { x: mx(0.9, 2.5), y: 6.96, w: 2.5, h: 0.26, fontFace: rtl ? F.semi : 'Manrope ExtraBold', fontSize: 10, color: dark ? K.navInk : K.deep, align: al('left'), valign: 'middle', margin: 0, rtlMode: rtl } } },
    ];
    if (label) objs.push({ text: { text: label, options: { x: mx(3.4, 3), y: 6.96, w: 3, h: 0.26, fontFace: F.body, fontSize: 10, color: K.ink3, align: al('left'), valign: 'middle', margin: 0, rtlMode: rtl } } });
    return objs;
  };
  const slideNumber = (dark) => ({ x: mx(W - 1.1, 0.5), y: 6.96, w: 0.5, h: 0.26, fontFace: 'Manrope', fontSize: 10, color: dark ? K.navMuted : K.ink3, align: al('right') });
  const bg = (n) => ({ path: A(`bg/${n}${rtl ? '-rtl' : ''}.png`) }); // make_backgrounds.py
  pres.defineSlideMaster({ title: 'COVER_DARK', background: bg('cover'), objects: [] });
  pres.defineSlideMaster({
    title: 'CONTENT_LIGHT', background: bg('light'), slideNumber: slideNumber(false),
    objects: [...footer(false), { placeholder: { options: { name: 'title', type: 'title', ...titleOpts(K.deep) }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'CONTENT_DARK', background: bg('dark'), slideNumber: slideNumber(true),
    objects: [...footer(true), { placeholder: { options: { name: 'title', type: 'title', ...titleOpts(K.ivory) }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'BACKUP', background: bg('backup'), slideNumber: slideNumber(false),
    objects: [...footer(false, T.meta.backup), { placeholder: { options: { name: 'title', type: 'title', ...titleOpts(K.deep), fontSize: rtl ? 24 : 26 }, text: '' } }],
  });

  const add = (master, section, title) => {
    const s = pres.addSlide({ masterName: master, sectionTitle: section });
    slideNo += 1;
    if (title) s.addText(title, { placeholder: 'title' });
    return s;
  };
  const SEC_PITCH = rtl ? 'العرض' : 'Pitch';
  const SEC_BACKUP = rtl ? 'احتياطي' : 'Backup';
  const lede = (s, t, color = K.ink2) => text(s, t, { x: 0.6, y: 1.28, w: 11.2, h: 0.5, size: 16, color });
  const caption = (s, t, color = K.ink3) => text(s, t, { x: 0.6, y: 6.5, w: 11.6, h: 0.3, size: 11, color });
  const chartFont = rtl ? F.body : 'Manrope';

  // Presenter cue added to each pitch slide's notes: what each click shows. Builds run while you speak.
  const CUES = rtl ? {
    hook: 'النقرات: 1 السجلات الثلاثة، 2 الفجوة.', drift: 'النقرات: 1 مواضع الخلل، 2 التوقيت والدليل.',
    layer: 'النقرات: 1 الخطوات الخمس، 2 المخرجات، 3 الضمانات الثلاث.', demo: 'دون نقر: تظهر الخطوات تلقائياً.',
    evidence: 'النقرات: 1 مخطط مختبر السياسات، 2 حدود النتائج.', rollout: 'النقرات: 1 قواعد السلامة، 2 أهداف التجربة.',
    close: 'النقرة: 1 الطلب ورمز QR.',
  } : {
    hook: 'Clicks: 1 the three records, 2 the gap.', drift: 'Clicks: 1 where it breaks, 2 timing and the evidence.',
    layer: 'Clicks: 1 the five steps, 2 the outputs, 3 the three guarantees.', demo: 'No clicks: the steps appear on their own.',
    evidence: 'Clicks: 1 the policy lab chart, 2 the honest limits.', rollout: 'Clicks: 1 the safety rules, 2 the pilot targets.',
    close: 'Click: 1 the ask and the QR code.',
  };
  const notes = (s, C, key) => s.addNotes(`${C.notes}\n\n${CUES[key]}`);

  // ---------- Pitch: the 7 scenes of Presentation Mode (290 s) ----------
  pres.addSection({ title: SEC_PITCH });
  const brandRow = (s) => {
    s.addImage({ path: A('brand/mark-ivory.png'), x: mx(0.6, 0.46), y: 0.6, w: 0.46, h: 0.46, altText: rtl ? 'شعار تلافي' : 'TALAFI logo' });
    text(s, rtl ? [{ text: 'تلافي', options: { fontFace: F.bold, bold: true } }, { text: '   TALAFI', options: { fontFace: 'Manrope ExtraBold' } }]
      : [{ text: 'TALAFI', options: { fontFace: 'Manrope ExtraBold' } }, { text: '   تلافي', options: { fontFace: 'IBM Plex Sans Arabic SemiBold' } }],
    { x: 1.2, y: 0.6, w: 4.5, h: 0.46, size: 22, color: K.ivory, valign: 'middle' });
  };

  // ---------- S1. Hook ----------
  {
    const C = T.hook;
    const s = add('COVER_DARK', SEC_PITCH);
    brandRow(s);
    text(s, C.headline, { x: 0.6, y: 1.7, w: 5.9, h: 2.6, size: rtl ? 38 : 40, weight: 'xbold', color: K.white, lineSpacing: rtl ? 1.2 : 1.05 });
    text(s, C.slogan, { x: 0.6, y: 4.55, w: 5.9, h: 0.5, size: 20, weight: 'semi', color: K.jade });
    text(s, C.event, { x: 0.6, y: 6.7, w: 5.9, h: 0.3, size: 12, color: K.navMuted, weight: 'semi' });
    // Three truths on one shared scale: 15 units = 5.0 in
    rect(s, { x: 7.0, y: 1.6, w: 5.73, h: 4.3, radius: 0.12, fill: '163A37' });
    const x0 = 8.2, unit = 3.6 / 15, rows = [[15, K.erp], [12, K.jade], [10, K.shelf]];
    rows.forEach(([v, col], i) => {
      const y = 2.15 + i * 0.85;
      text(s, C.rows[i], { x: 7.35, y: y - 0.04, w: 0.8, h: 0.44, size: 15, weight: 'semi', color: K.navInk, valign: 'middle', latin: i < 2 });
      tag('c1', i);
      rect(s, { x: x0, y, w: v * unit, h: 0.36, fill: col, radius: 0.04 });
      text(s, String(v), { x: x0 + v * unit + 0.15, y: y - 0.1, w: 0.8, h: 0.56, size: 26, weight: 'xbold', latin: true, color: K.white, valign: 'middle' });
      untag();
    });
    tag('c2');
    const bx1 = x0 + 10 * unit, bx2 = x0 + 15 * unit, by = 4.75;
    line(s, bx1, by, bx2, by, { color: 'E8877F', width: 1.75 });
    line(s, bx1, by - 0.14, bx1, by, { color: 'E8877F', width: 1.75 });
    line(s, bx2, by - 0.14, bx2, by, { color: 'E8877F', width: 1.75 });
    text(s, C.bracket, { x: 7.35, y: by + 0.12, w: 5.2, h: 0.4, size: 14, weight: 'semi', color: 'F2B1AA', align: 'right' });
    text(s, C.illustrative, { x: 7.0, y: 6.05, w: 5.73, h: 0.3, size: 11, color: K.navMuted });
    untag();
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.12 }, { id: 'c2', effect: 'fade' }]);
    notes(s, C, 'hook');
  }

  // ---------- S2. Drift ----------
  {
    const C = T.drift;
    const s = add('CONTENT_LIGHT', SEC_PITCH, C.title);
    const n = C.flow.length, g = 0.32, sw = (W - 1.2 - (n - 1) * g) / n;
    C.flow.forEach((t, i) => {
      const x = 0.6 + i * (sw + g);
      rect(s, { x, y: 1.6, w: sw, h: 0.72, radius: 0.08, fill: K.white, line: K.border });
      text(s, t, { x: x + 0.1, y: 1.6, w: sw - 0.2, h: 0.72, size: 13.5, weight: 'semi', color: K.deep, align: 'center', valign: 'middle' });
      if (i < n - 1) line(s, x + sw + 0.04, 1.96, x + sw + g - 0.04, 1.96, { arrow: true, color: K.ink3 });
    });
    const handover = [1, 2, 3, 5];
    const cw = 1.95;
    C.causes.forEach(([t], k) => {
      tag('c1', k);
      const hx = 0.6 + handover[k] * (sw + g) - g / 2;
      oval(s, { x: hx - 0.09, y: 2.44, w: 0.18, h: 0.18, fill: K.danger });
      line(s, hx, 2.62, hx, 2.95, { color: K.danger, width: 1.25 });
      rect(s, { x: hx - cw / 2, y: 2.95, w: cw, h: 0.82, radius: 0.08, fill: K.dangerSoft });
      text(s, t, { x: hx - cw / 2 + 0.12, y: 2.95, w: cw - 0.24, h: 0.82, size: 13, color: K.danger, weight: 'semi', align: 'center', valign: 'middle' });
      untag();
    });
    tag('c2', 0);
    rect(s, { x: 0.6, y: 4.2, w: 7.3, h: 2.0, radius: 0.1, fill: K.deep });
    text(s, C.timingTitle, { x: 0.9, y: 4.38, w: 6.7, h: 0.45, size: 20, weight: 'xbold', color: K.white });
    text(s, C.timing, { x: 0.9, y: 4.88, w: 6.7, h: 0.7, size: 15, color: K.navInk });
    text(s, C.agree, { x: 0.9, y: 5.62, w: 6.7, h: 0.4, size: 14, weight: 'semi', color: K.jade });
    const rx = 8.4, rw = W - 0.6 - rx;
    U = 1;
    text(s, C.stat, { x: rx, y: 4.1, w: rw, h: 0.95, size: 56, weight: 'xbold', color: K.deep, latin: true });
    text(s, C.statText, { x: rx, y: 5.05, w: rw, h: 0.75, size: 14, color: K.ink2 });
    text(s, C.statSrc, { x: rx, y: 5.85, w: rw, h: 0.3, size: 10, color: K.ink3 });
    untag();
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.1 }, { id: 'c2', effect: 'fade', stagger: 0.15 }]);
    notes(s, C, 'drift');
  }

  // ---------- S3. TALAFI ----------
  {
    const C = T.layer;
    const s = add('CONTENT_LIGHT', SEC_PITCH, C.title);
    lede(s, C.lede);
    // inputs
    text(s, C.inLabel, { x: 0.6, y: 2.0, w: 2.2, h: 0.3, size: 12, color: K.ink3 });
    C.inputs.forEach((t, i) => {
      rect(s, { x: 0.6, y: 2.4 + i * 0.62, w: 2.1, h: 0.5, radius: 0.06, fill: K.white, line: K.border });
      text(s, t, { x: 0.75, y: 2.4 + i * 0.62, w: 1.85, h: 0.5, size: 13, valign: 'middle' });
    });
    line(s, 2.8, 3.55, 3.15, 3.55, { arrow: true, color: K.ink3 });
    // five steps
    const sx = 3.3, sw = 1.3, gap = 0.16;
    C.steps.forEach(([h, b], i) => {
      tag('c1', i);
      const x = sx + i * (sw + gap);
      rect(s, { x, y: 2.0, w: sw, h: 3.05, radius: 0.08, fill: K.white, line: K.border, shadow: false });
      oval(s, { x: x + 0.15, y: 2.18, w: 0.42, h: 0.42, fill: K.deep });
      text(s, String(i + 1), { x: x + 0.15, y: 2.18, w: 0.42, h: 0.42, size: 13, weight: 'xbold', latin: true, color: K.white, align: 'center', valign: 'middle' });
      text(s, h, { x: x + 0.15, y: 2.75, w: sw - 0.25, h: 0.4, size: 15, weight: 'semi', color: K.deep });
      text(s, b, { x: x + 0.15, y: 3.2, w: sw - 0.25, h: 1.75, size: 12, color: K.ink2, lineSpacing: 1.12 });
      untag();
    });
    const endX = sx + 5 * sw + 4 * gap;
    tag('c2', 0);
    line(s, endX + 0.12, 3.55, endX + 0.47, 3.55, { arrow: true, color: K.ink3 });
    const ox = endX + 0.6, ow = W - 0.6 - ox;
    text(s, C.outLabel, { x: ox, y: 2.0, w: ow, h: 0.3, size: 12, color: K.ink3 });
    C.outputs.forEach((t, i) => {
      U = i + 1;
      rect(s, { x: ox, y: 2.4 + i * 0.88, w: ow, h: 0.76, radius: 0.06, fill: K.accentSoft });
      text(s, t, { x: ox + 0.12, y: 2.4 + i * 0.88, w: ow - 0.24, h: 0.76, size: 12.5, color: K.accentInk, weight: 'semi', valign: 'middle' });
    });
    const gw = (W - 1.2 - 2 * 0.3) / 3;
    C.guarantees.forEach((g, i) => {
      tag('c3', i);
      const x = 0.6 + i * (gw + 0.3);
      rect(s, { x, y: 5.45, w: gw, h: 0.7, radius: 0.08, fill: K.deep });
      s.addImage({ path: A('brand/mark-jade.png'), x: mx(x + 0.22, 0.3), y: 5.65, w: 0.3, h: 0.3, altText: rtl ? 'علامة تلافي' : 'TALAFI mark', objectName: nm() });
      text(s, g, { x: x + 0.65, y: 5.45, w: gw - 0.8, h: 0.7, size: 15, weight: 'semi', color: K.white, valign: 'middle' });
    });
    untag();
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.1 }, { id: 'c2', effect: 'fade', stagger: 0.1 }, { id: 'c3', effect: 'fade', stagger: 0.1 }]);
    notes(s, C, 'layer');
  }

  // ---------- S4. Live ----------
  {
    const C = T.demo;
    const s = add('CONTENT_DARK', SEC_PITCH, C.title);
    lede(s, C.lede, K.navInk);
    C.steps.forEach((t, i) => {
      tag('a1', i + 1);
      const y = 1.98 + i * 0.72;
      oval(s, { x: 0.6, y: y + 0.05, w: 0.42, h: 0.42, fill: K.jade });
      text(s, String(i + 1), { x: 0.6, y: y + 0.05, w: 0.42, h: 0.42, size: 13, weight: 'xbold', latin: true, color: K.deep, align: 'center', valign: 'middle' });
      text(s, t, { x: 1.2, y, w: 5.0, h: 0.62, size: 13.5, color: K.white, valign: 'middle' });
    });
    tag('a1', 0);
    image(s, shot('ct_full'), { x: 6.6, y: 1.95, w: 5.75, h: 3.59, alt: rtl ? 'برج المراقبة في منتج تلافي' : 'TALAFI control tower' });
    image(s, shot('phone_count'), { x: 11.05, y: 3.05, w: 1.6, h: 3.47, radius: 0.18, alt: rtl ? 'عدّ أعمى على الجوال' : 'Blind count on a phone' });
    untag();
    caption(s, C.caption, K.navMuted);
    motion('fade', [{ id: 'a1', effect: 'fade', stagger: 0.09 }]);
    notes(s, C, 'demo');
  }

  // ---------- S5. Validation ----------
  {
    const C = T.evidence;
    const s = add('CONTENT_LIGHT', SEC_PITCH, C.title);
    text(s, C.planLabel, { x: 0.6, y: 1.45, w: 4.6, h: 0.35, size: 14, weight: 'semi', color: K.ink2 });
    text(s, C.ours, { x: 0.6, y: 1.85, w: 1.45, h: 1.1, size: 66, weight: 'xbold', latin: true, color: K.deep });
    text(s, C.oursText, { x: 2.1, y: 2.0, w: 3.2, h: 0.85, size: 14, color: K.ink });
    text(s, C.base, { x: 0.6, y: 3.05, w: 1.45, h: 1.1, size: 66, weight: 'xbold', latin: true, color: K.muted });
    text(s, C.baseText, { x: 2.1, y: 3.2, w: 3.0, h: 0.85, size: 14, color: K.ink2 });
    text(s, C.tight, { x: 0.6, y: 4.35, w: 4.5, h: 0.75, size: 14, color: K.ink2 });
    tag('c1', 0);
    s.addChart(pres.charts.BAR, [{ name: C.chartTitle, labels: C.cats, values: [4.9, 4.65, 4.0, 4.85, 3.2, 3.05] }], {
      objectName: nm(), x: mx(5.5, 7.3), y: 1.35, w: 7.3, h: 3.75, barDir: 'bar', chartColors: [K.muted, K.muted, K.muted, K.muted, K.deep, K.jade],
      catAxisOrientation: 'maxMin', valAxisOrientation: rtl ? 'maxMin' : 'minMax', valAxisMinVal: 0, valAxisMaxVal: 6, valAxisHidden: true,
      valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, catAxisLineShow: false, barGapWidthPct: 40,
      catAxisLabelFontFace: chartFont, catAxisLabelFontSize: 12, catAxisLabelColor: K.ink2,
      showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.00', dataLabelFontFace: 'Manrope', dataLabelFontSize: 13, dataLabelFontBold: true, dataLabelColor: K.ink,
      showTitle: true, title: C.chartTitle, titleFontFace: chartFont, titleFontSize: 13, titleColor: K.ink2, showLegend: false,
    });
    U = 1;
    text(s, C.ci, { x: 5.7, y: 5.12, w: 7.0, h: 0.55, size: 12, color: K.ink2 });
    tag('c2');
    rect(s, { x: 0.6, y: 5.75, w: W - 1.2, h: 0.65, radius: 0.08, fill: K.sand });
    text(s, C.honest, { x: 0.8, y: 5.75, w: W - 1.6, h: 0.65, size: 13, color: K.ink, valign: 'middle' });
    untag();
    caption(s, C.caption);
    motion('fade', [{ id: 'c1', effect: 'wipe', stagger: 0.45 }, { id: 'c2', effect: 'fade' }]);
    notes(s, C, 'evidence');
  }

  // ---------- S6. Rollout and safety ----------
  {
    const C = T.rollout;
    const s = add('CONTENT_LIGHT', SEC_PITCH, C.title);
    text(s, C.stagesLabel, { x: 0.6, y: 1.45, w: 5.6, h: 0.32, size: 13, weight: 'semi', color: K.ink3 });
    line(s, 0.8, 2.0, 0.8, 4.9, { color: K.borderStrong, width: 1.5 });
    C.stages.forEach(([h, b], i) => {
      const y = 1.85 + i * 0.74;
      oval(s, { x: 0.62, y: y + 0.04, w: 0.36, h: 0.36, fill: i < 2 ? K.jade : K.deep });
      text(s, String(i + 1), { x: 0.62, y: y + 0.04, w: 0.36, h: 0.36, size: 12, weight: 'xbold', latin: true, color: K.white, align: 'center', valign: 'middle' });
      text(s, h, { x: 1.18, y, w: 5.3, h: 0.36, size: 15, weight: 'semi', color: K.deep, valign: 'middle' });
      text(s, b, { x: 1.18, y: y + 0.34, w: 5.3, h: 0.36, size: 11.5, color: K.ink2 });
    });
    const sx = 6.7, sw2 = (W - 0.6 - sx - 0.2) / 2;
    tag('c1', 0);
    text(s, C.safetyLabel, { x: sx, y: 1.45, w: 6, h: 0.32, size: 13, weight: 'semi', color: K.ink3 });
    C.safety.forEach(([h, b], i) => {
      U = i;
      const x = sx + (i % 2) * (sw2 + 0.2), y = 1.85 + Math.floor(i / 2) * 1.2;
      rect(s, { x, y, w: sw2, h: 1.08, radius: 0.08, fill: K.white, line: K.border });
      s.addImage({ path: A('brand/mark-jade.png'), x: mx(x + 0.16, 0.22), y: y + 0.16, w: 0.22, h: 0.22, altText: rtl ? 'علامة تلافي' : 'TALAFI mark', objectName: nm() });
      text(s, h, { x: x + 0.48, y: y + 0.1, w: sw2 - 0.6, h: 0.34, size: 13.5, weight: 'semi', color: K.deep });
      text(s, b, { x: x + 0.48, y: y + 0.46, w: sw2 - 0.6, h: 0.56, size: 11.5, color: K.ink2 });
    });
    tag('c2', 0);
    rect(s, { x: 0.6, y: 5.72, w: W - 1.2, h: 0.92, radius: 0.08, fill: K.sand });
    text(s, C.kpiLabel, { x: 0.85, y: 5.72, w: 2.6, h: 0.92, size: 12.5, weight: 'semi', color: K.warning, valign: 'middle' });
    const kw = (W - 1.2 - 2.9) / 4;
    C.kpis.forEach(([n, t], i) => {
      U = i + 1;
      const x = 3.5 + i * kw;
      text(s, n, { x, y: 5.76, w: kw - 0.1, h: 0.5, size: 22, weight: 'xbold', color: K.deep, latin: !rtl });
      text(s, t, { x, y: 6.22, w: kw - 0.1, h: 0.36, size: 11.5, color: K.ink2 });
    });
    untag();
    motion('fade', [{ id: 'c1', effect: 'fade', stagger: 0.08 }, { id: 'c2', effect: 'fade', stagger: 0.1 }]);
    notes(s, C, 'rollout');
  }

  // ---------- S7. Close ----------
  {
    const C = T.close;
    const s = add('COVER_DARK', SEC_PITCH);
    brandRow(s);
    text(s, C.big, { x: 0.6, y: 1.55, w: 8.9, h: 1.95, size: rtl ? 42 : 40, weight: 'xbold', color: K.white, lineSpacing: rtl ? 1.2 : 1.05 });
    tag('a1', 0);
    text(s, C.sub, { x: 0.6, y: 3.7, w: 8.0, h: 1.0, size: 17, color: K.navInk, lineSpacing: 1.2 });
    U = 1;
    text(s, C.slogan, { x: 0.6, y: 4.85, w: 8.0, h: 0.5, size: 20, weight: 'semi', color: K.jade });
    tag('c1', 0);
    rect(s, { x: 0.6, y: 5.6, w: 8.0, h: 0.75, radius: 0.08, fill: K.sand });
    text(s, C.ask, { x: 0.85, y: 5.6, w: 7.5, h: 0.75, size: 16, weight: 'semi', color: K.deep, valign: 'middle' });
    U = 1;
    rect(s, { x: 9.85, y: 1.9, w: 2.85, h: 2.85, radius: 0.12, fill: K.white });
    s.addImage({ path: A('brand/qr-demo.png'), x: mx(10.0, 2.55), y: 2.05, w: 2.55, h: 2.55, altText: 'QR code for talafi-demo.netlify.app/demo', objectName: nm() });
    text(s, C.try, { x: 9.85, y: 4.9, w: 2.85, h: 0.35, size: 14, weight: 'semi', color: K.navInk, align: 'center' });
    text(s, C.url, { x: 9.5, y: 5.25, w: 3.55, h: 0.35, size: 13, color: K.white, align: 'center', latin: true, ltr: true, hyperlink: { url: 'https://talafi-demo.netlify.app/demo' } });
    untag();
    text(s, C.caption, { x: 0.6, y: 6.7, w: 8, h: 0.3, size: 12, color: K.navMuted });
    motion('fade', [{ id: 'a1', effect: 'fade', delay: 0.3, stagger: 0.18 }, { id: 'c1', effect: 'fade', stagger: 0.12 }]);
    notes(s, C, 'close');
  }

  // ---------- Backup ----------
  pres.addSection({ title: SEC_BACKUP });
  const bulletCol = (s, items, x, y, w, h, size = 14) => bullets(s, items, { x, y, w, h, size, color: K.ink });
  { // B1
    const C = T.b1; const s = add('BACKUP', SEC_BACKUP, C.title);
    image(s, shot('ct_full'), { x: 0.6, y: 1.45, w: 6.4, h: 4.0 });
    image(s, shot('recon'), { x: 7.35, y: 1.45, w: 5.38, h: 5.38 * 680 / 2322 });
    bulletCol(s, C.bullets, 7.35, 3.25, 5.38, 2.8);
    s.addNotes(C.notes);
  }
  { // B2
    const C = T.b2; const s = add('BACKUP', SEC_BACKUP, C.title);
    const cw = 6.0, ch = cw * (rtl ? 728 / 1568 : 824 / 1560), gh = cw * (rtl ? 448 / 1568 : 444 / 1560);
    image(s, shot('plan_card'), { x: 0.6, y: 1.45, w: cw, h: ch });
    image(s, shot('plan_gantt'), { x: 0.6, y: 1.45 + ch + 0.25, w: cw, h: gh });
    bulletCol(s, C.bullets, 7.0, 1.5, 5.73, 4.8);
    s.addNotes(C.notes);
  }
  { // B3
    const C = T.b3; const s = add('BACKUP', SEC_BACKUP, C.title);
    image(s, shot('phone_tasks'), { x: 0.6, y: 1.45, w: 2.2, h: 4.76, radius: 0.18 });
    image(s, shot('phone_count'), { x: 3.05, y: 1.45, w: 2.2, h: 4.76, radius: 0.18 });
    image(s, shot('case'), { x: 5.55, y: 1.45, w: 4.6, h: 4.6 * 1688 / 2400 });
    bulletCol(s, C.bullets, 10.45, 1.5, 2.28, 4.8, 13);
    s.addNotes(C.notes);
  }
  { // B4
    const C = T.b4; const s = add('BACKUP', SEC_BACKUP, C.title);
    const ih = 4.2, w1 = ih * (rtl ? 1520 / 1488 : 1516 / 1520), w2 = ih * (rtl ? 1520 / 1380 : 1516 / 1426);
    image(s, shot('agent_steps'), { x: 0.6, y: 1.45, w: w1, h: ih });
    image(s, shot('agent_protected'), { x: 0.9 + w1, y: 1.45, w: w2, h: ih });
    bulletCol(s, C.bullets, 1.3 + w1 + w2, 1.5, W - 0.6 - (1.3 + w1 + w2), 4.9, 12.5);
    s.addNotes(C.notes);
  }
  // ---------- 6. Shift agent ----------
  {
    const C = T.agent;
    const s = add('BACKUP', SEC_BACKUP, C.title);
    text(s, C.lede, { x: 0.6, y: 1.28, w: 11.6, h: 0.75, size: 15, color: K.ink2 });
    s.addChart(pres.charts.BAR, [{ name: C.chartTitle, labels: C.cats, values: [38, 39, 41] }], {
      x: mx(0.45, 5.9), y: 2.2, w: 5.9, h: 2.75, barDir: 'bar', chartColors: [K.muted, K.muted, K.deep],
      catAxisOrientation: 'maxMin', valAxisOrientation: rtl ? 'maxMin' : 'minMax', valAxisMinVal: 0, valAxisMaxVal: 52, valAxisHidden: true,
      valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, catAxisLineShow: false, barGapWidthPct: 45,
      catAxisLabelFontFace: chartFont, catAxisLabelFontSize: 12, catAxisLabelColor: K.ink2,
      showValue: true, dataLabelPosition: 'outEnd', dataLabelFontFace: 'Manrope', dataLabelFontSize: 16, dataLabelFontBold: true, dataLabelColor: K.ink,
      showTitle: true, title: C.chartTitle, titleFontFace: chartFont, titleFontSize: 13, titleColor: K.ink2, titleAlign: al('left'), showLegend: false,
    });
    C.stats.forEach(([n, t], i) => {
      const x = 0.6 + i * 1.95;
      text(s, n, { x, y: 5.05, w: 1.85, h: 0.6, size: 30, weight: 'xbold', color: i === 0 ? K.success : K.deep, latin: !rtl || /^[\d+]/.test(n), ltr: /^\+/.test(n) });
      text(s, t, { x, y: 5.65, w: 1.8, h: 0.75, size: 12, color: K.ink2 });
    });
    image(s, shot('agent_steps'), { x: 6.6, y: 2.2, w: 3.6, h: 3.6 * (rtl ? 1488 / 1520 : 1520 / 1516), alt: 'Shift agent run steps' });
    const nx = 10.5, nw = W - 0.6 - nx;
    text(s, C.neverTitle, { x: nx, y: 2.2, w: nw, h: 0.35, size: 14, weight: 'semi', color: K.deep });
    bullets(s, C.never, { x: nx, y: 2.62, w: nw, h: 2.5, size: 13, color: K.ink });
    rect(s, { x: nx, y: 5.15, w: nw, h: 1.0, radius: 0.08, fill: K.sand });
    text(s, C.neverFoot, { x: nx + 0.15, y: 5.15, w: nw - 0.3, h: 1.0, size: 12, color: K.ink, weight: 'semi', valign: 'middle' });
    caption(s, C.caption);
    s.addNotes(C.notes);
  }
  // ---------- 8. Trust and architecture ----------
  {
    const C = T.trust;
    const s = add('BACKUP', SEC_BACKUP, C.title);
    const ax = 0.6, aw = 5.3;
    rect(s, { x: ax, y: 1.55, w: aw, h: 0.6, radius: 0.08, fill: K.white, line: K.border });
    text(s, C.browser, { x: ax + 0.2, y: 1.55, w: aw - 0.4, h: 0.6, size: 13, valign: 'middle', align: 'center' });
    line(s, ax + aw / 2, 2.17, ax + aw / 2, 2.5, { arrow: true, color: K.ink3 });
    rect(s, { x: ax, y: 2.55, w: aw, h: 1.15, radius: 0.08, fill: K.deep });
    text(s, C.app, { x: ax + 0.25, y: 2.65, w: aw - 0.5, h: 0.4, size: 15, weight: 'semi', color: K.white });
    text(s, C.appSub, { x: ax + 0.25, y: 3.05, w: aw - 0.5, h: 0.6, size: 12, color: K.navInk });
    const hw = (aw - 0.3) / 2;
    line(s, ax + hw / 2, 3.72, ax + hw / 2, 4.05, { arrow: true, color: K.ink3 });
    line(s, ax + hw + 0.3 + hw / 2, 3.72, ax + hw + 0.3 + hw / 2, 4.05, { arrow: true, color: K.ink3, dash: 'dash' });
    rect(s, { x: ax, y: 4.1, w: hw, h: 1.05, radius: 0.08, fill: K.white, line: K.border });
    text(s, C.db, { x: ax + 0.2, y: 4.18, w: hw - 0.4, h: 0.35, size: 14, weight: 'semi', color: K.deep, latin: true });
    text(s, C.dbSub, { x: ax + 0.2, y: 4.55, w: hw - 0.4, h: 0.55, size: 11, color: K.ink2 });
    rect(s, { x: ax + hw + 0.3, y: 4.1, w: hw, h: 1.05, radius: 0.08, fill: K.white, line: K.borderStrong, dash: 'dash' });
    text(s, C.intel, { x: ax + hw + 0.5, y: 4.18, w: hw - 0.4, h: 0.35, size: 13, weight: 'semi', color: K.deep });
    text(s, C.intelSub, { x: ax + hw + 0.5, y: 4.55, w: hw - 0.4, h: 0.55, size: 11, color: K.ink2 });
    text(s, C.fallback, { x: ax, y: 5.25, w: aw, h: 0.5, size: 12, color: K.warning, weight: 'semi' });
    const gx = 6.35, cw = (W - 0.6 - gx - 0.25) / 2;
    C.grid.forEach(([h, b], i) => {
      const x = gx + (i % 2) * (cw + 0.25), y = 1.55 + Math.floor(i / 2) * 1.3;
      rect(s, { x, y, w: cw, h: 1.15, radius: 0.08, fill: K.white, line: K.border });
      s.addImage({ path: A('brand/mark-jade.png'), x: mx(x + 0.18, 0.24), y: y + 0.17, w: 0.24, h: 0.24, altText: rtl ? 'علامة تلافي' : 'TALAFI mark' });
      text(s, h, { x: x + 0.52, y: y + 0.12, w: cw - 0.7, h: 0.34, size: 14, weight: 'semi', color: K.deep });
      text(s, b, { x: x + 0.52, y: y + 0.47, w: cw - 0.7, h: 0.64, size: 11.5, color: K.ink2 });
    });
    const mw = (W - 1.2) / 3;
    C.metrics.forEach(([n, t], i) => {
      const x = 0.6 + i * mw, nw = n.length * 0.24 + 0.2;
      text(s, n, { x, y: 5.85, w: nw, h: 0.6, size: 26, weight: 'xbold', latin: true, ltr: true, color: K.deep, valign: 'middle' });
      text(s, t, { x: x + nw + 0.1, y: 5.85, w: mw - nw - 0.35, h: 0.6, size: 11.5, color: K.ink2, valign: 'middle' });
    });
    s.addNotes(C.notes);
  }
  // ---------- 9. Pilot ----------
  {
    const C = T.pilot;
    const s = add('BACKUP', SEC_BACKUP, C.title);
    const colW = rtl ? [1.9, 3.35, 1.55] : [1.95, 3.55, 1.3];
    const order = (arr) => (rtl ? [...arr].reverse() : arr);
    const cell = (t, o = {}) => ({ text: t, options: { fontFace: o.bold ? F.semi : F.body, bold: false, fontSize: o.size || 13, color: o.color || K.ink, fill: o.fill ? { color: o.fill } : undefined, align: al(o.align || 'left'), valign: 'middle', rtlMode: rtl, margin: [0.06, 0.1, 0.06, 0.1] } });
    const rows = [order(C.head.map((h) => cell(h, { bold: true, color: K.white, fill: K.deep, size: 12 })))];
    C.rows.forEach((r) => rows.push(order([cell(r[0], { bold: true }), cell(r[1], { color: K.ink2, size: 12 }), cell(r[2], { bold: true, size: rtl ? 16 : 18, color: K.accentInk })])));
    s.addTable(rows, { x: mx(0.6, 6.8), y: 1.55, w: 6.8, colW: order(colW), rowH: [0.45, 0.9, 0.9, 0.9, 0.9], border: { type: 'solid', pt: 0.75, color: K.border }, fill: { color: K.white } });
    text(s, C.note, { x: 0.6, y: 5.75, w: 6.8, h: 0.35, size: 12, color: K.warning, weight: 'semi' });
    const tx = 7.9, tw = W - 0.6 - tx;
    line(s, tx + 0.16, 1.85, tx + 0.16, 4.95, { color: K.borderStrong, width: 1.5 });
    C.timeline.forEach(([h, b], i) => {
      const y = 1.6 + i * 1.2;
      oval(s, { x: tx + 0.02, y: y + 0.08, w: 0.28, h: 0.28, fill: i === 0 ? K.jade : K.deep });
      text(s, h, { x: tx + 0.55, y, w: tw - 0.55, h: 0.38, size: 15, weight: 'semi', color: K.deep });
      text(s, b, { x: tx + 0.55, y: y + 0.4, w: tw - 0.55, h: 0.75, size: 12.5, color: K.ink2 });
    });
    rect(s, { x: tx, y: 5.25, w: tw, h: 0.85, radius: 0.08, fill: K.accentSoft });
    text(s, C.cost, { x: tx + 0.2, y: 5.25, w: tw - 0.4, h: 0.85, size: 13, weight: 'semi', color: K.accentInk, valign: 'middle' });
    s.addNotes(C.notes);
  }
  { // B5
    const C = T.b5; const s = add('BACKUP', SEC_BACKUP, C.title);
    const order = (arr) => (rtl ? [...arr].reverse() : arr);
    const cell = (t, o = {}) => ({ text: t, options: { fontFace: o.bold ? F.semi : F.body, fontSize: 12, color: o.color || K.ink, fill: o.fill ? { color: o.fill } : undefined, align: al(o.align || 'left'), valign: 'middle', rtlMode: rtl, margin: [0.04, 0.08, 0.04, 0.08] } });
    const rows = [order(C.head.map((h, i) => cell(h, { bold: true, color: K.white, fill: K.deep, align: i ? 'right' : 'left' })))];
    C.rows.forEach((r, ri) => rows.push(order(r.map((v, i) => cell(v, { bold: ri >= 4 && i < 2, align: i ? 'right' : 'left', fill: ri === 4 ? K.accentSoft : undefined })))));
    const colW = [2.0, 0.9, 0.9, 1.05, 1.05, 1.7];
    s.addTable(rows, { x: mx(0.6, 7.6), y: 1.5, w: 7.6, colW: order(colW), rowH: 0.48, border: { type: 'solid', pt: 0.75, color: K.border }, fill: { color: K.white } });
    bulletCol(s, C.method, 8.6, 1.5, 4.13, 4.8, 13);
    caption(s, C.caption);
    s.addNotes(C.notes);
  }
  { // B6
    const C = T.b6; const s = add('BACKUP', SEC_BACKUP, C.title);
    text(s, C.stat1, { x: 0.6, y: 1.45, w: 4, h: 0.8, size: 44, weight: 'xbold', latin: true, color: K.deep });
    text(s, C.stat1Text, { x: 0.6, y: 2.25, w: 4.2, h: 0.95, size: 13, color: K.ink2 });
    text(s, C.stat2, { x: 0.6, y: 3.35, w: 4, h: 0.8, size: 36, weight: 'xbold', latin: true, color: K.warning });
    text(s, C.stat2Text, { x: 0.6, y: 4.1, w: 4.2, h: 0.95, size: 13, color: K.ink2 });
    const order = (arr) => (rtl ? [...arr].reverse() : arr);
    const cell = (t, o = {}) => ({ text: t, options: { fontFace: o.bold ? F.semi : F.body, fontSize: 12, color: o.color || K.ink, fill: o.fill ? { color: o.fill } : undefined, align: al('left'), valign: 'middle', rtlMode: rtl, margin: [0.05, 0.1, 0.05, 0.1] } });
    const rows = [order(C.head.map((h) => cell(h, { bold: true, color: K.white, fill: K.deep })))];
    C.rows.forEach((r) => rows.push(order(r.map((v, i) => { const c = cell(v, { bold: i === 0 }); if (i > 0) c.options.rtlMode = false; return c; }))));
    s.addTable(rows, { x: mx(5.3, 7.43), y: 1.5, w: 7.43, colW: order([1.75, 2.84, 2.84]), rowH: [0.55, 0.48, 0.48, 0.48, 0.48, 0.48], border: { type: 'solid', pt: 0.75, color: K.border }, fill: { color: K.white } });
    rect(s, { x: 5.3, y: 4.85, w: 7.43, h: 1.05, radius: 0.08, fill: K.sand });
    text(s, C.note, { x: 5.5, y: 4.85, w: 7.03, h: 1.05, size: 12.5, color: K.ink, valign: 'middle' });
    s.addNotes(C.notes);
  }
  { // B7
    const C = T.b7; const s = add('BACKUP', SEC_BACKUP, C.title);
    const order = (arr) => (rtl ? [...arr].reverse() : arr);
    const cell = (t, o = {}) => ({ text: t, options: { fontFace: o.bold ? F.semi : F.body, fontSize: 13, color: o.color || K.ink, fill: o.fill ? { color: o.fill } : undefined, align: al('left'), valign: 'middle', rtlMode: rtl, margin: [0.06, 0.12, 0.06, 0.12] } });
    const rows = [order(C.head.map((h) => cell(h, { bold: true, color: K.white, fill: K.deep })))];
    C.rows.forEach((r) => rows.push(order([cell(r[0], { bold: true }), cell(r[1])])));
    s.addTable(rows, { x: mx(0.6, W - 1.2), y: 1.5, w: W - 1.2, colW: order([3.4, W - 1.2 - 3.4]), rowH: [0.45, 0.62, 0.62, 0.62, 0.62, 0.62, 0.62], border: { type: 'solid', pt: 0.75, color: K.border }, fill: { color: K.white } });
    text(s, C.stack, { x: 0.6, y: 5.95, w: W - 1.2, h: 0.4, size: 12, color: K.ink2 });
    s.addNotes(C.notes);
  }
  { // B8
    const C = T.b8; const s = add('BACKUP', SEC_BACKUP, C.title);
    const sw = (W - 1.2 - 3 * 0.3) / 4;
    C.stats.forEach(([n, t], i) => {
      const x = 0.6 + i * (sw + 0.3);
      rect(s, { x, y: 1.5, w: sw, h: 1.75, radius: 0.08, fill: K.surface2 });
      text(s, n, { x: x + 0.25, y: 1.62, w: sw - 0.5, h: 0.75, size: 40, weight: 'xbold', latin: true, color: K.deep });
      text(s, t, { x: x + 0.25, y: 2.4, w: sw - 0.5, h: 0.8, size: 12, color: K.ink2 });
    });
    bulletCol(s, C.bullets, 0.6, 3.6, W - 1.2, 2.6, 15);
    s.addNotes(C.notes);
  }
  { // B9
    const C = T.b9; const s = add('BACKUP', SEC_BACKUP, C.title);
    text(s, C.templatesLabel, { x: 0.6, y: 1.5, w: 6, h: 0.35, size: 14, weight: 'semi', color: K.ink2 });
    C.templates.forEach((t, i) => {
      const x = 0.6 + (i % 2) * 2.9, y = 1.98 + Math.floor(i / 2) * 0.72;
      rect(s, { x, y, w: 2.7, h: 0.55, radius: 0.08, fill: K.surface2, line: K.border });
      text(s, t, { x: x + 0.15, y, w: 2.4, h: 0.55, size: 13, latin: true, ltr: true, color: K.ink, valign: 'middle', align: 'center' });
    });
    bulletCol(s, C.rules, 6.75, 1.5, 5.98, 4.8, 14);
    s.addNotes(C.notes);
  }
  { // B10
    const C = T.b10; const s = add('BACKUP', SEC_BACKUP, C.title);
    const cw = (W - 1.2 - 0.3) / 2;
    C.cards.forEach(([h, b], i) => {
      const x = 0.6 + (i % 2) * (cw + 0.3), y = 1.5 + Math.floor(i / 2) * 2.05;
      rect(s, { x, y, w: cw, h: 1.8, radius: 0.08, fill: K.surface2 });
      text(s, h, { x: x + 0.3, y: y + 0.22, w: cw - 0.6, h: 0.4, size: 17, weight: 'semi', color: K.deep });
      text(s, b, { x: x + 0.3, y: y + 0.7, w: cw - 0.6, h: 0.95, size: 14, color: K.ink2 });
    });
    text(s, C.note, { x: 0.6, y: 5.75, w: W - 1.2, h: 0.35, size: 13, weight: 'semi', color: K.warning });
    s.addNotes(C.notes);
  }
  { // B11
    const C = T.b11; const s = add('BACKUP', SEC_BACKUP, C.title);
    const cw = (W - 1.2 - 0.5) / 2;
    [[C.leftLabel, C.left, K.dangerSoft, K.danger], [C.rightLabel, C.right, K.surface2, K.ink2]].forEach(([h, items, fill, col], i) => {
      const x = 0.6 + i * (cw + 0.5);
      rect(s, { x, y: 1.5, w: cw, h: 4.6, radius: 0.1, fill });
      text(s, h, { x: x + 0.35, y: 1.75, w: cw - 0.7, h: 0.45, size: 18, weight: 'semi', color: col });
      bullets(s, items, { x: x + 0.35, y: 2.35, w: cw - 0.7, h: 3.6, size: 15, color: K.ink });
    });
    s.addNotes(C.notes);
  }
  { // B12
    const C = T.b12; const s = add('BACKUP', SEC_BACKUP, C.title);
    const runs = C.items.map((it, i) => ({ text: it, options: { bullet: { type: 'number', indent: 20 }, breakLine: i < C.items.length - 1, rtlMode: rtl } }));
    text(s, runs, { x: 0.6, y: 1.5, w: W - 1.2, h: 4.8, size: 14, color: K.ink, paraSpaceAfter: 14 });
    s.addNotes(C.notes);
  }


  return { pres, ANIM, THEME: { name: 'TALAFI', headFontFace: F.xbold, bodyFontFace: F.body, colors: THEME_COLORS } };
}

(async () => {
  const which = process.argv[2] || 'all';
  const outDir = ROOT;
  const { addMotion } = require('./motion');
  let applyTheme = null;
  try { ({ applyTheme } = require(process.env.PPTX_APPLY_THEME || 'apply_theme')); } catch { /* optional */ }
  for (const lang of which === 'all' ? ['en', 'ar'] : [which]) {
    const { pres, THEME, ANIM } = build(lang);
    const file = path.join(outDir, `TALAFI-pitch-${lang.toUpperCase()}.pptx`);
    await pres.writeFile({ fileName: file });
    if (applyTheme) await applyTheme(file, THEME);
    await addMotion(file, ANIM, lang === 'ar');
    console.log('wrote', path.relative(process.cwd(), file), applyTheme ? '(theme applied)' : '', `motion on ${ANIM.length} slides`);
  }
})();
