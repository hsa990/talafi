// Presenter script for the pitch: one entry per content slide, English and Arabic.
// Each beat is what is said after the cue in brackets. Timings add up to 290 s (4:50).
// Every figure here is in FLOW's Challenge 3 brief, PRESENTATION_FACTS.md, docs/evaluation.md or the demo database.

const SCRIPT = [
  {
    key: 's1', secs: 25,
    title: { en: 'The system says yes. The shelf says no.', ar: 'النظام يقول نعم، والرف يقول لا' },
    beats: [
      { cue: { en: 'Slide opens on the empty rails', ar: 'تظهر الشريحة والمسارات فارغة' }, en: 'Monday, 07:40, at DC 407. One grey storage box, article A-1187. Three records.', ar: 'الإثنين، الساعة 07:40، في مركز التوزيع 407. صندوق تخزين رمادي، الصنف A-1187، وثلاثة سجلات.' },
      { cue: { en: 'Click 1: ERP and WMS', ar: 'نقرة 1: ERP وWMS' }, en: "The client's ERP says 120. FLOW's warehouse system says 64.", ar: 'نظام ERP لدى العميل يقول 120، ونظام إدارة المستودع لدى فلو يقول 64.' },
      { cue: { en: 'Click 2: the shelf', ar: 'نقرة 2: الرف' }, en: 'The shelf has 18.', ar: 'أما الرف ففيه 18 فقط.' },
      { cue: { en: 'Click 3: the consequence', ar: 'نقرة 3: الأثر' }, en: "The ERP accepted an order for 40, so it ships 22 short. The system says yes; the shelf says no. This is FLOW's own case, and we traced it line by line.", ar: 'قبل ERP طلبًا بأربعين وحدة، فشُحن ناقصًا 22 وحدة. النظام يقول نعم، والرف يقول لا. هذه حالة فلو نفسها، وتتبّعناها سطرًا بسطر.' },
    ],
  },
  {
    key: 's2', secs: 40,
    title: { en: 'The true stock was 30, not 120', ar: 'المخزون الحقيقي كان 30 لا 120' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: "We rebuilt FLOW's eighteen-event log for this box.", ar: 'أعدنا بناء سجل فلو لهذا الصنف، بأحداثه الثمانية عشر.' },
      { cue: { en: 'Click 1: the five splits', ar: 'نقرة 1: الانحرافات الخمسة' }, en: 'Five splits. A receipt posted twice: 48 phantom units. A failed nightly batch: 8 more. Thirty damaged units never booked, sixteen shipped as the white lookalike, twelve returns left unbooked. That is the whole 46 and the whole 56.', ar: 'خمسة انحرافات: استلام رُحّل مرتين فأضاف 48 وحدة وهمية، ودفعة ليلية فشلت فبقيت 8 وحدات. وثلاثون وحدة تالفة لم تُسجَّل، وست عشرة شُحنت على أنها الصنف الأبيض المشابه، واثنا عشر مرتجعًا لم تُسجَّل. وهذا يفسّر الفرقين كاملين: 46 و56.' },
      { cue: { en: 'Click 2: the answer', ar: 'نقرة 2: الجواب' }, en: 'Undo them and both systems say 30: the 18 on the shelf plus the 12 returns, if they pass inspection. The order still ships 10 short, but the store hears it before the dock. And every split had an earlier catch point, hours or days before the pick.', ar: 'صحّحها كلها فيتفق النظامان على 30: الثمانية عشر على الرف والمرتجعات الاثنا عشر إن اجتازت الفحص. سيبقى الطلب ناقصًا 10، لكن المتجر يعرف ذلك قبل الرصيف. ولكل انحراف نقطة اكتشاف أبكر، قبل الالتقاط بساعات أو أيام.' },
    ],
  },
  {
    key: 's3', secs: 35,
    title: { en: "FLOW's data: fix damage and picking errors first", ar: 'بيانات فلو: نبدأ بالتالف وأخطاء الالتقاط' },
    beats: [
      { cue: { en: 'Click 1: the six causes', ar: 'نقرة 1: الأسباب الستة' }, en: "Six months of FLOW's data: 1,015 discrepancies and 632 adjustments. The brief asks which two causes to fix first.", ar: 'ستة أشهر من بيانات فلو: 1,015 فرقًا و632 تسوية. والوثيقة تسأل: أي سببين نعالج أولًا؟' },
      { cue: { en: 'Click 2: the two', ar: 'نقرة 2: السببان' }, en: 'Ours: unrecorded damage and picking errors. 91 and 68 percent of them end in a stock correction. Together they are more than half of all adjustments, and both need a change on the floor.', ar: 'جوابنا: التالف غير المسجَّل وأخطاء الالتقاط. 91 و68 بالمئة منهما ينتهيان بتسوية، ومعًا يمثلان أكثر من نصف التسويات، وكلاهما يحتاج تغييرًا على الأرضية.' },
      { cue: { en: 'Click 3: in parallel', ar: 'نقرة 3: بالتوازي' }, en: 'Posting delay and double posting are 35 percent of discrepancies and why the ERP runs ahead. They need no floor labour, so IT fixes them in parallel. And watch returns: the fastest-growing cause, up 47 percent.', ar: 'أما تأخر الترحيل والترحيل المزدوج فهما 35 بالمئة من الفروق، وسبب تقدّم ERP على الواقع. ولا يحتاجان عمالة أرضية، فتعالجهما تقنية المعلومات بالتوازي. وانتبهوا للمرتجعات: السبب الأسرع نموًا، بزيادة 47 بالمئة.' },
    ],
  },
  {
    key: 's4', secs: 40,
    title: { en: 'What changes on the floor on Monday', ar: 'ما الذي يتغيّر على الأرضية يوم الإثنين' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: 'So what changes on Monday morning? Five rules, each a scan step, not paperwork.', ar: 'فما الذي يتغيّر صباح الإثنين؟ خمس قواعد، كل واحدة خطوة مسح ضوئي لا أوراق.' },
      { cue: { en: 'Click 1: the five rules', ar: 'نقرة 1: القواعد الخمس' }, en: 'Receiving counts blind against the ASN. Nothing enters Recovery without a scan and a blocked location, so those 30 units are booked on the 9th, not found on the 16th. Returns go into a hold the same day. The ERP rejects a repeated reference, and a batch not confirmed by 00:30 raises an alert. Pickers scan the carton, not the shelf label, and lookalikes never sit side by side.', ar: 'الاستلام يُعدّ عدًّا أعمى مقابل إشعار الشحن. ولا يدخل شيء منطقة الاسترداد دون مسح وموقع محجوز، فتُسجَّل الوحدات الثلاثون يوم 9 بدل أن تُكتشف يوم 16. والمرتجعات تدخل موقع حجز في اليوم نفسه. ويرفض ERP المرجع المكرر، والدفعة التي لا تُؤكَّد بحلول 00:30 تطلق تنبيهًا. ويمسح المُلتقِط الكرتونة لا ملصق الرف، ولا تتجاور الأصناف المتشابهة.' },
      { cue: { en: 'Click 2: safety', ar: 'نقرة 2: السلامة' }, en: 'And safety comes first: no climbing, and no counting in live aisles during release waves.', ar: 'والسلامة أولًا: لا تسلّق، ولا عدّ في الممرات النشطة أثناء موجات الإطلاق.' },
    ],
  },
  {
    key: 's5', secs: 55,
    title: { en: 'At 06:00, A-1187 is flagged 11 days early', ar: 'تقرير 06:00 يرصد A-1187 قبل 11 يومًا' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: "This is TALAFI, our working product. It checks the ERP against the WMS every morning at six. Here it is replayed on FLOW's own log.", ar: 'هذا تلافي، منتجنا العامل. يطابق ERP مع WMS كل صباح الساعة السادسة، وهنا نعيد تشغيله على سجل فلو نفسه.' },
      { cue: { en: 'Click 1: three mornings', ar: 'نقرة 1: ثلاثة أيام' }, en: 'Thursday the 5th: the ERP is 48 ahead, flagged as a suspected duplicate, eleven days before the short pick. Still open on the 10th, so it goes to the supervisor. On the 16th the gap is 56, and the article is on hold before the 07:40 order. It cannot see the shelf; the floor rules and blind counts cover that.', ar: 'الخميس 5 نوفمبر: ERP متقدم بـ 48 وحدة، فيُرصد كازدواج مشتبه، قبل النقص بأحد عشر يومًا. وما زال مفتوحًا يوم 10، فيُرفع إلى المشرف. ويوم 16 يصل الفرق إلى 56، ويُحجز الصنف قبل طلب الساعة 07:40. ولا يرى التقرير الرف؛ لذلك وُضعت قواعد الأرضية والعدّ الأعمى.' },
      { cue: { en: 'Click 2: the first hour', ar: 'نقرة 2: الساعة الأولى' }, en: "Every alert has an owner for its first hour. The inventory controller acknowledges within 15 minutes. The client's key user holds the article's available-to-promise. A floor operator counts blind, never seeing the expected number. A supervisor tags the cause and approves; whoever proposed the fix cannot approve it. These are TALAFI's own screens, on synthetic data.", ar: 'ولكل تنبيه مسؤول في ساعته الأولى: مراقب المخزون يستلمه خلال 15 دقيقة، والمستخدم الرئيسي لدى العميل يوقف الكمية المتاحة للوعد، وعامل الأرضية يعدّ عدًّا أعمى دون أن يرى الرقم المتوقع، والمشرف يحدد السبب ويعتمد التصحيح، ولا يعتمد المقترِح اقتراحه. وهذه شاشات تلافي نفسه، على بيانات اصطناعية.' },
    ],
  },
  {
    key: 's6', secs: 35,
    title: { en: 'Same labour, fewer short orders', ar: 'العمالة نفسها، ونقص أقل في الطلبات' },
    beats: [
      { cue: { en: 'Click 1: the count list', ar: 'نقرة 1: قائمة العدّ' }, en: 'Which items do we count? A list rebuilt every Monday: fast movers weekly, any open exception or claim within 24 hours, lookalike pairs together, and every location touched by damage or returns.', ar: 'أي الأصناف نعدّ؟ قائمة تُبنى كل إثنين: الأصناف السريعة أسبوعيًا، وأي استثناء أو مطالبة مفتوحة خلال 24 ساعة، والأصناف المتشابهة معًا، وكل موقع مسّه تالف أو مرتجع.' },
      { cue: { en: 'Click 2: the baselines', ar: 'نقرة 2: السياسات المرجعية' }, en: 'Then the counts go where the open orders are. We tested that in a simulator, every policy with the same 90 counting minutes a day.', ar: 'ثم يتجه العدّ إلى حيث الطلبات المفتوحة. اختبرنا ذلك في محاكٍ، ومنحنا كل سياسة 90 دقيقة عدّ يوميًا.' },
      { cue: { en: 'Click 3: TALAFI', ar: 'نقرة 3: تلافي' }, en: 'Against ABC cycle counting, 20 percent fewer short order lines, with the whole confidence interval below zero. Synthetic evidence, not FLOW results.', ar: 'مقارنة بعدّ ABC الدوري: بنود ناقصة أقل بنسبة 20 بالمئة، وفترة الثقة كلها دون الصفر. أدلة اصطناعية، لا نتائج من فلو.' },
    ],
  },
  {
    key: 's7', secs: 45,
    title: { en: 'Easy to prove, and safe to start', ar: 'سهل الإثبات، وآمن البدء' },
    beats: [
      { cue: { en: 'Click 1: the proof', ar: 'نقرة 1: الإثبات' }, en: "How does the client know it worked? We measure accuracy FLOW's way, on a random blind sample, in a pilot zone against a control zone, and the client sees every approved correction.", ar: 'كيف يعرف العميل أن الحل نجح؟ نقيس الدقة بطريقة فلو، على عيّنة عشوائية عمياء، في منطقة تجربة مقابل منطقة مقارنة، ويرى العميل كل تصحيح معتمد.' },
      { cue: { en: 'Click 2: the targets', ar: 'نقرة 2: الأهداف' }, en: "Each of FLOW's four targets has a lever: the report and the interface fix for oversold lines, same-day damage booking for adjustment value, a named first-hour owner for time to resolve.", ar: 'ولكل هدف من أهداف فلو الأربعة أداة: التقرير وإصلاح الواجهة للبنود المبيعة بلا مخزون، وتسجيل التالف في اليوم نفسه لقيمة التسويات، ومسؤول محدد للساعة الأولى لزمن الحل.' },
      { cue: { en: 'Click 3: the ask', ar: 'نقرة 3: الطلب' }, en: "Our ask: four to six weeks in one zone, in shadow mode, read-only. New joiners get a one-page card at each station, and at peak the 06:00 report never stops. TALAFI never writes to your systems, and nothing changes stock without a second person's approval.", ar: 'وطلبنا: من أربعة إلى ستة أسابيع في منطقة واحدة، في وضع الظل، للقراءة فقط. يحصل الموظف الجديد على بطاقة من صفحة واحدة عند كل محطة، وفي الذروة لا يتوقف تقرير 06:00. تلافي لا يكتب في أنظمتكم، ولا يتغيّر المخزون دون اعتماد شخص ثانٍ.' },
    ],
  },
  {
    key: 's8', secs: 15,
    title: { en: 'Thank you', ar: 'شكرًا لكم' },
    beats: [
      { cue: { en: 'Slide opens', ar: 'تظهر الشريحة' }, en: 'Protect the next shipment, not just the inventory record. TALAFI: predict, prioritize, prevent. The live demo is behind this code. Thank you. Then move to the next slide, Q&A / Judging.', ar: 'نحمي الشحنة القادمة، لا مجرد أرقام المخزون. تلافي: نتنبأ، ونرتّب الأولويات، ونستبق. والعرض الحي خلف هذا الرمز. شكرًا لكم. ثم انتقل إلى الشريحة التالية: الأسئلة والتحكيم.' },
    ],
  },
];

const TOTAL = SCRIPT.reduce((a, s) => a + s.secs, 0);
if (TOTAL !== 290) throw new Error(`script runs ${TOTAL} s, expected 290`);

module.exports = { SCRIPT, TOTAL };
