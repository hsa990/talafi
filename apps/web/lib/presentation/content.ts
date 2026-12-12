/**
 * Presentation Mode copy: seven scenes, 290 s, English and Saudi business Arabic side by side so a
 * reviewer can check one against the other. Figures in notes come from persisted runs through
 * {placeholders}; nothing here is a hardcoded result except FLOW's own case A-1187 (ERP 120 / WMS 64 / shelf 18, order of 40).
 */
import type { Locale } from '@/lib/i18n/core';

export type SceneId = 'hook' | 'drift' | 'talafi' | 'live' | 'validation' | 'rollout' | 'close';
export interface SceneDef {
  id: SceneId;
  budget: number; // seconds
  steps: number; // presenter-controlled builds inside the scene
  title: Record<Locale, string>;
  notes: Record<Locale, string>;
}

export const TOTAL_BUDGET = 290;

export const SCENES: SceneDef[] = [
  {
    id: 'hook',
    budget: 20,
    steps: 3,
    title: { en: 'The hook', ar: 'المدخل' },
    notes: {
      en: 'Monday, 07:40, at DC 407. A store order for 40 grey storage boxes, article A-1187, is accepted. The ERP says 120. The WMS says 64. The shelf holds 18. The line ships 22 short and is flagged oversold. This is FLOW’s own case from the Challenge 3 brief.',
      ar: 'الإثنين، الساعة 07:40، في مركز التوزيع 407. يُقبل طلب متجر بأربعين صندوق تخزين رماديًا، الصنف A-1187. نظام ERP يقول 120، ونظام WMS يقول 64، والرف فيه 18 فقط. فيُشحن البند ناقصًا 22 وحدة ويُوسم بأنه مبيع بلا مخزون. هذه حالة فلو نفسها من وثيقة التحدي الثالث.',
    },
  },
  {
    id: 'drift',
    budget: 35,
    steps: 4,
    title: { en: 'Why the three truths drift', ar: 'لماذا تتباعد الحقائق الثلاث' },
    notes: {
      en: 'Stock moves through receiving, put-away, storage, damage and recovery, picking and dispatch. At every handover a record can slip: a posting arrives late, a transaction is posted twice, damage is set aside but never recorded, a picker takes six instead of five. Each error is small. Together they pull the three truths apart. The real problem is timing. Under FLOW’s 48-hour dispatch commitment, a gap found at the pick face is already a customer problem. And when ERP and WMS agree, that still proves nothing about the shelf.',
      ar: 'يمر المخزون بالاستلام ثم التخزين في الموقع ثم الحفظ، والتالف والاسترجاع، ثم الالتقاط والشحن. وفي كل انتقال قد يتأخر السجل: ترحيل يصل متأخرًا، أو حركة تُرحَّل مرتين، أو تالف يُعزل ولا يُسجَّل، أو منتقٍ يأخذ ستًا بدل خمس. كل خطأ صغير، لكنها مجتمعة تُبعد الحقائق الثلاث عن بعضها. والمشكلة الحقيقية في التوقيت: مع التزام فلو بالشحن خلال 48 ساعة، الفرق الذي نكتشفه عند الالتقاط صار مشكلة عند العميل. وتطابق ERP مع WMS لا يثبت شيئًا عن الرف.',
    },
  },
  {
    id: 'talafi',
    budget: 40,
    steps: 3,
    title: { en: 'Introducing TALAFI', ar: 'نقدّم تلافي' },
    notes: {
      en: 'TALAFI is an assurance layer above the ERP and the WMS. It is not a fourth ledger and it never posts stock. It reads the exports FLOW already has, reconciles them, and answers three questions. Where is a record most likely wrong? Predictive intelligence estimates discrepancy risk. Which checks protect the most orders today? Optimisation chooses feasible counts within the labour on shift. Is the fix proven? Deterministic evidence controls require a blind count and a supervisor’s approval before anything changes. Predict. Prioritize. Prevent.',
      ar: 'تلافي طبقة ضمان فوق ERP وWMS، وليس سجلًا رابعًا للمخزون ولا يرحّل أي كمية. يقرأ الملفات المصدّرة الموجودة لدى فلو، ويطابقها، ثم يجيب عن ثلاثة أسئلة: أين يُرجَّح أن يكون السجل خاطئًا؟ يقدّر الذكاء التنبؤي خطر الفروقات. وأي عمليات عدّ تحمي أكبر عدد من الطلبات اليوم؟ يختار المحسِّن مهام عدّ ممكنة ضمن العمالة المتاحة في الوردية. وهل التصحيح مثبت؟ تشترط ضوابط الأدلة عدًّا أعمى واعتماد المشرف قبل أي تغيير. نتنبأ بالخلل، ونستبق أثره.',
    },
  },
  {
    id: 'live',
    budget: 75,
    steps: 11,
    title: { en: 'Live product', ar: 'المنتج مباشرة' },
    notes: {
      en: 'This is the running product on synthetic data. {sku}: ERP and WMS both say {erp}, so reconciliation sees nothing wrong. The model ranks this position {rank} of {of}: it has not been counted for {days} days and it moves fast. {lines} orders need {demand} units today. With {budget} minutes and {workers} operators, the optimiser covers {covered} of {total} at-risk lines, against {baseline} for counting the biggest gaps first, and this position is in the plan. {operator} counts blind and never sees the expected quantity. He finds {observed}. Now the gap is confirmed, not predicted. TALAFI checks five known causes; none matches, so it says unexplained and asks for event history instead of guessing. The controller proposes a WMS correction; the supervisor approves it as an instruction, not a write. {ready} orders are protected. {short} is still {shortUnits} unit short, and we say so: fixing a record does not create stock.',
      ar: 'هذا المنتج يعمل الآن على بيانات اصطناعية. الصنف {sku}: نظاما ERP وWMS يقولان {erp}، فلا ترى المطابقة أي مشكلة. لكن النموذج يضع هذا الموقع في المرتبة {rank} من {of}، لأنه لم يُعدّ منذ {days} يومًا وحركته سريعة. {lines} طلبات تحتاج {demand} وحدة اليوم. بـ{budget} دقيقة و{workers} من مشغلي العد، يغطي المحسِّن {covered} من {total} بندًا معرّضًا للخطر، مقابل {baseline} عند البدء بأكبر الفروقات، وهذا الموقع ضمن الخطة. يعدّ {operator} عدًّا أعمى ولا يرى الكمية المتوقعة، فيجد {observed}. الآن الفرق مؤكد وليس متوقعًا. يفحص تلافي خمسة أسباب معروفة فلا يطابق أيٌّ منها، فيصنّفه غير مفسَّر ويطلب سجل الحركات بدل التخمين. يقترح مراقب المخزون تصحيحًا في WMS ويعتمده المشرف كتعليمات لا كتعديل مباشر. {ready} طلبات صارت محمية، و{short} ما زال ينقصه {shortUnits} وحدة، ونقولها بوضوح: تصحيح السجل لا يصنع مخزونًا.',
    },
  },
  {
    id: 'validation',
    budget: 45,
    steps: 4,
    title: { en: 'Scientific validation', ar: 'التحقق العلمي' },
    notes: {
      en: 'Does it work? We ran four policies on the same simulated warehouse: {seeds} seeds, {budget} counting minutes a day, the same safety rules. Periodic rotation leaves {random} short lines per fortnight, ABC {abc}, order-aware counting {rules}. The AI-enhanced plan reaches {ml}, but its gain over the rules is not statistically significant, so rules stay the default and the model is optional. Honesty cuts both ways: ABC ends with better record accuracy, because we spend minutes on orders, not on the book. These are synthetic results. FLOW’s four KPIs are targets for a pilot, not achievements.',
      ar: 'هل ينجح؟ جرّبنا أربع سياسات على المستودع المحاكى نفسه: {seeds} تشغيلًا، و{budget} دقيقة عدّ يوميًا، وقواعد السلامة نفسها. العدّ الدوري يترك {random} بندًا ناقصًا كل أسبوعين، وتصنيف ABC يترك {abc}، والعدّ المرتبط بالطلبات {rules}. الخطة المعززة بالذكاء الاصطناعي تصل إلى {ml}، لكن تحسّنها على القواعد ليس ذا دلالة إحصائية، لذلك تبقى القواعد هي الافتراضية والنموذج اختياري. والصدق يشمل ما لا يخدمنا: تصنيف ABC ينتهي بدقة سجلات أعلى، لأننا نصرف الدقائق على الطلبات لا على الدفاتر. هذه نتائج اصطناعية، ومؤشرات فلو الأربعة أهداف لتجربة ميدانية وليست إنجازات.',
    },
  },
  {
    id: 'rollout',
    budget: 45,
    steps: 3,
    title: { en: 'Implementation and safety', ar: 'التطبيق والسلامة' },
    notes: {
      en: 'How FLOW starts. Stage one: authorised exports and data checks. Stage two: daily reconciliation in shadow mode, changing nothing. Stage three: a one-zone pilot. Stage four: evaluation and calibration. Stage five: API integration, only if the pilot earns it. TALAFI replaces neither the WMS nor the ERP. Counts are blind, in safe windows, by authorised people and equipment. Damage is quarantined, every decision is audited, and staff data follows Saudi data protection rules. The first deliverable is simple: a Monday-morning reconciliation report on one page, before the first wave.',
      ar: 'كيف تبدأ فلو؟ المرحلة الأولى: ملفات مصدّرة معتمدة وفحص جودة البيانات. الثانية: مطابقة يومية في وضع المراقبة دون أي تغيير. الثالثة: تجربة في منطقة واحدة. الرابعة: التقييم والمعايرة. الخامسة: ربط عبر واجهات برمجية فقط إذا أثبتت التجربة جدواها. تلافي لا يستبدل WMS ولا ERP. العدّ أعمى، في نوافذ آمنة، بموظفين ومعدات مصرّح بها. التالف يُعزل، وكل قرار موثّق في سجل التدقيق، وبيانات الموظفين تخضع لأنظمة حماية البيانات في المملكة. وأول مُخرج بسيط: تقرير مطابقة صباح الاثنين في صفحة واحدة قبل أول موجة التقاط.',
    },
  },
  {
    id: 'close',
    budget: 30,
    steps: 3,
    title: { en: 'Closing', ar: 'الختام' },
    notes: {
      en: 'Three records will always disagree somewhere. TALAFI does not add a fourth. It turns the disagreement into one decision: what to check, in what order, and what to tell the customer. Protect the next shipment, not just the inventory record. TALAFI: Predict. Prioritize. Prevent. Thank you.',
      ar: 'ستختلف السجلات الثلاثة دائمًا في مكان ما. تلافي لا يضيف سجلًا رابعًا، بل يحوّل الاختلاف إلى قرار واحد: ماذا نعدّ، وبأي ترتيب، وماذا نقول للعميل. نحمي الشحنة القادمة، لا مجرد أرقام المخزون. تلافي: نتنبأ بالخلل، ونستبق أثره. شكرًا لكم.',
    },
  },
];

