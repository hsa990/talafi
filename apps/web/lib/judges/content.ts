/**
 * Judge Evidence Mode content. Every figure here is copied from a persisted artifact or a repo document:
 * docs/evaluation.md, docs/model-card.md, docs/security.md, docs/test-report.md, docs/status.md,
 * artifacts/lab/saved-run-v1.json. Each entry carries the evidence class it rests on.
 */
export type EvidenceTag = 'implemented' | 'simulated' | 'external' | 'awaiting';
export type Bi = { en: string; ar: string };
export interface JudgeEntry {
  id: string;
  section: 'qa' | 'evidence';
  tags: EvidenceTag[];
  q: Bi;
  a: Bi;
  points: { en: string[]; ar: string[] };
  links: { href: string; label: Bi }[];
  kw?: string;
}

export const TAG_LABEL: Record<EvidenceTag, Bi> = {
  implemented: { en: 'Implemented', ar: 'مُنفَّذ' },
  simulated: { en: 'Simulated, synthetic data', ar: 'محاكاة ببيانات اصطناعية' },
  external: { en: 'External reference', ar: 'مرجع خارجي' },
  awaiting: { en: 'Awaiting pilot validation', ar: 'بانتظار التحقق في التجربة' },
};

const L = {
  lab: { href: '/lab', label: { en: 'Simulation lab', ar: 'مختبر المحاكاة' } },
  predict: { href: '/predict', label: { en: 'Risk model', ar: 'نموذج المخاطر' } },
  priority: { href: '/priority', label: { en: 'Verification plan', ar: 'خطة التحقق' } },
  recon: { href: '/reconciliation', label: { en: 'Daily reconciliation report', ar: 'تقرير المطابقة اليومي' } },
  cases: { href: '/exceptions', label: { en: 'Exceptions by root cause', ar: 'الاستثناءات حسب السبب الجذري' } },
  orders: { href: '/orders', label: { en: 'Order exposure', ar: 'انكشاف الطلبات' } },
  field: { href: '/field', label: { en: 'Floor counting', ar: 'العدّ الميداني' } },
  agent: { href: '/agent', label: { en: 'Shift agent', ar: 'وكيل الوردية' } },
  copilot: { href: '/copilot', label: { en: 'Copilot', ar: 'المساعد' } },
  insights: { href: '/insights', label: { en: 'KPIs and analytics', ar: 'المؤشرات والتحليلات' } },
  admin: { href: '/admin', label: { en: 'Audit trail', ar: 'سجل التدقيق' } },
  pres: { href: '/presentation', label: { en: 'Presentation', ar: 'العرض التقديمي' } },
};

