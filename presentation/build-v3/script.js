// Presenter script for the v3 pitch: one entry per primary slide, English and Arabic.
// Each beat is what is said after the cue in brackets. Timings add up to 290 s (4:50).
// Every figure here is in PRESENTATION_FACTS.md, docs/evaluation.md or the demo database.

const SCRIPT = [
  {
    key: 's1', secs: 20,
    title: { en: 'The system says yes. The shelf says no.', ar: 'النظام يقول نعم، والرف يقول لا' },
    beats: [
      { cue: { en: 'Slide opens on the empty rails', ar: 'تظهر الشريحة والمسارات فارغة' }, en: 'Monday, 07:40, at DC 407. One grey storage box, article A-1187. Three records.', ar: 'الإثنين، الساعة 07:40، في مركز التوزيع 407. صندوق تخزين رمادي، الصنف A-1187، وثلاثة سجلات.' },
      { cue: { en: 'Click 1: ERP and WMS', ar: 'نقرة 1: ERP وWMS' }, en: "The client's ERP says 120. FLOW's warehouse system says 64.", ar: 'نظام ERP لدى العميل يقول 120، ونظام إدارة المستودع لدى فلو يقول 64.' },
      { cue: { en: 'Click 2: the shelf', ar: 'نقرة 2: الرف' }, en: 'The shelf has 18.', ar: 'أما الرف ففيه 18 فقط.' },
      { cue: { en: 'Click 3: the consequence', ar: 'نقرة 3: الأثر' }, en: "The ERP accepted an order for 40, so it ships 22 short. The system says yes; the shelf says no. This is FLOW's own case.", ar: 'قبل ERP طلبًا بأربعين وحدة، فشُحن ناقصًا 22 وحدة. النظام يقول نعم، والرف يقول لا. وهذه حالة فلو نفسها.' },
    ],
  },
  {
    key: 's2', secs: 40,
    title: { en: 'The problem is discovered too late', ar: 'المشكلة تُكتشف بعد فوات الأوان' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: 'We rebuilt the history of that box, line by line. In two weeks, five of the six root causes in the brief hit it.', ar: 'أعدنا بناء سجل هذا الصندوق سطرًا بسطر. خلال أسبوعين أصابته خمسة من أسباب فلو الستة.' },
      { cue: { en: 'Click 1: the five slips', ar: 'نقرة 1: الأخطاء الخمسة' }, en: 'A receipt was posted twice: 48 phantom units in the ERP. 30 damaged units were never booked out. 16 were picked from the wrong location. 12 returns sat unbooked. And a failed nightly batch kept 8 picks out of the ERP.', ar: 'استلام انتهت مهلته فرُحّل مرتين: 48 وحدة وهمية في ERP. ورافعة أتلفت 30 وحدة لم تُسجَّل. وعامل التقط 16 من موقع خاطئ. و12 مرتجعًا لم تُسجَّل. ودفعة ليلية فشلت فبقيت 8 وحدات مسحوبة خارج ERP.' },
      { cue: { en: 'Click 2: where it is found', ar: 'نقرة 2: أين يُكتشف' }, en: 'That explains every unit: 46 between shelf and WMS, 56 between WMS and ERP. Yet it was found at the pick face, twelve days after the first split, inside a 48-hour dispatch promise.', ar: 'وهذا يفسّر كل وحدة: 46 بين الرف وWMS، و56 بين WMS وERP. ومع ذلك اكتُشف عند الالتقاط، بعد 12 يومًا من أول انحراف، ضمن وعد بالشحن خلال 48 ساعة.' },
    ],
  },
  {
    key: 's3', secs: 35,
    title: { en: 'Predict. Prioritize. Prevent.', ar: 'نتنبأ، نرتّب الأولويات، نستبق' },
    beats: [
      { cue: { en: 'Wordmark appears by itself', ar: 'يظهر الشعار تلقائيًا' }, en: "This is TALAFI: in Arabic, heading off a problem before it lands. It sits beside the ERP and the WMS and reads their exports.", ar: 'هذا تلافي، ومعناه تدارك الخلل قبل أن يقع. يعمل بجانب ERP وWMS ويقرأ ملفاتهما.' },
      { cue: { en: 'Click 1: Predict', ar: 'نقرة 1: نتنبأ' }, en: 'Predict: a model ranks the shelf positions most likely to be wrong, even where both systems agree.', ar: 'نتنبأ: نموذج يرتّب مواقع الرفوف الأرجح أن يكون سجلها خاطئًا، حتى حين يتطابق النظامان.' },
      { cue: { en: 'Click 2: Prioritize', ar: 'نقرة 2: نرتّب الأولويات' }, en: 'Prioritize: an optimiser picks the few blind counts that protect the most order lines with the labour actually on shift.', ar: 'نرتّب الأولويات: محسِّن يختار عددًا محدودًا من عمليات العدّ الأعمى تحمي أكبر عدد من بنود الطلبات بالعمالة المتاحة فعلًا في الوردية.' },
      { cue: { en: 'Click 3: Prevent and the guardrail', ar: 'نقرة 3: نستبق والضمانة' }, en: 'Prevent: one person reviews the evidence, a different person approves it, and the correction goes to the system owner as an instruction. TALAFI is not a WMS and not a fourth stock record. It never writes to your systems.', ar: 'نستبق: شخص يراجع الدليل، وشخص آخر يعتمده، ثم يُرسل التصحيح إلى مالك النظام في صورة تعليمات. تلافي ليس نظام إدارة مستودع ولا سجلًا رابعًا للمخزون، ولا يكتب في أنظمتكم أبدًا.' },
    ],
  },
  {
    key: 's4', secs: 75,
    title: { en: 'From hidden risk to an approved fix', ar: 'من خطر خفي إلى تصحيح معتمد' },
    beats: [
      { cue: { en: 'Step 1 appears by itself', ar: 'تظهر الخطوة 1 تلقائيًا' }, en: 'One real path through the product, on our synthetic demo tenant. Armchair SKU-70022 at M-06-01. ERP says 20, WMS says 20, so a record check sees nothing. The model still ranks it 12th of 86: the shelf has not been counted for 42 days.', ar: 'هذا مسار حقيقي داخل المنتج على بيانات العرض التجريبية. كرسي بذراعين SKU-70022 في الموقع M-06-01. نظام ERP يقول 20 ونظام WMS يقول 20، فلا ترى المطابقة أي مشكلة. ومع ذلك يضعه النموذج في المرتبة 12 من 86، لأن الرف لم يُعدّ منذ 42 يومًا.' },
      { cue: { en: 'Click 1: the orders', ar: 'نقرة 1: الطلبات' }, en: 'Three order lines due for picking need 18 of those 20 units. Three missing units and a customer is short.', ar: 'ثلاثة بنود طلبات مستحقة للالتقاط تحتاج 18 من هذه الوحدات العشرين. يكفي نقص ثلاث وحدات ليتضرر عميل.' },
      { cue: { en: 'Click 2: the plan', ar: 'نقرة 2: الخطة' }, en: 'The planner has 180 counting minutes. It picks 25 blind counts that cover 42 of 50 open lines. Counting the biggest record gaps first covers 19. A supervisor approves before anyone is sent.', ar: 'لدى المخطِّط 180 دقيقة للعدّ، فيختار 25 عملية عدّ أعمى تغطي 42 من 50 بندًا مفتوحًا، بينما يغطي عدّ أكبر الفجوات أولًا 19 بندًا فقط. ولا يُرسَل أحد قبل اعتماد المشرف.' },
      { cue: { en: 'Click 3: the blind count', ar: 'نقرة 3: العدّ الأعمى' }, en: 'Omar counts 17. His screen never showed the expected number. TALAFI checks seven possible causes, none explains the gap, so it says unexplained instead of guessing.', ar: 'يعدّ عمر 17 وحدة، ولم تُعرض عليه الكمية المتوقعة إطلاقًا. يفحص تلافي سبعة أسباب محتملة ولا يفسّر أيٌّ منها الفرق، فيصنّفه غير مفسَّر بدل أن يخمّن.' },
      { cue: { en: 'Click 4: the approval', ar: 'نقرة 4: الاعتماد' }, en: 'Noura proposes minus three in the WMS. Khalid approves it; Noura cannot approve her own proposal. TALAFI sends the instruction and writes nothing itself.', ar: 'تقترح نورة تصحيحًا بمقدار سالب ثلاثة في WMS، ويعتمده خالد، إذ لا يحق لنورة اعتماد اقتراحها. يرسل تلافي التعليمات ولا يكتب شيئًا بنفسه.' },
      { cue: { en: 'Click 5: the outcome', ar: 'نقرة 5: النتيجة' }, en: 'Two orders are protected. SO-10022 is still one unit short, and the client hears about it now, from the planning desk, not at the dock.', ar: 'حُمي طلبان. وما زال الطلب SO-10022 ينقصه وحدة واحدة، لكن العميل يعرف ذلك الآن من مكتب التخطيط، لا عند رصيف الشحن.' },
    ],
  },
  {
    key: 's5', secs: 45,
    title: { en: 'Same labour, fewer short orders', ar: 'العمالة نفسها، ونقص أقل في الطلبات' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: 'Does it hold beyond one example? We built a warehouse simulator and gave every policy the same 90 counting minutes a day, over 20 runs of 14 days.', ar: 'هل تصمد النتيجة خارج مثال واحد؟ بنينا محاكيًا للمستودع ومنحنا كل سياسة 90 دقيقة عدّ يوميًا، على 20 تشغيلًا مدة كل منها 14 يومًا.' },
      { cue: { en: 'Click 1: the baselines', ar: 'نقرة 1: السياسات المرجعية' }, en: 'Without counting: 4.9 short order lines per fortnight. Random counts, ABC cycle counting and largest gap first land between 4 and 4.9.', ar: 'دون عدّ: 4.9 بند ناقص كل أسبوعين. والعدّ العشوائي وعدّ ABC الدوري وأكبر فجوة أولًا تتراوح بين 4 و4.9.' },
      { cue: { en: 'Click 2: TALAFI', ar: 'نقرة 2: تلافي' }, en: "TALAFI's order-aware rules: 3.2. That is 1.65 fewer than largest gap first, and the whole confidence interval is below zero. The model on top helps a little but not significantly, so the rules stay the default.", ar: 'قواعد تلافي المرتبطة بالطلبات: 3.2، أي أقل بـ 1.65 من أكبر فجوة أولًا، وفترة الثقة كلها دون الصفر. والنموذج فوقها يحسّن قليلًا دون دلالة إحصائية، لذا تبقى القواعد هي الإعداد الافتراضي.' },
      { cue: { en: 'Click 3: the four FLOW KPIs', ar: 'نقرة 3: مؤشرات فلو الأربعة' }, en: "FLOW's targets: accuracy from 96.8 to 99.5 percent, oversold lines from 149 a month to under 40. Our evidence is synthetic: 35 percent fewer short lines, while ABC still keeps records more accurate, so we run beside it. The other two we have not simulated. No FLOW outcomes yet.", ar: 'هذه أهداف فلو نفسها: دقة المخزون من 96.8 إلى 99.5 بالمئة، والبنود المبيعة بلا مخزون من 149 شهريًا إلى أقل من 40. أرقامنا اصطناعية: انخفاض بنسبة 35 بالمئة في البنود الناقصة، ويبقى عدّ ABC أدق للسجلات، لذا نعمل إلى جانبه. أما قيمة التسويات وزمن الحل فلم نحاكهما، ولا نتائج من فلو بعد.' },
    ],
  },
  {
    key: 's6', secs: 45,
    title: { en: 'Start without replacing existing systems', ar: 'نبدأ دون استبدال الأنظمة القائمة' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: 'Adoption starts without touching your systems.', ar: 'يبدأ التطبيق دون المساس بأنظمتكم.' },
      { cue: { en: 'Click 1: the five stages', ar: 'نقرة 1: المراحل الخمس' }, en: 'First, authorised read-only exports for one zone. Then four to six weeks in shadow mode, recording every count against the book quantity. Then a controlled pilot with a fixed random-audit share, recalibration on your own history against your four KPI targets, and only after sign-off, an authorised integration.', ar: 'أولًا ملفات تصدير معتمدة للقراءة فقط لمنطقة واحدة، ثم أربعة إلى ستة أسابيع في وضع الظل نسجّل فيها كل عدّ مقابل الكمية الدفترية، ثم تجربة مضبوطة بنسبة تدقيق عشوائي ثابتة، وإعادة معايرة على بياناتكم وقياس على أهداف مؤشراتكم الأربعة، وبعد الموافقة فقط تكامل معتمد.' },
      { cue: { en: 'Click 2: product evidence and guardrails', ar: 'نقرة 2: أدلة المنتج والضمانات' }, en: 'What you get on day one is already built: the daily reconciliation and the exception queue grouped by likely cause. The guardrails hold throughout: read-only, blind counts, four-eyes approval, a full audit trail, and a core that keeps working with the AI offline.', ar: 'وما تحصلون عليه من اليوم الأول مبنيّ بالفعل: المطابقة اليومية وقائمة الاستثناءات مصنّفة حسب السبب المرجّح. والضمانات قائمة طوال الوقت: قراءة فقط، وعدّ أعمى، واعتماد بأربع أعين، وسجل تدقيق كامل، ونواة تعمل حتى مع توقف الذكاء الاصطناعي.' },
    ],
  },
  {
    key: 's7', secs: 30,
    title: { en: 'Protect the next shipment', ar: 'نحمي الشحنة القادمة' },
    beats: [
      { cue: { en: 'Rails join by themselves', ar: 'تلتقي المسارات تلقائيًا' }, en: 'TALAFI does not replace the ERP, the WMS or the people on the floor. It joins three records into one verified decision, made by a person, before the order is picked.', ar: 'تلافي لا يستبدل ERP ولا WMS ولا فريق المستودع. إنه يجمع السجلات الثلاثة في قرار واحد متحقَّق منه، يتخذه إنسان، قبل التقاط الطلب.' },
      { cue: { en: 'Click 1: the close', ar: 'نقرة 1: الختام' }, en: 'Protect the next shipment, not just the inventory record. TALAFI. Predict. Prioritize. Prevent. Thank you.', ar: 'نحمي الشحنة القادمة، لا مجرد أرقام المخزون. تلافي: نتنبأ بالخلل، ونستبق أثره. شكرًا لكم.' },
    ],
  },
];

const TOTAL = SCRIPT.reduce((a, s) => a + s.secs, 0);
if (TOTAL !== 290) throw new Error(`script runs ${TOTAL} s, expected 290`);

module.exports = { SCRIPT, TOTAL };