export const SCENE_START: number[] = SCENES.reduce<number[]>((a, s, i) => (a.push(i === 0 ? 0 : a[i - 1]! + SCENES[i - 1]!.budget), a), []);

/** On-screen copy. Short lines only: the presenter speaks, the screen proves. */
export const UI: Record<Locale, Record<string, string>> = {
  en: {
    slogan: 'Predict. Prioritize. Prevent.',
    hookTitle: 'The system says yes. The shelf says no.',
    erp: 'ERP',
    wms: 'WMS',
    shelf: 'Physical',
    erpSub: 'Client order system',
    wmsSub: 'Warehouse system',
    shelfSub: 'On the shelf at 07-14-B',
    unitsAtRisk: 'units ship short',
    atRiskNote: 'the ERP accepted an order for 40; the shelf held 18',
    illustrative: 'FLOW’s case A-1187 from the Challenge 3 brief, not measured TALAFI performance',
    driftTitle: 'Small slips, every handover',
    receiving: 'Receiving',
    putaway: 'Put-away',
    storage: 'Storage',
    damage: 'Damage & recovery',
    picking: 'Picking',
    dispatch: 'Dispatch',
    errPosting: 'Posting arrives late',
    errDuplicate: 'Posted twice',
    errDamage: 'Damage never recorded',
    errPick: 'Six picked, five recorded',
    discoveredLate: 'Found at the pick face',
    customer: 'The customer finds out first',
    sla: '48-hour dispatch commitment',
    agreeProves: 'ERP = WMS',
    agreeNot: 'does not prove the shelf',
    talafiLayer: 'An assurance layer, not a fourth ledger',
    sources: 'ERP and WMS exports',
    reconcile: 'Reconciliation',
    predict: 'Predictive ML',
    exposure: 'Order exposure',
    optimise: 'Optimisation',
    approve: 'Human-approved action',
    layerPredict: 'Predict',
    layerPredictSub: 'Estimates where a record is most likely wrong',
    layerPrioritise: 'Prioritize',
    layerPrioritiseSub: 'Chooses feasible counts that protect the most orders',
    layerPrevent: 'Prevent',
    layerPreventSub: 'Blind counts and supervisor approval before anything changes',
    noWrites: 'Reads exports. Never posts stock.',
    liveTitle: 'One SKU, end to end',
    validationTitle: 'Same warehouse, same minutes, four policies',
    rolloutTitle: 'Start Monday, change nothing',
    closeTitle: 'Protect the next shipment, not just the inventory record.',
    closeLine: 'TALAFI transforms inventory uncertainty into intelligent, prioritized and verifiable operational decisions.',
    toJudges: 'Open judge evidence',
  },
  ar: {
    slogan: 'نتنبأ بالخلل، ونستبق أثره.',
    hookTitle: 'النظام يؤكد توفر المخزون، لكن الرف يقول غير ذلك.',
    erp: 'ERP',
    wms: 'WMS',
    shelf: 'الفعلي',
    erpSub: 'نظام طلبات العميل',
    wmsSub: 'نظام إدارة المستودع',
    shelfSub: 'على الرف في 07-14-B',
    unitsAtRisk: 'وحدة شُحنت ناقصة',
    atRiskNote: 'قبل ERP طلبًا بأربعين وحدة، وكان على الرف 18 فقط',
    illustrative: 'حالة فلو A-1187 من وثيقة التحدي الثالث، وليست أداءً مقاسًا لتلافي',
    driftTitle: 'زلات صغيرة في كل انتقال',
    receiving: 'الاستلام',
    putaway: 'التخزين في الموقع',
    storage: 'الحفظ',
    damage: 'التالف والاسترجاع',
    picking: 'الالتقاط',
    dispatch: 'الشحن',
    errPosting: 'ترحيل متأخر',
    errDuplicate: 'ترحيل مكرر',
    errDamage: 'تالف لم يُسجَّل',
    errPick: 'التُقطت ست وسُجّلت خمس',
    discoveredLate: 'يُكتشف عند الالتقاط',
    customer: 'العميل يعرف قبلنا',
    sla: 'التزام بالشحن خلال 48 ساعة',
    agreeProves: 'ERP = WMS',
    agreeNot: 'لا يثبت ما على الرف',
    talafiLayer: 'طبقة ضمان، وليست سجلًا رابعًا',
    sources: 'ملفات ERP وWMS المصدّرة',
    reconcile: 'المطابقة',
    predict: 'التعلم الآلي التنبؤي',
    exposure: 'انكشاف الطلبات',
    optimise: 'التحسين',
    approve: 'إجراء يعتمده إنسان',
    layerPredict: 'نتنبأ',
    layerPredictSub: 'يقدّر أين يُرجَّح أن يكون السجل خاطئًا',
    layerPrioritise: 'نرتّب الأولويات',
    layerPrioritiseSub: 'يختار عمليات عدّ ممكنة تحمي أكبر عدد من الطلبات',
    layerPrevent: 'نستبق',
    layerPreventSub: 'عدّ أعمى واعتماد المشرف قبل أي تغيير',
    noWrites: 'يقرأ الملفات المصدّرة ولا يرحّل أي كمية.',
    liveTitle: 'صنف واحد من البداية إلى النهاية',
    validationTitle: 'المستودع نفسه، الدقائق نفسها، أربع سياسات',
    rolloutTitle: 'نبدأ يوم الاثنين دون تغيير أي شيء',
    closeTitle: 'نحمي الشحنة القادمة، لا مجرد أرقام المخزون.',
    closeLine: 'تلافي يحوّل عدم اليقين في المخزون إلى قرارات تشغيلية ذكية ومرتّبة الأولوية وقابلة للتحقق.',
    toJudges: 'افتح أدلة لجنة التحكيم',
  },
};

export function fill(s: string, p: Record<string, string | number | null | undefined>) {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (p[k] === undefined || p[k] === null ? '…' : String(p[k])));
}

/** Typed accessor with English fallback: `ui('ar')('slogan')`. */
export const ui = (l: Locale) => (k: string): string => UI[l]![k] ?? UI.en![k] ?? k;