export const ENTRIES: JudgeEntry[] = [
  /* ───────────── the fifteen questions ───────────── */
  {
    id: 'why-not-wms',
    section: 'qa',
    tags: ['implemented', 'simulated'],
    q: { en: 'Why not just use the WMS?', ar: 'لماذا لا نكتفي بنظام إدارة المستودعات؟' },
    a: {
      en: 'The WMS counts locations and the ERP keeps the books. Neither tells you which of today’s order lines are at risk, or which counts protect the most of them in the minutes you have. TALAFI answers that question and leaves both systems untouched.',
      ar: 'نظام إدارة المستودعات يعدّ المواقع، ونظام ERP يحفظ الدفاتر، ولا يخبرك أيٌّ منهما بأي بنود طلبات اليوم معرّضة للخطر، ولا بأي عمليات العدّ تحمي أكبر عدد منها في الدقائق المتاحة. تلافي يجيب عن هذا السؤال دون أن يمسّ أيًّا من النظامين.',
    },
    points: {
      en: ['Same 90 minutes a day: ABC cycle counting left 4.00 short lines per 14 days, order-aware planning 3.20 (paired −0.80, 95% CI −1.28 to −0.32, 20 seeds).', 'TALAFI reads exports and writes instructions. It never posts stock.'],
      ar: ['بنفس الدقائق التسعين يوميًا: العدّ الدوري بتصنيف ABC ترك 4.00 بنود ناقصة لكل 14 يومًا، والتخطيط المرتبط بالطلبات 3.20 (فرق مقترن −0.80، فترة ثقة 95% من −1.28 إلى −0.32، عبر 20 تشغيلًا).', 'تلافي يقرأ الملفات المصدّرة ويكتب تعليمات، ولا يرحّل المخزون أبدًا.'],
    },
    links: [L.lab, L.priority],
    kw: 'cycle count erp replace fourth ledger',
  },
  {
    id: 'innovative',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'What is innovative here?', ar: 'ما الجديد في هذا الحل؟' },
    a: {
      en: 'It plans counts against order lines, not against stock records. The optimiser maximises how many order lines are fully verified before their pick time, inside labour, safety and qualification limits, then a different person approves the plan.',
      ar: 'يخطط عمليات العدّ وفق بنود الطلبات لا وفق سجلات المخزون. يرفع المُحسِّن عدد بنود الطلبات التي يُتحقق منها بالكامل قبل موعد التقاطها، ضمن حدود العمالة والسلامة والتأهيل، ثم يعتمد الخطة شخص آخر غير من اقترحها.',
    },
    points: {
      en: ['Demo plan: 42 of 50 at-risk lines covered in 180 minutes (CP-SAT, optimal) against 19 for largest-gap-first.', 'Detection, intervention, remaining shortage and fulfilment are separate states. Correcting a record never counts as fixing an order.'],
      ar: ['خطة العرض: تغطية 42 من 50 بندًا معرّضًا للخطر في 180 دقيقة (CP-SAT، حل أمثل) مقابل 19 لقاعدة الفرق الأكبر أولًا.', 'الاكتشاف والتدخل والنقص المتبقي والتنفيذ حالات منفصلة، وتصحيح السجل لا يُحتسب إصلاحًا للطلب.'],
    },
    links: [L.priority, L.orders],
    kw: 'novel unique optimisation order-aware',
  },
  {
    id: 'why-ai',
    section: 'qa',
    tags: ['implemented', 'simulated'],
    q: { en: 'Why use AI at all?', ar: 'لماذا نستخدم الذكاء الاصطناعي أصلًا؟' },
    a: {
      en: 'To rank which records are most likely wrong when the books agree. The model ranks better than the rules (PR-AUC 0.442 against 0.292), but it did not significantly cut short order lines in simulation, so the rules are the default and the model is an option.',
      ar: 'لترتيب السجلات الأرجح خطأً حين تتطابق الدفاتر. النموذج يرتّب أفضل من القواعد (PR-AUC بقيمة 0.442 مقابل 0.292)، لكنه لم يخفّض بنود الطلبات الناقصة بدلالة إحصائية في المحاكاة، لذا تبقى القواعد هي الخيار الافتراضي والنموذج خيار إضافي.',
    },
    points: {
      en: ['AI-enhanced vs rules: −0.15 short lines, 95% CI −0.31 to 0.01, not significant.', 'It finds more gaps before pick when stock is misplaced (+1.8, CI 0.47 to 3.13) or damaged (+1.4).'],
      ar: ['المعزز بالذكاء الاصطناعي مقابل القواعد: −0.15 بند ناقص، فترة ثقة 95% من −0.31 إلى 0.01، بلا دلالة إحصائية.', 'يكتشف فروقات أكثر قبل الالتقاط عند وضع البضاعة في غير موقعها (+1.8، فترة ثقة 0.47 إلى 3.13) أو عند التلف (+1.4).'],
    },
    links: [L.predict, L.lab],
    kw: 'machine learning value decoration',
  },
  {
    id: 'data-needed',
    section: 'qa',
    tags: ['implemented', 'awaiting'],
    q: { en: 'What data do you need?', ar: 'ما البيانات التي تحتاجونها؟' },
    a: {
      en: 'Six CSV exports any ERP and WMS can produce: ERP and WMS snapshots at the same cutoff, inventory events, count history, open orders and location master data. For the model to learn at a real site, counts must also record the book quantity at count time.',
      ar: 'ستة ملفات CSV يستطيع أي نظام ERP أو WMS تصديرها: لقطتا ERP وWMS عند وقت القطع نفسه، وحركات المخزون، وسجل العدّ، والطلبات المفتوحة، وبيانات المواقع. ولكي يتعلم النموذج في موقع حقيقي، يجب أن يسجّل العدّ الكمية الدفترية وقت العدّ.',
    },
    points: {
      en: ['Templates are in docs/templates/. Every row keeps its provenance; rejected rows keep their reasons.', 'No access to live systems is needed for the shadow pilot.'],
      ar: ['القوالب في docs/templates/، وكل صف يحتفظ بمصدره، والصفوف المرفوضة تحتفظ بأسباب رفضها.', 'لا حاجة إلى الوصول للأنظمة الحية في تجربة المراقبة.'],
    },
    links: [L.recon],
    kw: 'csv templates import inputs',
  },
  {
    id: 'training',
    section: 'qa',
    tags: ['simulated'],
    q: { en: 'How was the model trained?', ar: 'كيف دُرِّب النموذج؟' },
    a: {
      en: 'On synthetic warehouse worlds with hidden true stock. Logistic regression and CatBoost were compared on validation worlds; logistic regression won (PR-AUC 0.440 against 0.415), was calibrated, then frozen before the test worlds were opened.',
      ar: 'على مستودعات اصطناعية يُعرف فيها المخزون الحقيقي المخفي. قورن الانحدار اللوجستي بـCatBoost على عوالم التحقق، ففاز الانحدار اللوجستي (PR-AUC بقيمة 0.440 مقابل 0.415)، ثم عُويِر وجُمِّد قبل فتح عوالم الاختبار.',
    },
    points: {
      en: ['Train n = 6,350, validation n = 1,578, test n = 4,177 counts.', '31 features, contract talafi-features-v1, fixed seeds, artifact checksums verified at load.'],
      ar: ['التدريب 6,350 عدًّا، والتحقق 1,578، والاختبار 4,177.', '31 خاصية وفق عقد talafi-features-v1، ببذور ثابتة، والتحقق من بصمات الملفات عند التحميل.'],
    },
    links: [L.predict],
    kw: 'logistic regression catboost calibration',
  },
  {
    id: 'leakage',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'How do you prevent data leakage?', ar: 'كيف تمنعون تسرّب البيانات؟' },
    a: {
      en: 'Every feature is computed strictly before the count’s time. Later counts, corrections, dispatch outcomes, simulator truth and position IDs are excluded, and records stamped after the cutoff are ignored and flagged. Tests assert both.',
      ar: 'تُحسب كل خاصية قبل وقت العدّ حصرًا. تُستبعد عمليات العدّ اللاحقة والتصحيحات ونتائج الشحن والحقيقة المخفية في المحاكاة ومعرّفات المواقع، وتُتجاهل السجلات المؤرخة بعد وقت القطع ويُنبَّه إليها. وتتحقق الاختبارات من ذلك.',
    },
    points: {
      en: ['Tests: test_features_ignore_post_cutoff_records, test_policies_cannot_read_hidden_truth, test_observation_contains_no_truth.', 'Test worlds 201–203 were never seen in training.'],
      ar: ['الاختبارات: test_features_ignore_post_cutoff_records وtest_policies_cannot_read_hidden_truth وtest_observation_contains_no_truth.', 'عوالم الاختبار 201 إلى 203 لم تُستخدم في التدريب قط.'],
    },
    links: [L.predict],
    kw: 'as-of cutoff future features',
  },
  {
    id: 'validation',
    section: 'qa',
    tags: ['simulated'],
    q: { en: 'How did you validate it?', ar: 'كيف تحققتم من صحته؟' },
    a: {
      en: 'On unseen test worlds labelled only by random audits, so the sample is not biased toward positions the model would pick. Policies were compared over equal labour with common random numbers across 20 seeds, with paired confidence intervals.',
      ar: 'على عوالم اختبار لم تُرَ من قبل، مصنّفة بعمليات تدقيق عشوائية فقط، فلا تنحاز العينة إلى المواقع التي سيختارها النموذج. وقورنت السياسات بنفس العمالة وبأرقام عشوائية مشتركة عبر 20 تشغيلًا، مع فترات ثقة مقترنة.',
    },
    points: {
      en: ['Test PR-AUC 0.442 (95% cluster-bootstrap CI 0.403–0.492), ROC-AUC 0.767, Brier 0.126.', 'Top score band is over-confident: 0.96 predicted, 0.56 observed (n = 32). The UI shows the observed rate beside each score.'],
      ar: ['PR-AUC في الاختبار 0.442 (فترة ثقة 95% بطريقة bootstrap العنقودية 0.403 إلى 0.492)، وROC-AUC بقيمة 0.767، وBrier بقيمة 0.126.', 'الشريحة العليا مفرطة الثقة: متوقع 0.96 ومرصود 0.56 (32 حالة)، وتعرض الواجهة المعدّل المرصود بجانب كل درجة.'],
    },
    links: [L.predict, L.lab],
    kw: 'test set random audit calibration bootstrap',
  },
  {
    id: 'hallucination',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'What about AI hallucination?', ar: 'وماذا عن هلوسة الذكاء الاصطناعي؟' },
    a: {
      en: 'Nothing a language model writes changes data. The Copilot answers through read-only, tenant-scoped tools and shows the records each answer came from. Without an approved API key it runs in evidence mode with no language model at all.',
      ar: 'لا يغيّر أي نص يكتبه نموذج لغوي أي بيانات. يجيب المساعد عبر أدوات للقراءة فقط ومقيّدة بالمنشأة، ويعرض السجلات التي بُنيت عليها كل إجابة. ودون مفتاح API معتمد يعمل في وضع الأدلة دون أي نموذج لغوي.',
    },
    points: {
      en: ['No write tools exist for the Copilot: it cannot approve, count, correct or export.', 'Every figure the model and simulator show comes from a persisted run.'],
      ar: ['لا توجد أدوات كتابة للمساعد: لا يستطيع الاعتماد ولا العدّ ولا التصحيح ولا التصدير.', 'كل رقم يعرضه النموذج أو المحاكاة مصدره تشغيل محفوظ.'],
    },
    links: [L.copilot, L.agent],
    kw: 'llm copilot claude grounding',
  },
  {
    id: 'records-agree-missing',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'What if ERP and WMS agree but the stock is missing?', ar: 'ماذا لو تطابق ERP وWMS لكن البضاعة مفقودة؟' },
    a: {
      en: 'That is the case TALAFI is built for. Agreeing records are labelled “records agree, unverified”, never “correct”. The model ranks them by risk and the planner sends a blind count before the pick.',
      ar: 'هذه هي الحالة التي بُني تلافي من أجلها. تُصنَّف السجلات المتطابقة «متطابقة وغير متحقق منها» لا «صحيحة». يرتّبها النموذج حسب المخاطر، ويرسل المخطط عدًّا أعمى قبل الالتقاط.',
    },
    points: {
      en: ['Live walkthrough SKU-70022: ERP 20 = WMS 20, blind count 17, two lines kept, one line 1 unit short and sent to the client for a decision.'],
      ar: ['في العرض الحي للصنف SKU-70022: ERP 20 = WMS 20، والعدّ الأعمى 17، فحُميَ بندان، وبقي بند ناقص وحدة واحدة أُحيل إلى العميل لاتخاذ القرار.'],
    },
    links: [L.orders, L.pres],
    kw: 'phantom stock shelf blind count',
  },
  {
    id: 'model-wrong',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'What happens when the model is wrong?', ar: 'ماذا يحدث حين يخطئ النموذج؟' },
    a: {
      en: 'A wrong score costs one count, never a stock change. Scores only re-order which positions get counted; the blind count decides, a person investigates, and a different person approves any correction. Random audits keep checking positions the model ignores.',
      ar: 'الدرجة الخاطئة تكلّف عدًّا واحدًا، ولا تغيّر المخزون أبدًا. فالدرجات تعيد ترتيب المواقع المرشحة للعدّ فقط، والعدّ الأعمى هو الفيصل، ويحقق فيه موظف، ويعتمد أي تصحيح موظف آخر. وتستمر عمليات التدقيق العشوائي في فحص المواقع التي يتجاهلها النموذج.',
    },
    points: { en: ['20 minutes a day of random audit are reserved in every policy.'], ar: ['تُخصَّص 20 دقيقة يوميًا للتدقيق العشوائي في كل سياسة.'] },
    links: [L.predict, L.cases],
    kw: 'false positive negative error',
  },
  {
    id: 'ai-down',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'What if the AI service goes down?', ar: 'ماذا لو توقفت خدمة الذكاء الاصطناعي؟' },
    a: {
      en: 'The core keeps working: import, reconciliation, exposure, cases, field counting, reports and planning. The planner falls back to its TypeScript solver and says so on screen; risk ranking keeps the last persisted run.',
      ar: 'تستمر الوظائف الأساسية: الاستيراد والمطابقة والانكشاف والحالات والعدّ الميداني والتقارير والتخطيط. ويتحول المخطط إلى محلل TypeScript ويُظهر ذلك على الشاشة، ويحتفظ ترتيب المخاطر بآخر تشغيل محفوظ.',
    },
    points: {
      en: ['The public demo runs without the Python service: plan 42 of 50 with GREEDY_TS, 3 of 3 remote resets.', 'No language model is required anywhere in the core.'],
      ar: ['العرض العام يعمل دون خدمة Python: الخطة 42 من 50 بمحلل GREEDY_TS في 3 من 3 عمليات إعادة ضبط عن بُعد.', 'لا يحتاج أي جزء أساسي إلى نموذج لغوي.'],
    },
    links: [L.priority],
    kw: 'outage fallback degraded python down',
  },
  {
    id: 'optimiser-safety',
    section: 'qa',
    tags: ['implemented'],
    q: { en: 'How is the optimiser kept safe?', ar: 'كيف تُضمن سلامة المُحسِّن؟' },
    a: {
      en: 'Safety is a constraint, not a weight. Live-aisle positions without an approved window are never scheduled, upper racks need a reach-truck qualified operator inside the access window, and a count stays locked until the safety checks are ticked. Deferring for safety is one tap with no penalty.',
      ar: 'السلامة قيد وليست وزنًا. لا تُجدوَل مواقع الممرات النشطة دون نافذة معتمدة، وتتطلب الرفوف العلوية مشغّلًا مؤهلًا لقيادة الرافعة داخل نافذة الوصول، ويبقى العدّ مقفلًا حتى تُستوفى فحوص السلامة. والتأجيل لأسباب السلامة بنقرة واحدة دون أي عقوبة.',
    },
    points: {
      en: ['Scenario F, M-03-01: excluded as SAFETY_INELIGIBLE and shown in the plan’s omitted list.', 'A supervisor who did not propose the plan must approve it before any task is assigned.'],
      ar: ['السيناريو F، الموقع M-03-01: مستبعد بسبب SAFETY_INELIGIBLE ويظهر في قائمة المستبعدات في الخطة.', 'يجب أن يعتمد الخطة مشرف غير من اقترحها قبل إسناد أي مهمة.'],
    },
    links: [L.priority, L.field],
    kw: 'constraints reach truck live aisle human factors',
  },
  {
    id: 'effort',
    section: 'qa',
    tags: ['implemented', 'awaiting'],
    q: { en: 'How much effort to implement?', ar: 'ما الجهد المطلوب للتطبيق؟' },
    a: {
      en: 'A shadow pilot needs exports, not integration: the six CSV templates, one zone, 4 to 6 weeks, and counts recorded with the book quantity. Nothing writes back. API integration comes only if the pilot earns it.',
      ar: 'تجربة المراقبة تحتاج ملفات مصدّرة لا تكاملًا: القوالب الستة، ومنطقة واحدة، من 4 إلى 6 أسابيع، وتسجيل الكمية الدفترية مع كل عدّ. ولا يُكتب شيء في الأنظمة، ويأتي الربط عبر الواجهات البرمجية فقط إذا أثبتت التجربة جدواها.',
    },
    points: { en: ['Setup is one command on a laptop (npm run setup).'], ar: ['الإعداد بأمر واحد على جهاز محمول (npm run setup).'] },
    links: [L.recon],
    kw: 'pilot rollout integration time',
  },
  {
    id: 'scale',
    section: 'qa',
    tags: ['implemented', 'awaiting'],
    q: { en: 'Will it scale?', ar: 'هل يتوسع الحل؟' },
    a: {
      en: 'The demo plan (50 lines, 53 candidate positions) solves in under 0.01 s. Every read and write is tenant-scoped, so sites stay separate. Performance at FLOW’s real volume has not been measured and is part of the pilot.',
      ar: 'تُحل خطة العرض (50 بندًا و53 موقعًا مرشحًا) في أقل من 0.01 ثانية، وكل قراءة وكتابة مقيّدة بالمنشأة فتبقى المواقع منفصلة. أما الأداء بحجم فلو الفعلي فلم يُقس بعد، وهو جزء من التجربة.',
    },
    points: { en: ['Above the exact-solver size the TypeScript fallback switches to a deadline-aware greedy with a feasibility check.'], ar: ['فوق حجم الحل الدقيق ينتقل المحلل الاحتياطي إلى خوارزمية جشعة تراعي المواعيد مع فحص الجدوى.'] },
    links: [L.priority],
    kw: 'performance volume multi-site tenants',
  },
  {
    id: 'measure-value',
    section: 'qa',
    tags: ['awaiting'],
    q: { en: 'How will you measure value?', ar: 'كيف ستقيسون القيمة؟' },
    a: {
      en: 'Against FLOW’s four KPIs, with the brief’s baselines and targets: inventory accuracy 96.8% to at least 99.5%, oversold lines 149 a month to under 40, adjustment value index 118 to under 50, and time to resolve a gap 6.5 days to 2 days or less. We would measure our own pre-pilot baseline in shadow mode first, then the same four numbers during the pilot. These are FLOW’s targets, not our results.',
      ar: 'وفق مؤشرات فلو الأربعة بخطوط الأساس والأهداف الواردة في الوثيقة: دقة المخزون من 96.8% إلى 99.5% على الأقل، والبنود المباعة بلا مخزون من 149 شهريًا إلى أقل من 40، ومؤشر قيمة التسويات من 118 إلى أقل من 50، وزمن حل الفرق من 6.5 أيام إلى يومين أو أقل. نقيس خط أساسنا أولًا في وضع الظل، ثم المؤشرات الأربعة نفسها خلال التجربة. هذه أهداف فلو وليست نتائجنا.',
    },
    points: { en: ['Resolution time is not modelled in the simulator, so no synthetic figure is claimed for it.'], ar: ['زمن المعالجة غير مُنمذج في المحاكاة، لذا لا ندّعي له أي رقم اصطناعي.'] },
    links: [L.insights, L.lab],
    kw: 'kpi roi baseline success metrics',
  },

  /* ───────────── evidence topics ───────────── */
  {
    id: 'methodology',
    section: 'evidence',
    tags: ['simulated'],
    q: { en: 'Simulation methodology', ar: 'منهجية المحاكاة' },
    a: {
      en: 'A discrete-event warehouse with hidden true stock and six discrepancy mechanisms: miscounts, misplacement, unrecorded damage, picking errors, ERP posting lag and duplicate postings. Each seed warms up 60 days, then is cloned once per policy.',
      ar: 'مستودع بمحاكاة الأحداث المتقطعة بمخزون حقيقي مخفي وست آليات للفروقات: أخطاء العدّ، والوضع في غير الموقع، والتالف غير المسجّل، وأخطاء الالتقاط، وتأخر ترحيل ERP، والترحيل المكرر. يُحمّى كل تشغيل 60 يومًا ثم يُستنسخ لكل سياسة.',
    },
    points: {
      en: ['Equal labour: 90 counting minutes a day for 14 days plus the same 20 minutes of random audit.', 'Common random numbers keyed by event; policies see observations only, never truth.'],
      ar: ['عمالة متساوية: 90 دقيقة عدّ يوميًا لمدة 14 يومًا، مع 20 دقيقة تدقيق عشوائي نفسها للجميع.', 'أرقام عشوائية مشتركة مرتبطة بالحدث، والسياسات ترى المشاهدات فقط ولا ترى الحقيقة.'],
    },
    links: [L.lab],
    kw: 'discrete event seeds crn warm-up',
  },
  {
    id: 'ml-architecture',
    section: 'evidence',
    tags: ['implemented', 'simulated'],
    q: { en: 'ML architecture', ar: 'معمارية تعلّم الآلة' },
    a: {
      en: 'An as-of feature builder (31 features) feeds a Platt-calibrated logistic regression served by a private FastAPI service. Predictions are stored with model version, as-of time and top contributions. A feature-contract version is checked on every call.',
      ar: 'مُنشئ خصائص زمني (31 خاصية) يغذّي انحدارًا لوجستيًا معايَرًا بطريقة Platt تقدّمه خدمة FastAPI خاصة. وتُخزَّن التنبؤات مع إصدار النموذج ووقت الحساب وأهم المساهمات، ويُتحقق من إصدار عقد الخصائص في كل استدعاء.',
    },
    points: { en: ['Model talafi-predict-v1, synthetic. Mismatched feature contract returns 409.'], ar: ['النموذج talafi-predict-v1، اصطناعي، وعدم تطابق عقد الخصائص يعيد الخطأ 409.'] },
    links: [L.predict],
    kw: 'fastapi features model registry',
  },
  {
    id: 'optimisation',
    section: 'evidence',
    tags: ['implemented'],
    q: { en: 'Optimisation constraints', ar: 'قيود التحسين' },
    a: {
      en: 'OR-Tools CP-SAT maximises distinct order lines whose every required count finishes before pick time minus a 60-minute correction buffer. Constraints: labour minutes per worker, task durations, safety class, required qualification and access windows.',
      ar: 'يرفع محلل OR-Tools CP-SAT عدد بنود الطلبات المميزة التي تنتهي كل عمليات عدّها المطلوبة قبل موعد الالتقاط ناقص هامش تصحيح مدته 60 دقيقة. والقيود: دقائق العمل لكل موظف، ومدد المهام، وفئة السلامة، والتأهيل المطلوب، ونوافذ الوصول.',
    },
    points: { en: ['Ties broken by location and SKU code, so repeated resets give identical plans.'], ar: ['يُحسم التعادل حسب الموقع ورمز الصنف، فتعطي عمليات إعادة الضبط المتكررة خططًا متطابقة.'] },
    links: [L.priority],
    kw: 'cp-sat or-tools labour budget windows',
  },
  {
    id: 'baselines',
    section: 'evidence',
    tags: ['simulated'],
    q: { en: 'Baseline comparison', ar: 'المقارنة بخطوط الأساس' },
    a: {
      en: 'Short order lines per 14 days, 20 seeds: no targeted counts 4.90, random 4.65, largest record gap 4.85, ABC 4.00, order-aware rules 3.20, rules plus model 3.05.',
      ar: 'البنود الناقصة لكل 14 يومًا عبر 20 تشغيلًا: دون عدّ موجّه 4.90، والعشوائي 4.65، والفرق الأكبر في السجل 4.85، وتصنيف ABC بقيمة 4.00، والقواعد المرتبطة بالطلبات 3.20، والقواعد مع النموذج 3.05.',
    },
    points: {
      en: ['Rules vs largest gap −1.65 [−2.32, −0.98]; vs random −1.45 [−2.14, −0.76]; vs ABC −0.80 [−1.28, −0.32]; all significant.', 'ABC ends with more accurate records (90.8% against 84.9%). We report it.'],
      ar: ['القواعد مقابل الفرق الأكبر −1.65 [−2.32، −0.98]، ومقابل العشوائي −1.45 [−2.14، −0.76]، ومقابل ABC بقيمة −0.80 [−1.28، −0.32]، وكلها ذات دلالة.', 'ينتهي تصنيف ABC بسجلات أدق (90.8% مقابل 84.9%)، ونحن نُفصح عن ذلك.'],
    },
    links: [L.lab],
    kw: 'abc random largest gap policy compare',
  },
  {
    id: 'sim-results',
    section: 'evidence',
    tags: ['simulated'],
    q: { en: 'Simulation results by regime', ar: 'نتائج المحاكاة حسب الظروف' },
    a: {
      en: 'Rules plus model against rules changes short lines by 0.00 in damage, delayed-posting, misplaced and low-signal regimes and −0.30 (not significant) at peak. It finds more gaps before pick under damage (+1.4), misplacement (+1.8) and low signal (+1.1).',
      ar: 'القواعد مع النموذج مقارنة بالقواعد وحدها تغيّر البنود الناقصة بمقدار 0.00 في ظروف التلف وتأخر الترحيل والوضع في غير الموقع وضعف الإشارة، و−0.30 (بلا دلالة) في الذروة. ويكتشف فروقات أكثر قبل الالتقاط عند التلف (+1.4) والوضع في غير الموقع (+1.8) وضعف الإشارة (+1.1).',
    },
    points: { en: ['Budget sensitivity at 45, 90 and 180 minutes a day: no significant difference.'], ar: ['حساسية الميزانية عند 45 و90 و180 دقيقة يوميًا: لا فرق ذو دلالة.'] },
    links: [L.lab],
    kw: 'peak damage misplaced regimes sensitivity',
  },
  {
    id: 'daily-report',
    section: 'evidence',
    tags: ['implemented'],
    q: { en: 'Daily WMS vs ERP reconciliation report', ar: 'تقرير المطابقة اليومي بين WMS وERP' },
    a: {
      en: 'ERP and WMS snapshots at the same cutoff are joined on every SKU. Each SKU gets one classification (matched, pending posting, overdue posting, suspected duplicate, confirmed digital discrepancy, missing in ERP or WMS, non-comparable) plus a separate shelf state from counts, with the events that explain it. The report downloads as CSV.',
      ar: 'تُدمج لقطتا ERP وWMS عند وقت القطع نفسه لكل صنف، ويحصل كل صنف على تصنيف واحد (متطابق، أو ترحيل معلّق، أو ترحيل متأخر، أو اشتباه تكرار، أو فرق رقمي مؤكد، أو غير موجود في ERP أو WMS، أو غير قابل للمقارنة) إضافة إلى حالة الرف من عمليات العدّ، مع الحركات التي تفسّره. ويُنزَّل التقرير بصيغة CSV.',
    },
    points: { en: ['Non-comparable stays non-comparable. Missing is never zero.'], ar: ['غير القابل للمقارنة يبقى كذلك، والمفقود لا يُعامل صفرًا أبدًا.'] },
    links: [L.recon],
    kw: 'report csv export reconciliation daily',
  },
  {
    id: 'root-cause',
    section: 'evidence',
    tags: ['implemented'],
    q: { en: 'Exception dashboard by root cause', ar: 'لوحة الاستثناءات حسب السبب الجذري' },
    a: {
      en: 'Open cases are grouped by their most likely cause. Each cause is a deterministic check against the event history (posting delay, duplicate posting, unrecorded damage, wrong location, pick quantity error) with an evidence strength, not a probability. Unexplained stays unexplained.',
      ar: 'تُجمَّع الحالات المفتوحة حسب سببها الأرجح، وكل سبب فحص حتمي على سجل الحركات (تأخر ترحيل، ترحيل مكرر، تالف غير مسجّل، موقع خاطئ، خطأ في كمية الالتقاط) بقوة دليل لا باحتمال، وما لم يُفسَّر يبقى غير مفسَّر.',
    },
    points: { en: ['Each case lists what was checked, what matched and what information is missing.'], ar: ['تُدرج كل حالة ما فُحص وما تطابق وما ينقص من معلومات.'] },
    links: [L.cases],
    kw: 'root cause grouping exceptions hypotheses',
  },
  {
    id: 'safety',
    section: 'evidence',
    tags: ['implemented'],
    q: { en: 'Safety and human factors', ar: 'السلامة والعوامل البشرية' },
    a: {
      en: 'Blind counts (operators never see the expected quantity, in the UI or the API), safety checks before every count, safe counting windows, qualification rules, damage quarantine, one-tap deferral, and a proposer who can never approve.',
      ar: 'عدّ أعمى (لا يرى المشغّل الكمية المتوقعة في الواجهة ولا في الواجهة البرمجية)، وفحوص سلامة قبل كل عدّ، ونوافذ عدّ آمنة، وقواعد تأهيل، وعزل التالف، وتأجيل بنقرة واحدة، ومن يقترح لا يعتمد أبدًا.',
    },
    points: { en: ['A database check constraint rejects approvedBy = proposedBy; E2E tests scan the operator’s API JSON and HTML for the expected quantity.'], ar: ['قيد في قاعدة البيانات يرفض أن يكون المعتمد هو المقترح، واختبارات شاملة تفحص استجابة API وصفحات المشغّل بحثًا عن الكمية المتوقعة.'] },
    links: [L.field, L.priority],
    kw: 'blind count segregation quarantine',
  },
  {
    id: 'roadmap',
    section: 'evidence',
    tags: ['awaiting'],
    q: { en: 'Roadmap', ar: 'خارطة الطريق' },
    a: {
      en: 'Five stages: authorised exports, shadow reconciliation, one-zone pilot, evaluate and calibrate against the baseline, then read-only API integration only if the pilot earns it.',
      ar: 'خمس مراحل: ملفات مصدّرة معتمدة، ثم مطابقة في وضع المراقبة، ثم تجربة في منطقة واحدة، ثم التقييم والمعايرة مقارنة بخط الأساس، ثم الربط عبر واجهات برمجية للقراءة فقط إذا أثبتت التجربة جدواها.',
    },
    points: { en: ['Not built yet: camera scanning, offline queue, damage photos, production deployment.'], ar: ['لم يُبنَ بعد: المسح بالكاميرا، وطابور العمل دون اتصال، وصور التالف، والنشر الإنتاجي.'] },
    links: [L.pres],
    kw: 'pilot plan stages next steps',
  },
  {
    id: 'architecture',
    section: 'evidence',
    tags: ['implemented'],
    q: { en: 'Architecture', ar: 'المعمارية' },
    a: {
      en: 'One Next.js app, one private Python service, one PostgreSQL database. The browser never calls Python. Every write runs in a transaction with an audit event; database constraints back the rules that matter most.',
      ar: 'تطبيق Next.js واحد، وخدمة Python خاصة واحدة، وقاعدة بيانات PostgreSQL واحدة. لا يستدعي المتصفح خدمة Python أبدًا، وكل كتابة تجري في معاملة مع حدث تدقيق، وقيود قاعدة البيانات تسند أهم القواعد.',
    },
    points: { en: ['Service token, 8-second timeout, zod-validated responses between web and intelligence.'], ar: ['رمز خدمة، ومهلة 8 ثوانٍ، واستجابات مُتحقق منها بمكتبة zod بين التطبيق وخدمة الذكاء.'] },
    links: [L.admin],
    kw: 'nextjs postgres fastapi stack',
  },
  {
    id: 'security',
    section: 'evidence',
    tags: ['implemented', 'awaiting'],
    q: { en: 'Security', ar: 'الأمن' },
    a: {
      en: 'HttpOnly session, role checks on every route, same-origin check on every write, size-capped validated bodies, tenant scope from the session only, append-only audit, rate limits. 41 live security probes passed. No penetration test has been done.',
      ar: 'جلسة HttpOnly، وتحقق من الدور في كل مسار، وفحص المصدر نفسه في كل كتابة، وطلبات مُتحقق منها بحجم محدود، ونطاق المنشأة من الجلسة فقط، وسجل تدقيق للإضافة فقط، وحدود للمعدّل. نجحت 41 تجربة أمنية حية، ولم يُجرَ اختبار اختراق بعد.',
    },
    points: { en: ['Saudi PDPL review is required before any real staff data. Nothing claims compliance.'], ar: ['تلزم مراجعة نظام حماية البيانات الشخصية قبل أي بيانات موظفين حقيقية، ولا ندّعي الامتثال.'] },
    links: [L.admin],
    kw: 'csrf rbac pdpl audit tenant',
  },
  {
    id: 'competitors',
    section: 'evidence',
    tags: ['external'],
    q: { en: 'Competitive landscape', ar: 'المشهد التنافسي' },
    a: {
      en: 'WMS cycle-count modules schedule counts by location class or movement; ERP reports compare book figures. Neither plans counts against today’s order lines inside safety and labour limits. TALAFI sits beside them as an assurance layer, not a replacement.',
      ar: 'وحدات العدّ الدوري في أنظمة المستودعات تجدول العدّ حسب فئة الموقع أو الحركة، وتقارير ERP تقارن الأرقام الدفترية، ولا يخطط أيٌّ منهما العدّ وفق بنود طلبات اليوم ضمن حدود السلامة والعمالة. تلافي يعمل بجانبها طبقةً للضمان لا بديلًا عنها.',
    },
    points: { en: ['No vendor-specific claims are made here; this is a category comparison.'], ar: ['لا ندّعي أي شيء عن مورّد بعينه، فهذه مقارنة بين فئات حلول.'] },
    links: [],
    kw: 'competitor vendor market alternative',
  },
  {
    id: 'data-limits',
    section: 'evidence',
    tags: ['simulated', 'awaiting'],
    q: { en: 'Data limitations', ar: 'حدود البيانات' },
    a: {
      en: 'Every number is synthetic. Real posting habits and the cause mix could change how policies rank. Demo count history lacks book quantities, so live demo scores are partly out of distribution, and the UI flags it.',
      ar: 'كل الأرقام اصطناعية، وقد تغيّر عادات الترحيل الفعلية ومزيج الأسباب ترتيب السياسات. ويفتقر سجل العدّ في العرض إلى الكميات الدفترية، فتكون درجات العرض الحي جزئيًا خارج توزيع التدريب، وتنبّه الواجهة إلى ذلك.',
    },
    points: { en: ['Flag shown in the product: COUNT_HISTORY_WITHOUT_BOOK_QTY.'], ar: ['التنبيه الظاهر في المنتج: COUNT_HISTORY_WITHOUT_BOOK_QTY.'] },
    links: [L.predict],
    kw: 'synthetic limitation out of distribution',
  },
  {
    id: 'model-eval',
    section: 'evidence',
    tags: ['simulated'],
    q: { en: 'Model evaluation', ar: 'تقييم النموذج' },
    a: {
      en: 'Test PR-AUC 0.442 against prevalence 0.179, rules index 0.292, movement volume 0.327, days since count 0.295 and ERP–WMS gap 0.214. Counting the top 10% finds 56.2% discrepancies, against 35.2% for the rules index.',
      ar: 'PR-AUC في الاختبار 0.442 مقابل نسبة انتشار 0.179، ومؤشر القواعد 0.292، وحجم الحركة 0.327، والأيام منذ آخر عدّ 0.295، والفرق بين ERP وWMS بقيمة 0.214. وعدّ أعلى 10% يكشف فروقات بنسبة 56.2% مقابل 35.2% لمؤشر القواعد.',
    },
    points: { en: ['CatBoost scored 0.449 on test but was not chosen: selection happened on validation, before test.'], ar: ['سجّل CatBoost قيمة 0.449 في الاختبار لكنه لم يُختر، لأن الاختيار تم على بيانات التحقق قبل الاختبار.'] },
    links: [L.predict],
    kw: 'pr-auc roc brier hit rate',
  },
  {
    id: 'cost',
    section: 'evidence',
    tags: ['implemented', 'awaiting'],
    q: { en: 'Cost and scalability', ar: 'التكلفة وقابلية التوسع' },
    a: {
      en: 'The core runs on open-source components (PostgreSQL, OR-Tools, scikit-learn) on a laptop and makes no paid API calls by default. The optional Copilot uses a paid language model only if a key and budget are approved. Real hosting cost at FLOW scale has not been estimated.',
      ar: 'تعمل الوظائف الأساسية بمكونات مفتوحة المصدر (PostgreSQL وOR-Tools وscikit-learn) على جهاز محمول، ولا تستدعي أي واجهة برمجية مدفوعة افتراضيًا. ويستخدم المساعد الاختياري نموذجًا لغويًا مدفوعًا فقط عند اعتماد مفتاح وميزانية. أما تكلفة الاستضافة الفعلية بحجم فلو فلم تُقدَّر بعد.',
    },
    points: { en: ['Hosting estimate is a pilot deliverable.'], ar: ['تقدير الاستضافة من مخرجات التجربة.'] },
    links: [L.copilot],
    kw: 'price hosting license open source',
  },
];
