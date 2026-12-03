# FeedbackLoop — Product Requirements Document

## 1. Product summary

FeedbackLoop is a production AI feedback & drift monitor for engineering and product teams running AI features in production. It collects feedback on assistant answers, rolls quality up over time windows, measures category drift against a baseline window with the Population Stability Index, and raises stored alerts when quality or drift crosses documented thresholds.

## 2. Users

- **AI product owner** — needs a daily answer to "is the assistant still good?" without reading raw logs.
- **ML / platform engineer** — needs drift evidence (which categories moved, by how much) before retraining or prompt changes.
- **Support quality reviewer** — works the corrections queue: flagged answers with reasons and free-text corrections.
- **Workspace staff** — read access to the same monitoring data for their project.

## 3. Problems

1. AI features degrade silently after launch; degradation is discovered via complaints, not telemetry.
2. Feedback (ratings, flags) is collected in product UIs but never rolled up per feature, category or window.
3. "The traffic changed" is asserted anecdotally; there is no standard drift statistic or baseline comparison.
4. Corrections from reviewers are lost instead of becoming a tracked queue that drives fixes.

## 4. Functional requirements

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-1 | Accounts & workspaces | Register/login with hashed passwords and token sessions; every domain row is scoped to the caller's project; another project's rows return 404. |
| FR-2 | Feature registry | Features with model tier and description can be listed and created; request/feedback volumes are reported per feature. |
| FR-3 | Traffic log | Requests carry feature, category, model tier, window and timestamp; listing supports window/category/feature filters and returns per-category counts. Categories are validated against the project's category list. |
| FR-4 | Feedback collection | Feedback attaches to a request with a 1–5 rating (validated), thumbs signal, optional flag + reason and free-text correction; invalid ratings return 400; unknown requests return 404. |
| FR-5 | Corrections queue | Flagged feedback is listable on its own; any feedback item can be moved open → reviewed → resolved with its correction preserved. |
| FR-6 | Quality roll-ups | Mean rating, positive rate, flag rate, rating distribution and counts, overall per window and broken down per category and per feature, with window-over-window deltas. |
| FR-7 | Drift monitoring | PSI between baseline and current category distributions with per-category contributions, shares and shifts; the band rule and zero-share smoothing are exactly as documented in the TRD. |
| FR-8 | Calculate endpoints | PSI for arbitrary category-count distributions and quality stats for arbitrary feedback item sets can be computed via API, returning full breakdowns. |
| FR-9 | Snapshots & alerts | A snapshot persists PSI, band and rating shift and stores one alert per crossed threshold; alerts can be listed by status and acknowledged. |
| FR-10 | Reports & notifications | A report can be generated from any snapshot with a summary quoting its PSI, band and largest contribution; seeded notifications are listed and can be marked read. |
| FR-11 | Console | A 10-view SPA (dashboard, traffic, feedback, quality, drift, alerts, corrections, features, reports, settings & help) where every view calls the real API. |

## 5. Engine-behaviour requirements

- ER-1: PSI uses `Σ (cur% − base%) × ln(cur% / base%)`; a share of exactly 0 is replaced by 0.0001, without renormalisation.
- ER-2: Bands are PSI < 0.1 stable, 0.1–0.25 moderate, > 0.25 significant.
- ER-3: Alert thresholds are mean delta ≤ −0.5, positive delta ≤ −0.15, flag delta ≥ +0.15, plus the drift band alerts.
- ER-4: All rates and means are rounded to 4 decimal places; all responses include the underlying counts/shares.
- ER-5: The engine is deterministic and offline: no network calls, no API keys.

## 6. KPIs

- Seeded drift detected: PSI 0.2153 (moderate) with billing identified as the largest contributor (0.1386).
- Seeded quality fall quantified: mean rating −0.85, positive rate −0.3, flag rate +0.2 window over window.
- 4 alerts raised automatically from one snapshot; 8 flagged items queued with corrections.
- Verification: 51 live end-to-end checks pass, including 16 hand-computed expected-output cases.

## 7. Honest scope & backlog

All traffic and feedback shipped with this product is **seeded local data** for a fictional Manchester business (Cobalt Retail). Production backlog, in priority order:

1. **Production log pipeline** — stream real assistant request logs (feature, category, model tier, timestamp) into `traffic_requests` from the hosting platform / log store.
2. **Production feedback pipeline** — wire in-product thumbs/rating/flag widgets and support-ticket outcomes into `feedback`.
3. **Hosted model metadata** — join requests to hosted model APIs (OpenAI, Anthropic, Google, Azure OpenAI) for per-model-tier quality and cost views.
4. **Rolling windows & scheduling** — automatic daily/weekly snapshots instead of two fixed windows.
5. **Alert delivery** — email/Slack/webhook delivery for stored alerts.
6. **Embedding-level drift** — vector-space drift measures alongside category PSI.
