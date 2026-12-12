# Product

> This file records durable product truth only. The case facts below are taken from FLOW's Challenge 3 brief; nothing here was invented.

## Platform

web (desktop control room + mobile-web floor app)

## Stack

delegated: Next.js App Router (TypeScript strict) + PostgreSQL/Prisma for the operational app; Python FastAPI service for ML (scikit-learn, CatBoost), optimization (OR-Tools CP-SAT) and simulation. Chosen because the brief prescribes exactly this split and the core must survive Python/LLM outages.

## Users

FLOW DC 407 (KAEC) staff handling client stock (furniture/home goods):

- **Operations manager**: reads KPIs, reviews verification plans, assigns cases.
- **Inventory controller**: imports ERP/WMS/event exports, reconciles, investigates, drafts corrections.
- **Floor operator**: performs assigned blind counts, damage and return evidence on a phone; varied experience, time pressure.
- **Supervisor**: approves eligible tasks and corrections, authorizes reallocation, resolves/escalates. Cannot approve their own correction.
- **Client viewer**: read-only summaries of their own stock.
- **Tenant admin**: users, mappings, integrations. Admin does not bypass safety or segregation rules.

## Product Purpose

TALAFI | تلافي is an independent inventory and order assurance layer. It is not a stock ledger and not a WMS. It reconciles client ERP vs WMS vs physical evidence every day, shows which committed order lines are exposed, and chooses which safe verification tasks to do with limited counter minutes before the 48-hour dispatch commitment is missed.

Success = the four official KPIs move toward FLOW's targets (brief; baselines illustrative): inventory accuracy 96.8% → ≥ 99.5%, oversold lines per month 149 (Nov) → < 40, value of adjustments indexed Jun = 100 at 118 → < 50, time to resolve a gap 6.5 → ≤ 2 days. Supplementary: pre-pick detection rate, recovered lines per labor hour.

Core promise: protect the next dispatch by discovering uncertainty early and choosing a feasible intervention.

## Positioning

Prioritize verification of customer-relevant, uncertain inventory under limited labor, using a predictive model plus a constrained optimizer, and prove against strong deterministic baselines whether that helps. Governing rule: **AI anticipates, optimization prioritizes, deterministic evidence verifies, authorized people decide.**

No claim of patent novelty, real FLOW deployment, validated ROI, guaranteed prevention or superior performance without evidence.

## Operating Context

- Three records of the same stock: client ERP (warehouse-level), FLOW WMS (location-level), physical shelf. The brief names six root-cause categories: posting delay, double posting, unrecorded damage, picking error, receiving discrepancy, returns not booked same day. Shortages are found at picking.
- FLOW's case (brief, DC 407): article A-1187, Mon 16 Nov 09:15. ERP 120, WMS 64, shelf 18 at 07-14-B; a store order for 40 ships 22 short. Shelf vs WMS 46 = 30 unrecorded damage + 16 picking error (taken for lookalike A-1178). WMS vs ERP 56 = 48 double posting (GR 90413 resent after a timeout) + 8 posting delay (failed nightly batch, SO 32105). Still in the building: 30 damaged units in Recovery, 12 unbooked returns (RET 4410). Found 12 days after the first split.
- Earlier one-page brief example, kept as demo scenario A (SKU-70015): ERP 15, WMS 12, shelf 10.
- Desktop control room (office, daylight) and warehouse floor (bright, noisy, gloves, one hand on phone).
- Safety: upper-rack counts need authorized equipment/people; live forklift aisles need approved access windows; damaged goods need safe handling.
- Timezone Asia/Riyadh for display; UTC storage; SAR currency.

## Capabilities and Constraints

- P0 loop: import → reconcile → order exposure → predict → optimize → safe assignment → blind count → investigate → approve → source acknowledge → reverify → report → compare policies.
- No automatic inventory adjustments. No live WMS/ERP writes. Source acknowledgment is a reimport or a clearly labelled simulated adapter.
- Blind counts never reveal expected quantity (UI or API).
- Real data from FLOW is the brief's anonymized monthly tables (Jun–Nov 2026: 1,015 discrepancies, 632 adjustments, 785 oversold lines, by root cause). They are cited in the decks and Q&A only and are not loaded into this repo's seed data. Transaction-level data, APIs and vendor access are not established. All demo data is synthetic.
- Bilingual English / Arabic (`en`, `ar-SA`), RTL.

## Brand Commitments

- Name: TALAFI | تلافي. Slogan: "Predict. Prioritize. Prevent." / "نتنبأ بالخلل، ونستبق أثره."
- Palette pinned by brief: deep green #102D2B, jade #569F8C, sand #F1E9D7, ivory #F8F9F6, charcoal #192321.
- Fonts pinned: Manrope (Latin), IBM Plex Sans Arabic. Self-hosted.
- Original vector mark: three stock/evidence layers converging into one verified decision. No national emblems, no FLOW or IKEA branding.
- References for quality only (never copied): Linear (density, motion), Stripe (data legibility), restrained Saudi B2B bilingual identity.

## Evidence on Hand

- Case brief only. No real FLOW data in this repo. Do not fabricate customer logos, testimonials, ROI, deployment, or certification.
- Every model/simulation number shown must come from a persisted run on synthetic data, labelled "Model trained on synthetic data — not validated for FLOW."

## Product Principles

1. Unknown is never zero. Missing, stale, partial and non-comparable are visible states.
2. Exposure ≠ confirmed shortage ≠ recovered ≠ shipped. Track each separately.
3. Correct action fast, wrong action hard: safety gates and approvals are structural, not advisory.
4. Every number links to the records that produced it.
5. The product is useful with AI switched off. AI must earn its place against the deterministic baseline.
