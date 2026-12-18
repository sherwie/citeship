# CiteShip Agent Team Daily Learning Log

This memory file tracks what works across product design, AEO/GEO engineering, and conversion copy so every iteration compounds.

## 2026-12-18: World-Class v2 Upgrade Learnings
- **Product Credibility**: Never expose internal API provider names (`Jina`, `Tavily`, `Monid`, `Octokit`) or backend fallback/404 messages in user-facing UI. Always present clean product language (`Live Index`, `Verified`).
- **Gemini Model Availability**: New Google AI Studio keys return 404 on `gemini-2.5-flash` and require `gemini-3.5-flash-lite`. Always keep `gemini-3.5-flash-lite` as primary with graceful fallback.
- **Quota Protection**: 12-hour domain scan caching (in-memory LRU + Supabase fallback) paired with an 8/hr IP sliding-window rate limiter protects free search quotas during viral X/Reddit launches and delivers `<50ms` repeat loads.
- **Bespoke vs Boilerplate GEO**: Extracting real `coreFeatures`, `pricingSummary`, `verifiedLinks`, `socialLinks`, `comparisonMatrix`, and `faqs` makes generated `llms.txt`, `SoftwareSchema.tsx`, and `/compare/[competitor]` pages genuinely merge-ready.
- **Developer Friction Reduction**: Adding a 1-line local apply command (`buildOneLineApplyCommand`) alongside the 1-Click GitHub PR lets developers ship all 4 GEO files locally in seconds without needing a PAT.
- **Daily Learning Loop**: `/api/cron/learn` runs daily at 04:00 UTC (via `vercel.json`) to recalibrate GEO signal point-lift weights from real scan outcomes in `benchmark_insights`.
