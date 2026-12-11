# Difficult judge questions, with evidence-based answers

Use these in the 2-minute Q&A. Each answer is short enough to say in 15 to 25 seconds, and each one names its evidence. If a question needs a number that is not here or in [`PRESENTATION_FACTS.md`](../PRESENTATION_FACTS.md), say "we have not measured that" and do not guess.

All figures are from the synthetic demo warehouse or the simulator, measured on 2026-12-11. The slide for each answer is in brackets (decks rebuilt 2026-12-12: slides 1 to 7 are the scenes, 8 to 22 backup). In Presentation Mode, press J to open the same answers in Judge Evidence Mode (`/judges`).

## Product and value

**1. "Our WMS already does cycle counts. Why buy this?"** [slides 2, 5, 15]
A WMS counts locations and an ERP keeps the books. Neither asks which of today's order lines are at risk, and which counts protect the most of them in the minutes available. With equal labour in the simulator, order-aware counting left 3.2 short lines per 14 days against 4.0 for ABC cycle counting, a paired difference of −0.80 with a 95 % interval of −1.28 to −0.32. That result is synthetic. We claim only that the approach is worth a pilot.
*Evidence:* `docs/evaluation.md`, `artifacts/lab/saved-run-v1.json`.

**2. "So you built a fourth ledger."** [slide 3]
No. TALAFI stores imported snapshots with their source and its own case records. It never computes a "true" stock figure to replace the ERP or WMS. It makes no automatic adjustments and never writes to a source system. Corrections leave as instructions, and a case closes only when the next source snapshot agrees.

**3. "Detection is not recovery. Finding a short line does not ship the order."** [slide 9]
Agreed, and the product keeps them apart. Plan coverage means the shelf is seen in time to act. Order decisions (hold, reallocate verified stock, ask the client) and dispatch outcomes are recorded separately. A case cannot be marked resolved while its order lines are still short.

**4. "What is the business model?"** [slide 20]
A per-site monthly subscription paid by the 3PL operator, because the site owns the KPIs and the client promise. We do not quote a price: the pilot measures the effect first. This is a proposal for discussion, not something validated with customers.

**5. "What would it cost to run?"** [slide 20]
The whole system runs on one 8 GB laptop, with 262 KB of client JavaScript across all routes and production pages in 13 to 60 ms. The core uses no language model and no paid API, so the AI cost is zero. The copilot answers from evidence by default; its optional Claude path stays off until an approved key and budget exist. Hosting for a real site has not been costed.

## The shift agent (flagship)

**6. "'Agent' is a buzzword. Is this an LLM?"** [slides 11, 12]
The shift agent uses no language model. It reads what changed (deferrals, submitted counts, imports), acts through six permissioned tools as the person who ran it, compares two options with an exact solver against carrying on, and proposes a draft. Every step and number is stored and audited. It cannot approve, count, correct or export.
*Evidence:* `docs/agent.md`, `/agent` run history.

**7. "+3 lines is tiny. Why does it matter?"** [slide 12]
It is three more of 52 lines, including all three urgent ones that the unchanged plan would have missed, with the same people and minutes. It shows the one line it gives up so the supervisor decides with the cost in view. But it comes from one synthetic scenario, repeated identically on three clean resets. It is not a statistical evaluation.

**8. "What stops the agent from moving a count someone already started?"** [slide 11]
The rule only changes assigned counts that have not started, and it prefers keeping each count with its operator (changes fell from 6 to 1 at equal coverage). If a count it would change starts before approval, approval is refused as stale (`PLAN_STALE`).

## Evidence and AI

**9. "The AI is decoration."** [slide 16]
The model is real: a logistic regression with Platt calibration, evaluated on unseen random-audit counts. It ranks better than the rules index (PR-AUC 0.442 against 0.292, prevalence 0.179). But it did not significantly cut short order lines in simulation: −0.15, interval −0.31 to 0.01. So the transparent rules stay the default, and the product says so on `/lab`. CatBoost was a candidate and was not selected.

**10. "Your percentages are fake confidence."** [slide 16]
The top calibration band is over-confident: 0.96 predicted against 0.56 observed, with only 32 records. The UI shows the observed test rate next to each score and calls it a ranking signal, not a probability. KPIs with fewer than 20 records show "Not measured". Missing data is never shown as zero.

**11. "Did you compare with equal labour?"** [slide 15]
Yes. Every policy gets 90 counting minutes a day for 14 days, the same 20 minutes of random audit, identical event streams (common random numbers) and the same 60-day warm-up. Tests assert the streams are identical and that no policy can read the hidden true stock.

**12. "Is any of this FLOW data? Have you tested it on real stock?"** [slide 21]
No. All data is synthetic and labelled on every page. The order of the policies could change with real posting habits and cause mix. That is exactly what the six-week shadow pilot is for.

**13. "Where do the 65 % and $1.73 trillion figures come from?"** [slides 2, 22]
65 % is from DeHoratius and Raman (2008, Management Science): nearly 370,000 inventory records across 37 stores of one retailer. $1.73 trillion is IHL Group's 2025 estimate of inventory distortion as published by Board; we have not read the primary IHL report, and the slide says so.

## Safety, trust and security

