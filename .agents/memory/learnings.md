# CiteMerge Agent Team Daily Learning Log

This memory file tracks what works across product design, AEO/GEO engineering, B2B positioning, and outbound conversion so every iteration compounds.

## 2026-12-19: CiteMerge Rebrand & B2B Productized Sprint Pivot Learnings
- **Brand Collision Avoidance**: `citeship.com` is an existing live GEO monitoring SaaS. Rebranded cleanly to **CiteMerge** (`citemerge.com` / `citemerge.io`), which has zero live GEO/AI Search SaaS competitors and highlights the core moat (merging real GitHub PRs to earn AI citations).
- **Business Model Leverage**: Competing on `$29-$49/mo` cold self-serve SaaS against Profound, Ahrefs, and Semrush burns months. Using the live scanner + PR Diff generator as a **Trojan Horse B2B Lead Magnet** to sell fixed-scope sprints (**Sprint A: $1,500 / 7 days** GEO Audit + GitHub PR Implementation; **Sprint B: $2,500 / 14 days** HubSpot + Clay AI Outbound & Data Hygiene Overhaul) with 50% upfront / 50% on delivery unlocks immediate B2B revenue.
- **Zero-Friction Outbound Workflow**: Every scan now updates the browser URL to `/?domain=<target>` so prospects receive a personalized live teardown link, paired with a 1-click **Outbound Teardown Kit** (4-line LinkedIn DM / Cold Email, timed 90-second Loom teleprompter script, unified GitHub PR Diff tab, and 1200x630 PNG scorecard).
- **Zero-Setup Stripe Deposits**: `POST /api/stripe/checkout` supports optional `STRIPE_PRICE_SPRINT_A`/`B` IDs, 1-click `NEXT_PUBLIC_STRIPE_LINK_SPRINT_A`/`B` Payment Links, inline `price_data` fallback (works with only `STRIPE_SECRET_KEY`), and EU/international Wise/Revolut Business invoice requests.

## 2026-12-18: World-Class v2 Engineering Learnings
- **Product Credibility**: Never expose internal API provider names (`Jina`, `Tavily`, `Monid`, `Octokit`) or backend fallback/404 messages in user-facing UI.
- **Gemini Model Availability**: New Google AI Studio keys require `gemini-3.5-flash-lite` (404 on `gemini-2.5-flash`).
- **Quota Protection**: 12-hour domain scan caching (in-memory LRU + Supabase fallback) paired with an 8/hr IP sliding-window rate limiter protects free search quotas and delivers `<50ms` repeat loads.
- **Daily Learning Loop**: `/api/cron/learn` runs daily at 04:00 UTC (via `vercel.json`) to recalibrate GEO signal point-lift weights from real scan outcomes in `benchmark_insights`.
