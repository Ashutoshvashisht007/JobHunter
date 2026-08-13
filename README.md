# JobHunter

Personal job-discovery and application-tracking system. Fetches software-engineering jobs daily from public APIs, normalizes them, removes duplicates, scores them against my preferences with transparent rules (no LLM at runtime), and shows everything in one dashboard.

## Stack

Next.js (App Router) · TypeScript · Tailwind · Prisma 6 · Postgres (Neon) · Vercel Cron. Designed to deploy on Vercel with zero servers to babysit.

## Sources (V1)

| Source | How | Notes |
|---|---|---|
| Remote OK | public JSON API | remote jobs, USD salaries normalized to ₹ LPA |
| Remotive | public JSON API | software-dev category |
| HN "Who is hiring" | Algolia API | free-text; ambiguous posts flagged NEEDS_REVIEW |
| Manual import | `POST /api/jobs` | paste jobs from LinkedIn/Naukri/anywhere |

Login-gated boards (LinkedIn, Naukri, Instahyre, …) are **never scraped**. Planned Phase 3: parse their job-alert emails via Gmail API (one-time OAuth, then automatic).

## Setup

1. Create a free Postgres database on [Neon](https://neon.tech) (or Vercel Postgres).
2. `cp .env.example .env` and fill in `DATABASE_URL`.
3. ```bash
   npm install
   npx prisma db push   # create tables
   npm run dev
   ```
4. Trigger a first fetch: `curl http://localhost:3000/api/cron/fetch`
5. Open http://localhost:3000

## Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Set env vars: `DATABASE_URL`, `CRON_SECRET` (`openssl rand -hex 32`), `DASHBOARD_PASSWORD`.
3. `vercel.json` schedules the daily fetch at 01:30 UTC (07:00 IST). Vercel calls `/api/cron/fetch` with the `CRON_SECRET` bearer token automatically.
4. The dashboard is protected by HTTP Basic auth (any username + `DASHBOARD_PASSWORD`).

## How scoring works

Deterministic, configurable weights (defaults in `src/lib/preferences.ts`, overridable via the `Setting` table, key `preferences`):

- Remote + eligible from India **+30** · hybrid **+15** · onsite **+10** · remote-but-not-eligible **−40**
- Salary ≥ ₹15 LPA **+25** · ≥ ₹10 LPA **+20** · unknown **+5** · onsite below ₹10 LPA **−30**
- Experience fits 1–4 yrs **+20** · slightly above **+10** · far above **−20**
- Preferred title **+15** · acceptable **+10** · avoid-list (staff/principal/manager…) **−25**
- +5 per matched skill (Node, TS, React, Postgres, Kafka, AI/LLM…), capped at +25

Every job card shows its full score breakdown — no black box.

## Architecture

```
Vercel Cron (daily)
  → /api/cron/fetch
      → source adapters (src/lib/sources/*)   fetch raw jobs
      → engine (src/lib/engine/*)             normalize → dedupe → parse salary/exp/workmode → score
      → Postgres                              JobPosting (per-source) → Job (canonical)
Dashboard (/)                                 stats, filters, score breakdown, status actions
```

Dedup: same `(source, sourceJobId)` = same posting re-seen (bumps `seenCount`); same normalized company + title token-set = same job on another source (new `JobPosting` attached to the existing `Job`). Jobs you've seen stay remembered via `firstSeenAt` / `lastSeenAt` / `seenCount`.

## Roadmap

- **Phase 3** — Gmail job-alert ingestion (LinkedIn/Naukri), Greenhouse/Lever/Ashby per-company feeds
- **Phase 4** — notifications (email/Telegram), weekly analytics
- **Phase 5** — assisted application autofill (runs locally, not on Vercel)
- **Phase 6** — optional LLM layer behind a provider abstraction (JD understanding, resume tailoring)