**14. "Will this send someone up a rack in a live aisle to hit a number?"** [slides 10, 13]
No. Live-aisle positions without an approved access window are never scheduled. Upper racks need a reach-truck qualified operator inside the window. The count stays locked until the safety checks are ticked, and deferring for safety is one tap with a reason and no penalty.

**15. "Can an operator see the expected quantity and just type it?"** [slide 13]
No. The expected quantity never leaves the server for floor operators, in the page or the API. The browser tests scan both the API JSON and the rendered HTML.

**16. "Segregation of duties is a slide, not a control."** [slides 13, 18]
It is enforced in the services and again in the database: a check constraint rejects an approver who is the proposer. Tests show a supervisor's own draft returning `SELF_APPROVAL_FORBIDDEN`, and the tenant admin getting 403. Admins cannot bypass it.

**17. "Is it secure?"** [slide 18]
We ran a security self-assessment: 41 of 41 live probes passed after fixes, covering sign-in, roles, CSRF, malformed and oversized input, bad ids, brute force and floods. Nine findings were fixed, one of them high. Open items are dependency advisories in dev tooling and the localhost-only Python service. This is not a penetration test and not a compliance claim.

**18. "What happens if your Python service or the internet dies?"** [slide 17]
Import, reconciliation, exposure, cases, field work and planning keep working. The planner switches to its TypeScript solver and labels it fallback: the morning plan is 42 of 50, and the agent 32 to 37 of 51. A hung service falls back in 1.6 seconds. With no internet, nothing changes: there are no external calls.

## Delivery and scale

**19. "Integration will take a year."** [slide 19]
The pilot runs on CSV exports that any ERP or WMS can produce, from six templates in `docs/templates/`. Every file is checksummed, re-uploading the same file adds no rows, and rejected rows are kept with reasons. Nothing writes back, so a pilot can start read-only in shadow mode.

**20. "How does it scale beyond one site?"** [slide 20]
Every read and write is already scoped to a tenant from the server session. The rollout is zone by zone, then site by site. Not built yet: direct connectors, an offline queue for floor phones, and a production deployment.

**21. "Did you finish, or is half of it mocked?"** [slide 21]
`docs/status.md` lists what is simulated (the source acknowledgment of a correction, labelled on screen) and what is not built or not switched on (the copilot's Claude path, which needs an approved key and budget; camera counting; offline queue; production deployment; penetration test). The rest is covered by 70 unit and integration tests, 13 Python tests and 78 browser tests, all passing on 2026-12-12.

**22. "Why should we believe the pilot targets?"** [slide 14]
You should not yet. +2 points of accuracy, −25 % oversold lines, −15 % adjustment value and −30 % time to resolve are hypotheses to test against random audits, not results. The pilot records every count with the book quantity and a fixed random-audit share, so the comparison is measurable.

## Answers in Arabic (short versions)

**١. «نظام إدارة المستودع يجري الجرد الدوري أصلاً، فلماذا تلافي؟»**
نظام WMS يعدّ المواقع ونظام ERP يمسك الدفاتر، ولا يسأل أيّ منهما: أي بنود طلبات اليوم معرّضة للخطر؟ في المحاكاة وبالعمالة نفسها، ترك العدّ المرتبط بالطلبات 3.2 بند ناقص كل 14 يوماً مقابل 4.0 مع تصنيف ABC. النتيجة تجريبية، ونطلب تجربة لا أكثر.

**٢. «هل هو نموذج لغوي؟»**
لا. وكيل الوردية منسّق حتمي: أدوات بصلاحيات، ومحلّل دقيق، وقاعدة قرار ثابتة، وكل خطوة محفوظة ومدقّقة. لا يستطيع الاعتماد أو العدّ أو التصحيح أو التصدير.

**٣. «هل تكتبون في أنظمتنا؟»**
أبداً. التصحيحات تخرج تعليماتٍ، ولا تُغلق الحالة إلا عندما تتطابق اللقطة التالية من نظامكم.

**٤. «هل البيانات من FLOW؟»**
لا. كل البيانات تجريبية وموسومة في كل صفحة. والتجربة لمدة ستة أسابيع في وضع الظل هي ما سيختبرها على مخزون حقيقي.

**٥. «ماذا لو توقفت خدمة Python أو الإنترنت؟»**
يستمر النظام الأساسي، ويتولى محلّل TypeScript التخطيط مع وسم «بديل»: 42 من 50 للخطة، ومن 32 إلى 37 من 51 للوكيل. ودون إنترنت لا يتغير شيء.

**٦. «هل هو آمن؟»**
أجرينا تقييماً ذاتياً: 41 من 41 فحصاً ناجحاً بعد إصلاح 9 ملاحظات، إحداها عالية الخطورة. وهو ليس اختبار اختراق ولا ادعاء امتثال.

**٧. «ما نموذج العمل؟»**
اشتراك شهري لكل موقع يدفعه مشغّل الخدمات اللوجستية. لا نذكر سعراً قبل أن تقيس التجربة الأثر. وهو مقترح للنقاش لم يُختبر مع العملاء.

**٨. «هل أهداف التجربة مضمونة؟»**
لا. هي فرضيات نختبرها مقابل تدقيق عشوائي، وليست نتائج.
