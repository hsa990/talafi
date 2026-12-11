// All slide copy, English and Arabic, with presenter notes and timings.
// Pitch = the 7 scenes of Presentation Mode (hook, drift, layer, demo, evidence, rollout, close), 290 seconds.
// Every figure comes from PRESENTATION_FACTS.md, docs/evaluation.md, the captured walkthrough replay or the cited sources.
// Synthetic results are labelled on the slide that uses them. Pilot targets are hypotheses.

module.exports = {
  en: {
    meta: {
      title: 'TALAFI pitch, FLOW Hackathon 2026',
      footer: 'TALAFI',
      backup: 'Backup',
      synthetic: 'Synthetic demo data',
    },
    hook: {
      headline: 'An order for 15 is confirmed. Which number do you trust?',
      rows: ['ERP', 'WMS', 'Shelf'],
      bracket: '5 units promised that are not on the shelf',
      illustrative: 'Illustrative figures from the FLOW case, not measured data',
      slogan: 'Predict. Prioritize. Prevent.',
      event: 'FLOW Hackathon 2026, Challenge 3',
      notes: `[0:00 to 0:20]
This morning an order for fifteen units is confirmed. The ERP says fifteen. The WMS says twelve. The shelf holds ten.
If all fifteen are promised and there is no other stock, five units fail at the pick face, in front of the customer.
These are the illustrative figures from FLOW's case.`,
    },
    drift: {
      title: 'Small slips at every handover pull the three truths apart',
      flow: ['Receiving', 'Put-away', 'Storage', 'Damage and recovery', 'Picking', 'Dispatch'],
      causes: [
        ['Posting arrives late', 1],
        ['Posted twice', 2],
        ['Damage set aside, never recorded', 3],
        ['Picker takes 6 instead of 5', 4],
      ],
      timingTitle: 'The real problem is timing',
      timing: 'Under a 48-hour dispatch commitment, a gap found at the pick face is already a customer problem.',
      agree: 'ERP and WMS agreeing proves nothing about the shelf.',
      stat: '65%',
      statText: 'of nearly 370,000 inventory records were inaccurate across 37 stores of one retailer',
      statSrc: 'DeHoratius and Raman, Management Science, 2008',
      notes: `[0:20 to 0:55]
Stock moves through receiving, put-away, storage, damage and recovery, picking and dispatch. At every handover a record can slip: a posting arrives late, a transaction is posted twice, damage is set aside but never recorded, a picker takes six instead of five.
Each error is small. Together they pull the three truths apart.
The real problem is timing. Under FLOW's 48-hour dispatch commitment, a gap found at the pick face is already a customer problem. And when ERP and WMS agree, that still proves nothing about the shelf.`,
    },
    rollout: {
      title: 'Start in shadow mode, earn every next step',
      stagesLabel: 'Rollout',
      stages: [
        ['Exports and data checks', 'Authorised CSV exports, six templates, quality gates'],
        [
          'Daily reconciliation, shadow mode',
          'A Monday 07:00 report on one page; nothing changes in ERP or WMS',
        ],
        ['One-zone pilot', 'Blind counts planned within the labour on shift'],
        ['Evaluate and calibrate', 'Measured against random audits on the four KPIs'],
        ['API integration', 'Only if the pilot earns it'],
      ],
      safetyLabel: 'Safety and human factors',
      safety: [
        ['Blind counts', 'The expected quantity never reaches the operator'],
        ['Safe windows', 'Live aisles are never scheduled without an access window'],
        ['Qualified people only', 'Reach-truck counts go only to qualified operators'],
        ['Quarantine first', 'Damage is held until a different supervisor decides'],
        ['Two people per fix', 'Whoever proposes a correction cannot approve it'],
        [
          'Audited, PDPL-aware',
          'Every decision logged; staff data under Saudi PDPL',
        ],
      ],
      kpiLabel: 'Pilot hypotheses, to test, not results',
      kpis: [
        ['+2 pp', 'inventory accuracy'],
        ['−25%', 'oversold lines a month'],
        ['−15%', 'adjustment value'],
        ['−30%', 'time to resolve'],
      ],
      notes: `[3:35 to 4:20]
How FLOW starts. Stage one: authorised exports and data checks. Stage two: daily reconciliation in shadow mode, changing nothing. Stage three: a one-zone pilot. Stage four: evaluation and calibration. Stage five: API integration, only if the pilot earns it.
TALAFI replaces neither the WMS nor the ERP. Counts are blind, in safe windows, by authorised people and equipment. Damage is quarantined, every decision is audited, and staff data follows Saudi data protection rules.
The first deliverable is simple: a Monday-morning reconciliation report on one page, before the first wave. The four KPI targets are hypotheses for the pilot.`,
    },
    layer: {
      title: 'An assurance layer above ERP and WMS',
      lede: 'It reads the exports FLOW already has and never posts stock. Predict where a record is wrong, prioritise the counts that protect the most orders, prevent the short.',
      inLabel: 'In: CSV exports',
      inputs: ['ERP snapshot', 'WMS snapshot', 'Open orders', 'Counts and events'],
      steps: [
        ['Reconcile', 'ERP, WMS and shelf side by side; unknown stays unknown'],
        ['Expose', 'Order lines due in 48 h, earliest pick first'],
        ['Plan', 'An exact solver picks counts within the minutes and safety rules'],
        ['Count', 'Blind, on a phone; the expected quantity is never shown'],
        ['Resolve', 'Case, root cause, correction approved by someone else'],
      ],
      outLabel: 'Out',
      outputs: ['Correction instructions (CSV)', 'Reports by root cause', 'Full audit trail'],
      guarantees: [
        'No automatic inventory adjustments',
        'Unknown is never shown as zero',
        'Whoever proposes cannot approve',
      ],
      notes: `[0:55 to 1:35]
TALAFI is an assurance layer above the ERP and the WMS. It is not a fourth ledger and it never posts stock. It reads the exports FLOW already has, reconciles them, and answers three questions.
Where is a record most likely wrong? Predictive intelligence estimates discrepancy risk. Which checks protect the most orders today? Optimisation chooses feasible counts within the labour on shift. Is the fix proven? A blind count and a supervisor's approval come before anything changes.
Predict. Prioritize. Prevent.`,
    },
    demo: {
      title: 'Live: one SKU from hidden risk to protected orders',
      lede: 'Real APIs on the synthetic demo tenant. If the network fails, press M for the recorded replay.',
      steps: [
        'Risk: SKU-70022, ERP and WMS both say 20; the model ranks it 12 of 86',
        'Plan: 42 of 50 at-risk lines in 180 minutes; biggest gaps first covers 19',
        'Blind count: Omar finds 17 and never sees the expected 20',
        'Investigate: five known causes checked, none matches, marked unexplained',
        'Correct: WMS −3 proposed by Noura, approved by Khalid, sent as an instruction',
        'Impact: 2 orders protected; SO-10022 is still 1 unit short, and we say so',
      ],
      caption: 'Synthetic tenant. Backup slides 8 to 10 show the same screens.',
      notes: `[1:35 to 2:50] LIVE: Presentation Mode scene 4 (press → for each step).
This is the running product on synthetic data. SKU-70022: ERP and WMS both say 20, so reconciliation sees nothing wrong. The model ranks this position 12 of 86: it has not been counted for 42 days and it moves fast. Three orders need 18 units today.
With 180 minutes and two operators, the optimiser covers 42 of 50 at-risk lines, against 19 for counting the biggest gaps first, and this position is in the plan.
Omar counts blind and never sees the expected quantity. He finds 17. Now the gap is confirmed, not predicted. TALAFI checks five known causes; none matches, so it says unexplained and asks for event history instead of guessing.
The controller proposes a WMS correction; the supervisor approves it as an instruction, not a write. Two orders are protected. SO-10022 is still one unit short, and we say so: fixing a record does not create stock.`,
    },
    agent: {
      title: 'Backup: The shift changed. The plan follows.',
      lede: 'Mid-shift, a count is deferred for safety and an urgent order adds three lines. The shift agent re-plans the counts nobody has started, then stops for a supervisor.',
      chartTitle: 'Order lines protected, of 52',
      cats: ['Carry on unchanged', 'Use free minutes only', 'Re-plan unstarted counts'],
      stats: [
        ['+3', 'order lines protected'],
        ['3 of 3', 'urgent lines included'],
        ['1', 'line given up, shown to the approver'],
      ],
      neverTitle: 'What it never does',
      never: [
        'Approve a plan',
        'Submit or change a count',
        'Correct or export to ERP or WMS',
        'Adjust inventory or close a case',
      ],
      neverFoot: 'No language model. Two exact solves in about 0.29 s.',
      caption: 'Scenario I, synthetic tenant, OR-Tools CP-SAT; identical on three clean resets. One scenario, not a statistical evaluation.',
      notes: `[Backup]
What you just saw: carrying on protects 38 of 52 lines and none of the urgent ones. The re-plan protects 41, all three urgent lines included, and shows the one line it gives up.
The agent cannot approve. A supervisor decides.`,
    },
    evidence: {
      title: 'Does it work? Same minutes, more orders protected',
      planLabel: 'Morning plan, 180 counting minutes',
      ours: '42',
      oursText: 'of 50 lines with the order-aware plan, solved optimally',
      base: '19',
      baseText: 'largest record gap first, same positions and people',
      tight: 'Tighter budgets: 24 vs 7 lines in 60 minutes, 7 vs 3 in 12.',
      chartTitle: 'Short order lines per 14 days, lower is better (20 runs)',
      cats: [
        'No targeted counts',
        'Random',
        'ABC cycle',
        'Largest record gap',
        'Order-aware rules',
        'Rules + risk model',
      ],
      ci: 'Order-aware vs largest gap: −1.65 [−2.32, −0.98]. Vs ABC: −0.80 [−1.28, −0.32]. Paired 95% intervals.',
      honest: 'Honest limits: the risk model ranks better (PR-AUC 0.442 vs 0.292) but its cut in short lines is not significant (−0.15 [−0.31, 0.01]), so rules stay the default. ABC ends with higher record accuracy: 90.8% vs 84.9%.',
      caption: 'Simulated warehouse with hidden true stock, equal labour and common random numbers. Not FLOW results.',
      notes: `[2:50 to 3:35]
Does it work? With the same 180 minutes, the order-aware plan protects 42 lines; counting the biggest gaps first protects 19.
In the simulated warehouse, 20 runs with equal labour and the same safety rules: periodic rotation leaves 4.65 short lines per fortnight, ABC 4.00, order-aware counting 3.20. The AI-enhanced plan reaches 3.05, but its gain over the rules is not statistically significant, so rules stay the default and the model is optional.
Honesty cuts both ways: ABC ends with better record accuracy, because we spend minutes on orders, not on the book. These are synthetic results. FLOW's four KPIs are pilot targets, not achievements.`,
    },
    trust: {
      title: 'Backup: Safe to do, quick to do, hard to do wrong',
      browser: 'Browser and phone, English and Arabic',
      app: 'TALAFI web app',
      appSub: 'Session, role and same-origin checks; an audit event on every write',
      db: 'PostgreSQL 17',
      dbSub: 'Check constraints, append-only audit',
      intel: 'Intelligence service',
      intelSub: 'Optional: CP-SAT, risk model, simulator',
      fallback: 'If it is down, a TypeScript solver takes over, labelled fallback.',
      grid: [
        ['Blind counts', 'The expected quantity never reaches the operator, in the API or the page. Tested.'],
        [
          'Segregation of duties',
          'The proposer cannot approve: a database constraint. Admins cannot bypass it.',
        ],
        [
          'Safety before speed',
          'Live aisles without an access window are never scheduled. Defer in one tap.',
        ],
        ['No source writes', 'Corrections leave as instructions. No automatic adjustments.'],
        ['Audit trail', 'Actor, before, after, reason and request id on every significant write.'],
        ['Core runs without AI', 'No language model or paid API in the core. The copilot answers from evidence.'],
      ],
      metrics: [
        ['161', 'automated tests passing: unit, Python and browser'],
        ['41/41', 'security probes passed after fixes. Self-assessment, not a pen test'],
        ['EN + AR', 'accessibility checked with axe in both languages'],
      ],
      notes: `[Backup]
Your own test for a fix: safe, quick, hard to do wrong?
Blind counts never show the expected number. Segregation of duties is a database constraint. Live aisles are never scheduled without an access window.
If Python or the internet fails, the core keeps working. 161 tests pass, and 41 of 41 security probes, a self-assessment.`,
    },
    pilot: {
      title: 'Backup: A pilot the site can start on Monday',
      head: ['Challenge KPI', 'How TALAFI moves it', 'Pilot hypothesis'],
      rows: [
        [
          'Inventory accuracy',
          'Counts go where order lines depend on them; each count stores the book quantity',
          '+2 pp',
        ],
        ['Oversold lines per month', 'Exposure seen before pick; urgent orders re-planned mid-shift', '−25%'],
        ['Value of adjustments', 'Root cause before correction; duplicate postings flagged', '−15%'],
        ['Time to resolve a gap', 'One case: owner, evidence, approval', '−30%'],
      ],
      note: 'Hypotheses to test against random audits. Not results.',
      timeline: [
        ['Week 0', 'One zone, read-only CSV exports from six templates, shadow mode.'],
        [
          'Weeks 1 to 6',
          'Counts recorded with the book quantity and a fixed random-audit share, compared with today\'s counting.',
        ],
        [
          'After the pilot',
          'Decide on rollout from measured numbers. Next builds: offline queue for floor phones, direct connectors.',
        ],
      ],
      cost: 'Runs on one 8 GB laptop today. No AI fees. No changes to ERP or WMS.',
      notes: `[Backup]
The pilot: one zone, read-only exports, six weeks in shadow mode, measured against random audits on your four KPIs.
These targets are hypotheses we want to test with you, not results.`,
    },
    close: {
      big: 'Protect the next shipment, not just the inventory record.',
      sub: 'Three records will always disagree somewhere. TALAFI turns the disagreement into one decision: what to check, in what order, and what to tell the customer.',
      ask: 'Our ask: one zone, read-only exports, six weeks in shadow mode.',
      try: 'Try it now',
      url: 'talafi-demo.netlify.app/demo',
      caption: 'Synthetic demo data. No FLOW or client data is used.',
      notes: `[4:20 to 4:50]
Three records will always disagree somewhere. TALAFI does not add a fourth. It turns the disagreement into one decision: what to check, in what order, and what to tell the customer.
Protect the next shipment, not just the inventory record. TALAFI: Predict. Prioritize. Prevent. Thank you.
For questions: press J in Presentation Mode for Judge Evidence Mode. Backup slides start at 8.`,
      slogan: 'Predict. Prioritize. Prevent.',
    },
    b1: {
      title: 'Backup: control tower and reconciliation',
      bullets: [
        '30 of 57 open lines need evidence before pick; 9 units confirmed short',
        'SKU-70015: ERP 15, WMS 12, shelf 10; the gap is labelled, not averaged',
        'A SKU missing in ERP shows Unknown and Not comparable, never 0',
      ],
      notes: 'Use if the live demo fails at the first two stops. Point at the 30 of 57 summary, then the SKU-70015 row.',
    },
    b2: {
      title: 'Backup: verification plan',
      bullets: [
        'OR-Tools CP-SAT, optimal: 42 of 50 lines in 180 of 180 minutes',
        'Largest-gap baseline on the same positions, people and deadlines: 19',
        'A line counts as covered only if every position it needs is counted before its pick time',
        'Not scheduled, with a reason: unsafe without an access window, cannot finish before pick, over budget',
        'Tasks are assigned only after a different supervisor approves',
      ],
      notes: 'Use if the plan step fails live, or when a judge asks how coverage is defined.',
    },
    b3: {
      title: 'Backup: floor app and cases',
      bullets: [
        'Safety checks unlock the count',
        'Defer for safety: one tap, a reason, no penalty',
        'Case states are enforced on the server',
        'A correction is approved by someone else, then exported as instructions',
      ],
      notes: 'Phone screens are 390 px wide, as on a floor device. The expected quantity is absent from the screen and from the API response.',
    },
    b4: {
      title: 'Backup: one shift agent run',
      bullets: [
        'Reads what changed: deferrals, submitted counts, imports',
        'Solves two options with CP-SAT: free minutes only, or re-plan unstarted counts',
        'Rule: change assigned counts only when that protects at least one more line',
        'Prefers keeping each count with its operator: changes cut from 6 to 1 at equal coverage',
        'If a changed count starts before approval, approval is refused (PLAN_STALE)',
      ],
      notes: 'Every step and number on this screen is read back from the database and audited.',
    },
    b5: {
      title: 'Backup: policy lab method and results',
      head: ['Policy', 'Short lines', 'Short units', 'Found before pick', 'Gaps found', 'Count minutes'],
      rows: [
        ['No targeted counts', '4.90', '6.40', '3.85', '7.6', '256 (audit only)'],
        ['Random', '4.65', '6.00', '15.45', '32.2', '1468'],
        ['ABC cycle', '4.00', '5.20', '20.10', '39.0', '1468'],
        ['Largest record gap', '4.85', '6.20', '14.35', '23.4', '1454'],
        ['Order-aware rules', '3.20', '4.30', '33.70', '37.3', '1457'],
        ['Rules + risk model', '3.05', '4.15', '34.00', '37.5', '1460'],
      ],
      method: [
        'Discrete-event warehouse with hidden true stock and six drift mechanisms',
        '60 warm-up days, then the state is cloned once per policy',
        '90 counting minutes a day for 14 days, plus the same 20 minutes of random audit',
        'Policies see records, events and orders, never the truth (tested)',
        '20 seeds; paired 95% intervals; a Student-t check changes no verdict',
      ],
      caption: 'Normal regime, means per seed over 14 days; 955.6 order lines due per seed on average. Source: docs/evaluation.md.',
      notes: 'For the "did you compare with equal labour" question. Every policy had the same minutes, audits, seeds and warm-up.',
    },
    b6: {
      title: 'Backup: the risk model, reported honestly',
      stat1: '0.442',
      stat1Text: 'PR-AUC on unseen random-audit counts, against 0.292 for the rules index (prevalence 0.179)',
      stat2: '0.96 vs 0.56',
      stat2Text: 'top calibration band, predicted against observed (n = 32). Shown as a ranking signal, not a probability',
      head: ['Regime', 'Short lines, model minus rules', 'Found before pick, model minus rules'],
      rows: [
        ['Peak', '−0.30 [−0.72, 0.12], n.s.', '+0.1 [−0.89, 1.09], n.s.'],
        ['Damage', '0.00', '+1.4 [0.47, 2.33]'],
        ['Delayed posting', '0.00', '+0.6 [−0.33, 1.53], n.s.'],
        ['Misplaced', '0.00', '+1.8 [0.47, 3.13]'],
        ['Low signal', '0.00', '+1.1 [0.30, 1.90]'],
      ],
      note: 'Extra finds in three regimes did not change order outcomes, so the model stays an experimental option. Logistic regression, Platt-calibrated; CatBoost was a candidate, not selected.',
      notes: 'For "the AI is decoration". Answer: the model is real and evaluated; it ranks better but does not cut shorts significantly, and we say so.',
    },
    b7: {
      title: 'Backup: architecture under failure (measured)',
      head: ['Condition', 'Result'],
      rows: [
        [
          'Intelligence service stopped',
          'All pages up. TypeScript solver, labelled fallback: plan 42 of 50 (175 min); agent 32 to 37 of 51',
        ],
        ['Intelligence service hung', 'Fallback in 1.6 s (12 s before the readiness gate)'],
        ['Database stopped', 'Health check returns down (503); servers reconnect after restart'],
        ['No internet', 'No effect on the local demo; zero external calls'],
        ['Language model down', 'Copilot falls back to evidence mode; nothing else uses one'],
        ['Hosted demo (Netlify)', 'No model service: fallback figures, identical on three clean resets'],
      ],
      stack: 'Stack: Next.js 16, React 19, TypeScript, PostgreSQL 17 with Prisma, Python FastAPI, OR-Tools CP-SAT, scikit-learn, CatBoost.',
      notes: 'Measured on 2026-12-11. Never quote 38 to 41 when the fallback solver is running.',
    },
    b8: {
      title: 'Backup: security and quality evidence',
      stats: [
        ['70', 'unit and integration tests'],
        ['13', 'Python tests'],
        ['78', 'browser tests: axe and five viewports in EN and AR'],
        ['41/41', 'live security probes after fixes'],
      ],
      bullets: [
        '9 findings fixed, 1 of them high',
        'Probes cover sign-in, roles, CSRF, malformed and oversized input, bad ids, brute force and floods',
        'Open: dependency advisories in dev tooling and the localhost-only Python service, until the interpreter upgrade',
        'Not a penetration test and not a compliance claim',
      ],
      notes: 'Test counts from runs on 2026-12-12; the 41 security probes ran on 2026-12-11. Details and open items: docs/security.md and docs/test-report.md.',
    },
    b9: {
      title: 'Backup: integration and data rules',
      templatesLabel: 'Six CSV templates any ERP or WMS can export',
      templates: [
        'erp_snapshot.csv',
        'wms_snapshot.csv',
        'orders.csv',
        'counts.csv',
        'events.csv',
        'monthly_metrics.csv',
      ],
      rules: [
        'Every file is checksummed; re-uploading the same bytes adds no rows',
        'Rejected rows are kept with reasons and can be downloaded',
        'Quantities are integers in the base unit; money is integer halalas',
        'Missing, stale or non-comparable is never computed as zero',
        'Every read and write is scoped to the tenant from the server session',
      ],
      notes: 'For "integration will take a year". A pilot starts read-only in shadow mode; nothing writes back.',
    },
    b10: {
      title: 'Backup: business model and scale (proposal)',
      cards: [
        ['Who pays', 'The 3PL operator, per site, because the site owns the KPIs and the client promise.'],
        ['Price', 'Per site per month, set after the pilot measures the effect. No figure is claimed today.'],
        [
          'Cost to serve',
          'Measured footprint: one 8 GB laptop, 262 KB of client JavaScript, pages in 13 to 60 ms.',
        ],
        ['Scale', 'Every record is tenant-scoped already. Roll out zone by zone, then site by site.'],
      ],
      note: 'A proposal for discussion, not validated with customers.',
      notes: 'Do not invent a price or a market size if asked. Say the pilot sets the price.',
    },
    b11: {
      title: 'Backup: limits we state openly',
      leftLabel: 'Limits',
      left: [
        'All figures are synthetic',
        'The agent\'s +3 lines comes from one scenario',
        'Policy ranking could change on real stock behaviour',
        'Freshness depends on ERP and WMS export timing',
        'Source acknowledgment is simulated and labelled',
      ],
      rightLabel: 'Not built yet',
      right: [
        'Offline queue for floor phones',
        'Direct ERP and WMS connectors',
        'Production deployment and a penetration test',
        'Claude copilot path: built, not configured (no approved key or budget); evidence mode runs',
        'Camera or voice counting',
      ],
      notes: 'Say these before a judge has to drag them out.',
    },
    b12: {
      title: 'Backup: sources',
      items: [
        'DeHoratius, N. and Raman, A. (2008). Inventory Record Inaccuracy: An Empirical Analysis. Management Science 54(4), 627–641. doi:10.1287/mnsc.1070.0789',
        'IHL Group (2025), inventory distortion study. Figures as published by Board, "The $1.73 trillion wake-up call" (board.com), and in a BRC associate insight by Board, 6 October 2025. The primary IHL report was not read.',
        'FLOW Hackathon 2026, Challenge 3 brief: the case example, the four KPIs and the deliverables.',
        'TALAFI repository, measured 2026-12-11: PRESENTATION_FACTS.md, docs/evaluation.md, docs/agent.md, docs/model-card.md, docs/security.md, artifacts/lab/saved-run-v1.json.',
      ],
      notes: 'Full evidence map, with measured versus estimated figures: presentation/REFERENCES.md.',
    },
  },
  ar: {
    meta: {
      title: 'عرض تلافي، هاكاثون FLOW 2026',
      footer: 'تلافي',
      backup: 'احتياطي',
      synthetic: 'بيانات تجريبية',
    },
    hook: {
      headline: 'تأكد طلب بخمس عشرة وحدة. أي رقم تصدّق؟',
      rows: ['ERP', 'WMS', 'الرف'],
      bracket: '5 وحدات وُعد بها وليست على الرف',
      illustrative: 'أرقام توضيحية من حالة فلو، وليست بيانات مقاسة',
      slogan: 'نتنبأ بالخلل، ونستبق أثره.',
      event: 'هاكاثون فلو 2026، التحدي الثالث',
      notes: `[0:00 إلى 0:20]
هذا الصباح تأكد طلب بخمس عشرة وحدة. نظام ERP يقول خمس عشرة، ونظام WMS يقول اثنتي عشرة، والرف فيه عشر فقط.
إذا التزمنا بالخمس عشرة كلها ولا يوجد مخزون بديل، تتعثر خمس وحدات عند الالتقاط أمام العميل.
هذه أرقام توضيحية من حالة فلو.`,
    },
    drift: {
      title: 'أخطاء صغيرة عند كل انتقال تُبعد الحقائق الثلاث',
      flow: ['الاستلام', 'التخزين في الموقع', 'الحفظ', 'التالف والاسترجاع', 'الالتقاط', 'الشحن'],
      causes: [
        ['ترحيل يصل متأخرًا', 1],
        ['حركة تُرحَّل مرتين', 2],
        ['تالف يُعزل ولا يُسجَّل', 3],
        ['منتقٍ يأخذ ستًا بدل خمس', 4],
      ],
      timingTitle: 'المشكلة الحقيقية في التوقيت',
      timing: 'مع الالتزام بالشحن خلال 48 ساعة، الفرق الذي نكتشفه عند الالتقاط صار مشكلة عند العميل.',
      agree: 'تطابق ERP مع WMS لا يثبت شيئًا عن الرف.',
      stat: '65%',
      statText: 'من قرابة 370 ألف سجل مخزون كانت غير دقيقة في 37 فرعًا لتاجر تجزئة واحد',
      statSrc: 'DeHoratius وRaman، مجلة Management Science، 2008',
      notes: `[0:20 إلى 0:55]
يمر المخزون بالاستلام ثم التخزين في الموقع ثم الحفظ، والتالف والاسترجاع، ثم الالتقاط والشحن. وفي كل انتقال قد يتأخر السجل: ترحيل يصل متأخرًا، أو حركة تُرحَّل مرتين، أو تالف يُعزل ولا يُسجَّل، أو منتقٍ يأخذ ستًا بدل خمس.
كل خطأ صغير، لكنها مجتمعة تُبعد الحقائق الثلاث عن بعضها.
والمشكلة الحقيقية في التوقيت: مع التزام فلو بالشحن خلال 48 ساعة، الفرق الذي نكتشفه عند الالتقاط صار مشكلة عند العميل. وتطابق ERP مع WMS لا يثبت شيئًا عن الرف.`,
    },
    rollout: {
      title: 'نبدأ في وضع المراقبة، وكل خطوة تالية بدليل',
      stagesLabel: 'مراحل التطبيق',
      stages: [
        ['ملفات مصدّرة وفحص البيانات', 'ملفات CSV معتمدة بستة قوالب وبوابات جودة'],
        ['مطابقة يومية في وضع المراقبة', 'تقرير صباح الاثنين 07:00 في صفحة واحدة دون أي تغيير في ERP أو WMS'],
        ['تجربة في منطقة واحدة', 'عدّ أعمى مخطط ضمن العمالة المتاحة في الوردية'],
        ['التقييم والمعايرة', 'قياس المؤشرات الأربعة مقابل عيّنات تدقيق عشوائية'],
        ['الربط عبر واجهات برمجية', 'فقط إذا أثبتت التجربة جدواها'],
      ],
      safetyLabel: 'السلامة والعوامل البشرية',
      safety: [
        ['عدّ أعمى', 'الكمية المتوقعة لا تصل إلى مشغّل العدّ أبدًا'],
        ['نوافذ آمنة', 'لا تُجدول الممرات النشطة دون نافذة وصول'],
        ['مؤهلون فقط', 'العدّ بالرافعة يُسند للمؤهلين فقط'],
        ['العزل أولًا', 'يُحجز التالف حتى يقرر مشرف آخر'],
        ['شخصان لكل تصحيح', 'من يقترح التصحيح لا يعتمده'],
        ['تدقيق وحماية البيانات', 'كل قرار موثّق، وبيانات الموظفين وفق نظام حماية البيانات الشخصية'],
      ],
      kpiLabel: 'فرضيات التجربة، للاختبار وليست نتائج',
      kpis: [
        ['⁦+2⁩ نقطة', 'دقة المخزون'],
        ['⁦−25%⁩', 'البنود المباعة دون رصيد شهريًا'],
        ['⁦−15%⁩', 'قيمة التسويات'],
        ['⁦−30%⁩', 'زمن معالجة الفرق'],
      ],
      notes: `[3:35 إلى 4:20]
كيف تبدأ فلو؟ المرحلة الأولى: ملفات مصدّرة معتمدة وفحص جودة البيانات. الثانية: مطابقة يومية في وضع المراقبة دون أي تغيير. الثالثة: تجربة في منطقة واحدة. الرابعة: التقييم والمعايرة. الخامسة: ربط عبر واجهات برمجية فقط إذا أثبتت التجربة جدواها.
تلافي لا يستبدل WMS ولا ERP. العدّ أعمى، في نوافذ آمنة، بموظفين ومعدات مصرّح بها. التالف يُعزل، وكل قرار موثّق في سجل التدقيق، وبيانات الموظفين تخضع لأنظمة حماية البيانات في المملكة.
وأول مُخرج بسيط: تقرير مطابقة صباح الاثنين في صفحة واحدة قبل أول موجة التقاط. وأهداف المؤشرات الأربعة فرضيات للتجربة.`,
    },
    layer: {
      title: 'طبقة ضمان فوق ERP وWMS',
      lede: 'يقرأ الملفات المصدّرة الموجودة لدى فلو ولا يرحّل أي كمية. نتنبأ بموضع الخلل، ونرتّب العدّ الذي يحمي أكثر الطلبات، ونستبق النقص.',
      inLabel: 'المدخلات: ملفات CSV',
      inputs: ['لقطة ERP', 'لقطة WMS', 'الطلبات المفتوحة', 'العدّات والأحداث'],
      steps: [
        ['المطابقة', 'ERP وWMS والرف جنباً إلى جنب، والمجهول يبقى مجهولاً'],
        ['التعرّض', 'بنود الطلبات المستحقة خلال 48 ساعة، الأقرب التقاطاً أولاً'],
        ['التخطيط', 'محلّل دقيق يختار العدّات ضمن الدقائق وقواعد السلامة'],
        ['العدّ', 'عدّ أعمى على الجوال، ولا تظهر الكمية المتوقعة أبداً'],
        ['المعالجة', 'حالة وسبب جذري وتصحيح يعتمده شخص آخر'],
      ],
      outLabel: 'المخرجات',
      outputs: ['تعليمات تصحيح (CSV)', 'تقارير حسب السبب الجذري', 'سجل تدقيق كامل'],
      guarantees: ['لا تعديلات تلقائية على المخزون', 'المجهول لا يظهر صفراً أبداً', 'من يقترح لا يعتمد'],
      notes: `[0:55 إلى 1:35]
تلافي طبقة ضمان فوق ERP وWMS، وليس سجلًا رابعًا للمخزون ولا يرحّل أي كمية. يقرأ الملفات المصدّرة الموجودة لدى فلو، ويطابقها، ثم يجيب عن ثلاثة أسئلة.
أين يُرجَّح أن يكون السجل خاطئًا؟ يقدّر الذكاء التنبؤي خطر الفروقات. وأي عمليات عدّ تحمي أكبر عدد من الطلبات اليوم؟ يختار المحسِّن مهام عدّ ممكنة ضمن العمالة المتاحة في الوردية. وهل التصحيح مثبت؟ يشترط تلافي عدًّا أعمى واعتماد المشرف قبل أي تغيير.
نتنبأ بالخلل، ونستبق أثره.`,
    },
    demo: {
      title: 'مباشرة: صنف واحد من خطر خفي إلى طلبات محمية',
      lede: 'واجهات حقيقية على المنشأة التجريبية. وإذا انقطعت الشبكة، اضغط M للنسخة المسجّلة.',
      steps: [
        'الخطر: SKU-70022، نظاما ERP وWMS يقولان 20، والنموذج يضعه في المرتبة 12 من 86',
        'الخطة: 42 من 50 بندًا معرّضًا في 180 دقيقة، مقابل 19 عند البدء بأكبر الفروقات',
        'العدّ الأعمى: يجد عمر 17 ولا يرى الكمية المتوقعة 20',
        'التحقيق: فُحصت خمسة أسباب معروفة ولم يطابق أيٌّ منها، فصُنّف غير مفسَّر',
        'التصحيح: نورة تقترح −3 في WMS، وخالد يعتمده كتعليمات لا كتعديل مباشر',
        'الأثر: طلبان محميّان، وSO-10022 ما زال ينقصه وحدة واحدة ونقولها بوضوح',
      ],
      caption: 'منشأة تجريبية. الشرائح الاحتياطية 8 إلى 10 تعرض الشاشات نفسها.',
      notes: `[1:35 إلى 2:50] مباشر: المشهد 4 في وضع العرض (اضغط ← لكل خطوة).
هذا المنتج يعمل الآن على بيانات اصطناعية. الصنف SKU-70022: نظاما ERP وWMS يقولان 20، فلا ترى المطابقة أي مشكلة. لكن النموذج يضع هذا الموقع في المرتبة 12 من 86، لأنه لم يُعدّ منذ 42 يومًا وحركته سريعة. ثلاثة طلبات تحتاج 18 وحدة اليوم.
بـ180 دقيقة ومشغّلَين اثنين، يغطي المحسِّن 42 من 50 بندًا معرّضًا للخطر، مقابل 19 عند البدء بأكبر الفروقات، وهذا الموقع ضمن الخطة.
يعدّ عمر عدًّا أعمى ولا يرى الكمية المتوقعة، فيجد 17. الآن الفرق مؤكد وليس متوقعًا. يفحص تلافي خمسة أسباب معروفة فلا يطابق أيٌّ منها، فيصنّفه غير مفسَّر ويطلب سجل الحركات بدل التخمين.
يقترح مراقب المخزون تصحيحًا في WMS ويعتمده المشرف كتعليمات لا كتعديل مباشر. طلبان صارا محميّين، وSO-10022 ما زال ينقصه وحدة واحدة، ونقولها بوضوح: تصحيح السجل لا يصنع مخزونًا.`,
    },
    agent: {
      title: 'احتياطي: تغيّرت الوردية، فتتبعها الخطة',
      lede: 'في منتصف الوردية تؤجَّل عدّة لأسباب السلامة ويصل طلب عاجل بثلاثة بنود. يعيد وكيل الوردية تخطيط العدّات التي لم تبدأ، ثم يتوقف لاعتماد المشرف.',
      chartTitle: 'البنود المحمية من أصل 52',
      cats: ['الاستمرار دون تغيير', 'استخدام الدقائق الحرة فقط', 'إعادة تخطيط العدّات التي لم تبدأ'],
      stats: [
        ['+3', 'بنود محمية إضافية'],
        ['3 من 3', 'البنود العاجلة مشمولة'],
        ['1', 'بند يُتخلى عنه ويُعرض على المعتمد'],
      ],
      neverTitle: 'ما لا يفعله أبداً',
      never: [
        'اعتماد خطة',
        'إرسال عدّة أو تغييرها',
        'التصحيح أو التصدير إلى ERP أو WMS',
        'تعديل المخزون أو إغلاق حالة',
      ],
      neverFoot: 'لا نموذج لغوي. حلّان دقيقان في نحو 0.29 ثانية.',
      caption: 'السيناريو I، بيانات تجريبية، OR-Tools CP-SAT؛ النتيجة نفسها في ثلاث إعادات ضبط. سيناريو واحد وليس تقييماً إحصائياً.',
      notes: `[احتياطي]
ما رأيتموه: الاستمرار دون تغيير يحمي 38 من 52 بنداً ولا شيء من البنود العاجلة. إعادة التخطيط تحمي 41 وتشمل البنود العاجلة الثلاثة، وتعرض البند الواحد الذي تتخلى عنه.
الوكيل لا يعتمد. القرار للمشرف.`,
    },
    evidence: {
      title: 'هل ينجح؟ الدقائق نفسها، طلبات محمية أكثر',
      planLabel: 'خطة الصباح، 180 دقيقة عدّ',
      ours: '42',
      oursText: 'من 50 بنداً بخطة مرتبطة بالطلبات، يحلها CP-SAT حلاً أمثل',
      base: '19',
      baseText: 'أكبر فجوة في السجلات أولاً، بالمواقع والأشخاص أنفسهم',
      tight: 'بميزانية أضيق: 24 مقابل 7 بنود في 60 دقيقة، و7 مقابل 3 في 12 دقيقة.',
      chartTitle: 'البنود الناقصة كل 14 يوماً، الأقل أفضل (20 تشغيلاً)',
      cats: [
        'بلا عدّ موجّه',
        'عشوائي',
        'دورة ABC',
        'أكبر فجوة في السجلات',
        'قواعد مرتبطة بالطلبات',
        'القواعد + نموذج المخاطر',
      ],
      ci: 'مقابل أكبر فجوة: أقل بـ 1.65 بند، وفترة الثقة 95% من 0.98 إلى 2.32. مقابل ABC: أقل بـ 0.80، والفترة من 0.32 إلى 1.28.',
      honest: 'حدود نذكرها: نموذج المخاطر أفضل في الترتيب (PR-AUC ‏0.442 مقابل 0.292) لكن خفضه للبنود الناقصة ليس ذا دلالة إحصائية (⁦−0.15 [−0.31, 0.01]⁩)، فتبقى القواعد هي الافتراضية. وتصنيف ABC ينتهي بدقة سجلات أعلى: 90.8% مقابل 84.9%.',
      caption: 'مستودع محاكى بمخزون حقيقي مخفي وعمالة متساوية وأرقام عشوائية مشتركة. ليست نتائج FLOW.',
      notes: `[2:50 إلى 3:35]
هل ينجح؟ بالدقائق نفسها، 180 دقيقة، تحمي الخطة المرتبطة بالطلبات 42 بندًا، بينما يحمي البدء بأكبر الفروقات 19.
وفي المستودع المحاكى، عبر 20 تشغيلًا بعمالة متساوية وقواعد السلامة نفسها: العدّ الدوري يترك 4.65 بندًا ناقصًا كل أسبوعين، وتصنيف ABC يترك 4.00، والعدّ المرتبط بالطلبات 3.20. الخطة المعززة بالذكاء الاصطناعي تصل إلى 3.05، لكن تحسّنها على القواعد ليس ذا دلالة إحصائية، لذلك تبقى القواعد هي الافتراضية والنموذج اختياري.
والصدق يشمل ما لا يخدمنا: تصنيف ABC ينتهي بدقة سجلات أعلى، لأننا نصرف الدقائق على الطلبات لا على الدفاتر. هذه نتائج اصطناعية، ومؤشرات فلو الأربعة أهداف لتجربة ميدانية وليست إنجازات.`,
    },
    trust: {
      title: 'احتياطي: آمن في التنفيذ، سريع، وصعب الخطأ فيه',
      browser: 'المتصفح والجوال، بالعربية والإنجليزية',
      app: 'تطبيق تلافي',
      appSub: 'تحقق من الجلسة والدور والمصدر، وحدث تدقيق مع كل كتابة',
      db: 'PostgreSQL 17',
      dbSub: 'قيود تحقق وسجل تدقيق للإضافة فقط',
      intel: 'خدمة الذكاء',
      intelSub: 'اختيارية: CP-SAT ونموذج المخاطر والمحاكي',
      fallback: 'إذا توقفت، يتولى محلّل TypeScript المهمة مع وسم «بديل».',
      grid: [
        ['عدّ أعمى', 'الكمية المتوقعة لا تصل إلى المشغّل، لا في الواجهة البرمجية ولا في الصفحة. مختبَر.'],
        ['فصل المهام', 'من يقترح لا يعتمد: قيد في قاعدة البيانات، ولا يتجاوزه المسؤول.'],
        ['السلامة قبل السرعة', 'لا تُجدول الممرات الحية دون نافذة وصول. والتأجيل بلمسة واحدة.'],
        ['لا كتابة في المصدر', 'التصحيحات تخرج تعليماتٍ. لا تعديلات تلقائية.'],
        ['سجل التدقيق', 'المنفّذ والقيمة السابقة واللاحقة والسبب ومعرّف الطلب مع كل كتابة مهمة.'],
        [
          'يعمل دون ذكاء اصطناعي',
          'لا نموذج لغويًا ولا واجهة مدفوعة في الأساس، والمساعد يجيب من الأدلة.',
        ],
      ],
      metrics: [
        ['161', 'اختباراً آلياً ناجحاً: وحدات وPython ومتصفح'],
        ['41/41', 'فحصاً أمنياً ناجحاً بعد الإصلاح. تقييم ذاتي وليس اختبار اختراق'],
        ['AR + EN', 'فحوص إمكانية الوصول بأداة axe باللغتين'],
      ],
      notes: `[احتياطي]
اختباركم لأي حل: آمن، وسريع، وصعب الخطأ فيه؟
العدّ الأعمى لا يكشف الرقم المتوقع. فصل المهام قيد في قاعدة البيانات. والممرات الحية لا تُجدول دون نافذة وصول.
إذا توقفت خدمة Python أو الإنترنت، يستمر النظام الأساسي. 161 اختباراً ناجحاً، و41 من 41 فحصاً أمنياً، وهو تقييم ذاتي.`,
    },
    pilot: {
      title: 'احتياطي: تجربة يمكن للموقع أن يبدأها يوم الإثنين',
      head: ['مؤشر التحدي', 'كيف يحرّكه تلافي', 'فرضية التجربة'],
      rows: [
        [
          'دقة المخزون',
          'العدّ حيث تعتمد عليه بنود الطلبات، وكل عدّة تحفظ كمية الدفاتر',
          'زيادة نقطتين مئويتين',
        ],
        [
          'البنود المباعة بلا رصيد شهرياً',
          'رؤية التعرّض قبل الالتقاط، وإعادة تخطيط الطلبات العاجلة أثناء الوردية',
          'خفض 25%',
        ],
        ['قيمة التسويات', 'السبب الجذري قبل التصحيح، ورصد الترحيل المكرر', 'خفض 15%'],
        ['زمن معالجة الفجوة', 'حالة واحدة: مسؤول ودليل واعتماد', 'خفض 30%'],
      ],
      note: 'فرضيات تُختبر مقابل تدقيق عشوائي، وليست نتائج.',
      timeline: [
        ['الأسبوع 0', 'منطقة واحدة، ملفات CSV للقراءة فقط من ستة قوالب، وضع الظل.'],
        [
          'الأسابيع 1 إلى 6',
          'تسجيل العدّات مع كمية الدفاتر ونسبة ثابتة من التدقيق العشوائي، ومقارنتها بالعدّ الحالي.',
        ],
        [
          'بعد التجربة',
          'قرار التوسع بناءً على أرقام مقاسة. التالي: قائمة انتظار دون اتصال لأجهزة الجوال في أرضية المستودع، وموصلات مباشرة.',
        ],
      ],
      cost: 'يعمل اليوم على جهاز حاسب محمول واحد بذاكرة 8 GB. بلا رسوم ذكاء اصطناعي. بلا تغيير في ERP أو WMS.',
      notes: `[احتياطي]
التجربة: منطقة واحدة، ملفات للقراءة فقط، ستة أسابيع في وضع الظل، تُقاس مقابل تدقيق عشوائي على مؤشراتكم الأربعة.
هذه الأهداف فرضيات نريد اختبارها معكم، وليست نتائج.`,
    },
    close: {
      big: 'نحمي الشحنة القادمة، لا مجرد أرقام المخزون.',
      sub: 'ستختلف السجلات الثلاثة دائمًا في مكان ما. يحوّل تلافي الاختلاف إلى قرار واحد: ماذا نعدّ، وبأي ترتيب، وماذا نقول للعميل.',
      ask: 'ما نطلبه: منطقة واحدة، وملفات للقراءة فقط، وستة أسابيع في وضع المراقبة.',
      try: 'جرّبه الآن',
      url: 'talafi-demo.netlify.app/demo',
      caption: 'بيانات تجريبية. لا تُستخدم أي بيانات من FLOW أو عملائها.',
      notes: `[4:20 إلى 4:50]
ستختلف السجلات الثلاثة دائمًا في مكان ما. تلافي لا يضيف سجلًا رابعًا، بل يحوّل الاختلاف إلى قرار واحد: ماذا نعدّ، وبأي ترتيب، وماذا نقول للعميل.
نحمي الشحنة القادمة، لا مجرد أرقام المخزون. تلافي: نتنبأ بالخلل، ونستبق أثره. شكرًا لكم.
للأسئلة: اضغط J في وضع العرض لفتح وضع أدلة لجنة التحكيم. الشرائح الاحتياطية تبدأ من 8.`,
      slogan: 'نتنبأ بالخلل، ونستبق أثره.',
    },
    b1: {
      title: 'احتياطي: برج المراقبة والمطابقة',
      bullets: [
        '30 من 57 بنداً مفتوحاً تحتاج دليلاً قبل الالتقاط، و9 وحدات نقصها مؤكد',
        'الصنف SKU-70015: على الرف 10 وحدات، مقابل 12 في WMS و15 في ERP؛ والفجوة موسومة لا مُتوسَّطة',
        'الصنف المفقود في ERP يظهر «غير معروف» و«غير قابل للمقارنة»، وليس صفراً',
      ],
      notes: 'استخدمها إذا تعطل العرض الحي في أول محطتين. أشر إلى ملخص 30 من 57 ثم صف الصنف SKU-70015.',
    },
    b2: {
      title: 'احتياطي: خطة التحقق',
      bullets: [
        'OR-Tools CP-SAT، حل أمثل: 42 من 50 بنداً في 180 من 180 دقيقة',
        'خط الأساس بأكبر فجوة على المواقع والأشخاص والمواعيد نفسها: 19',
        'لا يُحتسب البند مغطى إلا إذا عُدّ كل موقع يحتاجه قبل موعد التقاطه',
        'غير المجدول يظهر مع السبب: غير آمن دون نافذة وصول، أو لا يكتمل قبل الالتقاط، أو خارج الميزانية',
        'لا تُسند المهام إلا بعد اعتماد مشرف آخر',
      ],
      notes: 'استخدمها إذا تعطلت خطوة الخطة، أو إذا سأل محكّم عن تعريف التغطية.',
    },
    b3: {
      title: 'احتياطي: تطبيق الأرضية والحالات',
      bullets: [
        'فحوص السلامة تفتح العدّ',
        'التأجيل للسلامة: لمسة واحدة وسبب دون عقوبة',
        'مراحل الحالة يفرضها الخادم',
        'التصحيح يعتمده شخص آخر ثم يُصدَّر تعليماتٍ',
      ],
      notes: 'شاشات الجوال بعرض 390 بكسل كما في أجهزة الأرضية. الكمية المتوقعة غير موجودة في الشاشة ولا في استجابة الواجهة البرمجية.',
    },
    b4: {
      title: 'احتياطي: تشغيل واحد لوكيل الوردية',
      bullets: [
        'يقرأ ما تغيّر: التأجيلات والعدّات المرسلة والملفات المستوردة',
        'يحل خيارين بمحلّل CP-SAT: الدقائق الحرة فقط، أو إعادة تخطيط العدّات التي لم تبدأ',
        'القاعدة: لا تغيير في العدّات المسندة إلا إذا حمى ذلك بنداً إضافياً على الأقل',
        'يفضّل إبقاء كل عدّة مع مشغّلها: انخفضت التغييرات من 6 إلى 1 بالتغطية نفسها',
        'إذا بدأت عدّة متغيّرة قبل الاعتماد، يُرفض الاعتماد (PLAN_STALE)',
      ],
      notes: 'كل خطوة ورقم في هذه الشاشة يُقرأ من قاعدة البيانات ويُدقَّق.',
    },
    b5: {
      title: 'احتياطي: منهج مختبر السياسات ونتائجه',
      head: ['السياسة', 'بنود ناقصة', 'وحدات ناقصة', 'اكتُشف قبل الالتقاط', 'فروقات مكتشفة', 'دقائق العدّ'],
      rows: [
        ['بلا عدّ موجّه', '4.90', '6.40', '3.85', '7.6', '256 (تدقيق فقط)'],
        ['عشوائي', '4.65', '6.00', '15.45', '32.2', '1468'],
        ['دورة ABC', '4.00', '5.20', '20.10', '39.0', '1468'],
        ['أكبر فجوة في السجلات', '4.85', '6.20', '14.35', '23.4', '1454'],
        ['قواعد مرتبطة بالطلبات', '3.20', '4.30', '33.70', '37.3', '1457'],
        ['القواعد + نموذج المخاطر', '3.05', '4.15', '34.00', '37.5', '1460'],
      ],
      method: [
        'مستودع بأحداث متقطعة ومخزون حقيقي مخفي وست آليات للانحراف',
        '60 يوماً للإحماء، ثم تُنسخ الحالة لكل سياسة',
        '90 دقيقة عدّ يومياً لمدة 14 يوماً، مع 20 دقيقة التدقيق العشوائي نفسها',
        'السياسات ترى السجلات والأحداث والطلبات، ولا ترى الحقيقة (مختبَر)',
        '20 تشغيلاً عشوائياً، وفترات 95% مقترنة، واختبار Student-t لا يغيّر أي حكم',
      ],
      caption: 'النظام العادي، متوسطات لكل تشغيل على 14 يوماً؛ بمتوسط 955.6 بند طلب مستحق لكل تشغيل. المصدر: docs/evaluation.md.',
      notes: 'لسؤال «هل قارنتم بعمالة متساوية؟». كل سياسة لها الدقائق والتدقيق والتشغيلات والإحماء نفسها.',
    },
    b6: {
      title: 'احتياطي: نموذج المخاطر بصراحة',
      stat1: '0.442',
      stat1Text: 'PR-AUC على عدّات تدقيق عشوائي غير مرئية، مقابل 0.292 لمؤشر القواعد (نسبة الانتشار 0.179)',
      stat2: '0.96 / 0.56',
      stat2Text: 'أعلى شريحة معايرة: متوقع مقابل ملاحظ (n = 32). يُعرض إشارةَ ترتيب لا احتمالاً',
      head: ['النظام', 'البنود الناقصة: فرق النموذج عن القواعد', 'المكتشف قبل الالتقاط: فرق النموذج عن القواعد'],
      rows: [
        ['الذروة', '−0.30 [−0.72, 0.12] *', '+0.1 [−0.89, 1.09] *'],
        ['التلف', '0.00', '+1.4 [0.47, 2.33]'],
        ['تأخر الترحيل', '0.00', '+0.6 [−0.33, 1.53] *'],
        ['سوء التخزين', '0.00', '+1.8 [0.47, 3.13]'],
        ['إشارة ضعيفة', '0.00', '+1.1 [0.30, 1.90]'],
      ],
      note: '* غير دال إحصائياً. الاكتشافات الإضافية في ثلاثة أنظمة لم تغيّر نتائج الطلبات، لذلك يبقى النموذج خياراً تجريبياً. انحدار لوجستي بمعايرة Platt؛ وكان CatBoost مرشحاً ولم يُختر.',
      notes: 'لسؤال «الذكاء الاصطناعي مجرد زينة». الجواب: النموذج حقيقي ومُقيَّم؛ ترتيبه أفضل لكنه لا يخفض النقص بدلالة إحصائية، ونحن نقول ذلك.',
    },
    b7: {
      title: 'احتياطي: البنية عند الأعطال (مقاسة)',
      head: ['الحالة', 'النتيجة'],
      rows: [
        [
          'توقف خدمة الذكاء',
          'كل الصفحات تعمل. محلّل TypeScript موسوم «بديل»: الخطة 42 من 50 (175 دقيقة)، والوكيل من 32 إلى 37 من 51',
        ],
        ['تعلّق خدمة الذكاء', 'التحول إلى البديل خلال 1.6 ثانية (12 ثانية قبل بوابة الجاهزية)'],
        [
          'توقف قاعدة البيانات',
          'فحص الجاهزية يعيد حالة down ‏(503)، وتعود الخوادم للاتصال بعد إعادة التشغيل',
        ],
        ['لا إنترنت', 'لا أثر على العرض المحلي، وصفر اتصالات خارجية'],
        ['تعطل النموذج اللغوي', 'يعود المساعد إلى وضع الأدلة، ولا شيء آخر يستخدمه'],
        ['العرض المستضاف (Netlify)', 'دون خدمة النموذج: أرقام البديل، ونفسها في ثلاث إعادات ضبط'],
      ],
      stack: 'التقنيات: Next.js 16 وReact 19 وTypeScript وPostgreSQL 17 مع Prisma وPython FastAPI وOR-Tools CP-SAT وscikit-learn وCatBoost.',
      notes: 'قيست في 2026-12-11. لا تذكر 38 إلى 41 أبداً حين يعمل المحلّل البديل.',
    },
    b8: {
      title: 'احتياطي: أدلة الأمان والجودة',
      stats: [
        ['70', 'اختبار وحدات وتكامل'],
        ['13', 'اختبار Python'],
        ['78', 'اختبار متصفح: axe وخمسة مقاسات شاشة بالعربية والإنجليزية'],
        ['41/41', 'فحصاً أمنياً حياً بعد الإصلاح'],
      ],
      bullets: [
        'إصلاح 9 ملاحظات، إحداها عالية الخطورة',
        'تغطي الفحوص تسجيل الدخول والأدوار والمدخلات المشوهة والكبيرة والمعرّفات الخاطئة والتخمين والإغراق، إضافة إلى حماية CSRF',
        'مفتوح: تنبيهات اعتماديات في أدوات التطوير وفي خدمة Python المحلية فقط، حتى ترقية المفسّر',
        'ليس اختبار اختراق ولا ادعاء امتثال',
      ],
      notes: 'أعداد الاختبارات من تشغيل 2026-12-12، والفحوص الأمنية الـ41 في 2026-12-11. التفاصيل والبنود المفتوحة في docs/security.md وdocs/test-report.md.',
    },
    b9: {
      title: 'احتياطي: التكامل وقواعد البيانات',
      templatesLabel: 'ستة قوالب CSV يصدّرها أي ERP أو WMS',
      templates: [
        'erp_snapshot.csv',
        'wms_snapshot.csv',
        'orders.csv',
        'counts.csv',
        'events.csv',
        'monthly_metrics.csv',
      ],
      rules: [
        'كل ملف له بصمة تحقق، وإعادة رفع الملف نفسه لا تضيف صفوفاً',
        'الصفوف المرفوضة تُحفظ مع أسبابها ويمكن تنزيلها',
        'الكميات أعداد صحيحة بالوحدة الأساسية، والمبالغ بالهللات أعداداً صحيحة',
        'المفقود أو القديم أو غير القابل للمقارنة لا يُحسب صفراً أبداً',
        'كل قراءة وكتابة محصورة بالمنشأة من جلسة الخادم',
      ],
      notes: 'لسؤال «التكامل سيستغرق سنة». تبدأ التجربة للقراءة فقط في وضع الظل، ولا يُكتب شيء في المصدر.',
    },
    b10: {
      title: 'احتياطي: نموذج العمل والتوسع (مقترح)',
      cards: [
        ['من يدفع', 'مشغّل الخدمات اللوجستية لكل موقع، لأن الموقع يملك المؤشرات ووعد العميل.'],
        ['السعر', 'لكل موقع شهرياً، ويُحدَّد بعد أن تقيس التجربة الأثر. لا ندّعي رقماً اليوم.'],
        [
          'تكلفة التشغيل',
          'بصمة مقاسة: حاسب محمول بذاكرة 8 GB، و262 KB من JavaScript للعميل، وصفحات في 13 إلى 60 مللي ثانية.',
        ],
        ['التوسع', 'كل سجل محصور بالمنشأة أصلاً. التوسع منطقة بمنطقة ثم موقعاً بموقع.'],
      ],
      note: 'مقترح للنقاش، لم يُختبر مع العملاء.',
      notes: 'لا تخترع سعراً أو حجم سوق إذا سُئلت. قل إن التجربة هي التي تحدد السعر.',
    },
    b11: {
      title: 'احتياطي: حدود نعلنها بوضوح',
      leftLabel: 'الحدود',
      left: [
        'كل الأرقام تجريبية',
        'مكسب الوكيل (+3 بنود) من سيناريو واحد',
        'قد يتغير ترتيب السياسات مع سلوك مخزون حقيقي',
        'حداثة البيانات تعتمد على توقيت تصدير ERP وWMS',
        'إقرار المصدر محاكى وموسوم',
      ],
      rightLabel: 'لم يُبنَ بعد',
      right: [
        'قائمة انتظار دون اتصال لأجهزة الجوال في أرضية المستودع',
        'موصلات مباشرة مع ERP وWMS',
        'نشر إنتاجي واختبار اختراق',
        'مسار المساعد عبر Claude: مبني وغير مفعّل (لا مفتاح أو ميزانية معتمدة)، ويعمل وضع الأدلة',
        'العدّ بالكاميرا أو الصوت',
      ],
      notes: 'قلها قبل أن يضطر المحكّم إلى استخراجها.',
    },
    b12: {
      title: 'احتياطي: المصادر',
      items: [
        'DeHoratius, N. and Raman, A. (2008). Inventory Record Inaccuracy: An Empirical Analysis. Management Science 54(4), 627–641. doi:10.1287/mnsc.1070.0789',
        'IHL Group (2025)، دراسة تشوه المخزون. الأرقام كما نشرتها Board في «The $1.73 trillion wake-up call» على board.com، وفي مقال لـ Board على موقع BRC بتاريخ 6 أكتوبر 2025. لم نقرأ تقرير IHL الأصلي.',
        'وثيقة التحدي 3 في هاكاثون FLOW 2026: مثال الحالة والمؤشرات الأربعة والمخرجات المطلوبة.',
        'مستودع تلافي، قياسات 2026-12-11: PRESENTATION_FACTS.md وdocs/evaluation.md وdocs/agent.md وdocs/model-card.md وdocs/security.md وartifacts/lab/saved-run-v1.json.',
      ],
      notes: 'خريطة الأدلة الكاملة، مع التمييز بين المقاس والمقدّر: presentation/REFERENCES.md.',
    },
  },
};
