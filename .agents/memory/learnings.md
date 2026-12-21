# CiteMerge Agent Team Daily Learning Log

This memory file tracks what works across product design, AEO/GEO engineering, B2B positioning, and outbound conversion so every iteration compounds.

## 2026-12-21: Critical Post-Mortem on TeardownVideoStudio Export Bug
- **Root Cause #1 (Shared `rafRef` Race Condition)**: `TeardownVideoStudio.tsx` shared a single `rafRef` between the preview playback `useEffect` and `handleExportVideo()`. Calling `setIsExporting(true)` triggered the preview `useEffect`, which called `stopLoop()` and immediately killed `renderExportTick` on Frame 0 so export froze at 0% forever. **Rule**: Always isolate `previewRafRef` and `exportRafRef` completely.
- **Root Cause #2 (Safari Async `link.click()` Block)**: macOS Safari blocks programmatic `link.click()` inside async callbacks like `recorder.onstop` (24 seconds after the user gesture). **Rule**: Keep the exported Blob URL alive in state and ALWAYS render a persistent native `<a href={url} download={fileName}>Save MP4/WebM</a>` button plus an inline `<video controls>` verifier right below the canvas.
- **QA Rule**: Never declare a browser-side feature "ready" from `tsc`, `lint`, and `curl` alone. Always trace React effect lifecycles and Safari user-gesture download restrictions.

## 2026-12-19 (Night): 2026/2027 Empirical Market & Competitor Research Learnings
- **Market Window Confirmed**: Pure-play GEO trackers consolidated heavily in 2026 (Profound at $36K/yr enterprise-only, Semrush acquired by Adobe for $1.9B, AthenaHQ by Bloomreach, Otterly by team.blue, Scrunch by Sitecore). A real **$1,500-$3,000 fixed-outcome vacuum** exists for seed-to-Series B SaaS teams tired of monitoring-only dashboards.
- **Direct PR Rivals to Beat**: Attensira ($129-$699/mo) and Seology.ai ($0-$99/mo) now open technical PRs. CiteMerge must NEVER compete on `llms.txt` + boilerplate JSON-LD alone (empirically weak in 2026 Ahrefs/SE Ranking studies).
- **What Actually Wins B2B Citations**: Ten Speed's 2026 study proves **product pages (24.1%)**, **owned articles/docs (17.4%)**, and **comparison pages (~13%)** drive 54%+ of B2B SaaS citations, plus YouTube/third-party consensus. Focus PR sprints on **Commercial Answer Architecture** (`/vs/` pages, spec tables, SSR fixes, docs structure) + **multi-run statistical verification** + **YouTube walkthrough/transcript assets**.
- **Cold Email Deliverability Rule**: Never put video links or redirects in Touch 1 of cold email. Use plain-text Touch 1 to get a reply, then send the 24s HD Teardown Video + `/?domain=` PR Diff link on Touch 2.
- **Retention Escape from Sprint Treadmill**: Convert Sprint A ($1,500) buyers into a **$1,500/mo Continuous Citation Ship** retainer (2 new `/vs/` or docs PRs + transcripted YouTube asset + 30-day multi-run verification + third-party gap hit-list per month).

## 2026-12-19: CiteMerge Rebrand, B2B Sprint Pivot & Automated HD Video Studio
- **Brand Collision Avoidance**: Rebranded from CiteShip (`citeship.com` collision) to **CiteMerge** (`citemerge.com` / `citemerge.io`, zero live GEO SaaS collision).
- **Zero-Loom Automation**: Built an in-browser 1280x720 30fps 24-second HD Teardown Video Studio (`TeardownVideoStudio.tsx`) exporting MP4/WebM at $0 cost so the founder never records manual Looms.
- **Zero-Setup Stripe Deposits**: `POST /api/stripe/checkout` supports 1-click 50% sprint deposits ($750 Sprint A / $1,250 Sprint B) with inline `price_data` fallback + Payment Links + Wise/Revolut Business invoice flow.

## 2026-12-18: World-Class v2 Engineering Learnings
- **Product Credibility**: Never expose internal API provider names (`Jina`, `Tavily`, `Monid`, `Octokit`) or backend fallback/404 messages in user-facing UI.
- **Gemini Model Availability**: New Google AI Studio keys require `gemini-3.5-flash-lite` (404 on `gemini-2.5-flash`).
- **Quota Protection**: 12-hour domain scan caching (in-memory LRU + Supabase fallback) paired with an 8/hr IP sliding-window rate limiter protects free search quotas and delivers `<50ms` repeat loads.
- **Daily Learning Loop**: `/api/cron/learn` runs daily at 04:00 UTC (via `vercel.json`) to recalibrate GEO signal point-lift weights from real scan outcomes in `benchmark_insights`.
