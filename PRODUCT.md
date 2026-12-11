# Product

<!-- impeccable:product-schema 1 -->

> Source of truth: `TALAFI_MASTER_IMPLEMENTATION.md` (v3.0). This file records durable product truth only. Facts below were taken from that brief; nothing here was invented. The Impeccable interview step was replaced by the explicit master brief, because the user asked for autonomous execution.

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

Success = the four official KPIs move: inventory accuracy %, oversold lines per month, adjustment value (SAR), time to resolve discrepancies. Supplementary: pre-pick detection rate, recovered lines per labor hour.

Core promise: protect the next dispatch by discovering uncertainty early and choosing a feasible intervention.

## Positioning

Prioritize verification of customer-relevant, uncertain inventory under limited labor, using a predictive model plus a constrained optimizer, and prove against strong deterministic baselines whether that helps. Governing rule: **AI anticipates, optimization prioritizes, deterministic evidence verifies, authorized people decide.**

No claim of patent novelty, real FLOW deployment, validated ROI, guaranteed prevention or superior performance without evidence.

## Operating Context

- Three records of the same stock: client ERP (warehouse-level), FLOW WMS (location-level), physical shelf. Drift sources: posting delays, duplicate postings, unrecorded damage, picking errors. Shortages are found at picking.
- Illustrative case: ERP 15, WMS 12, shelf 10, all 15 sold → 5 units cannot be supplied.
- Desktop control room (office, daylight) and warehouse floor (bright, noisy, gloves, one hand on phone).
- Safety: upper-rack counts need authorized equipment/people; live forklift aisles need approved access windows; damaged goods need safe handling.
- Timezone Asia/Riyadh for display; UTC storage; SAR currency.

## Capabilities and Constraints

- P0 loop: import → reconcile → order exposure → predict → optimize → safe assignment → blind count → investigate → approve → source acknowledge → reverify → report → compare policies.
- No automatic inventory adjustments. No live WMS/ERP writes. Source acknowledgment is a reimport or a clearly labelled simulated adapter.
- Blind counts never reveal expected quantity (UI or API).
- Real data available from FLOW is only anonymized monthly discrepancy/adjustment counts by root cause. Transaction-level data, APIs and vendor access are not established. All demo data is synthetic.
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
