# FeedbackLoop — Technical Requirements Document

## 1. Architecture (zero → high level)

**Level 0 — one process.** A single Node.js process serves both the JSON API and the web console. It uses only built-in modules (`node:http`, `node:sqlite`, `node:crypto`); there are no external dependencies and no network calls.

**Level 1 — layers.**

- `backend/src/server.js` — HTTP server bootstrap (PORT env, default 4000).
- `backend/src/app.js` — explicit router over `[method, pattern, ...handlers]` declarations, `GET /health`, JSON body parsing, static serving of `web/`.
- `backend/src/routes/` — `auth.js` (accounts/sessions), `feedback.js` (features, traffic, feedback, quality, drift, alerts), `misc.js` (dashboard, project, reports, notifications).
- `backend/src/ai/engine.js` — the monitoring engine: pure, deterministic functions (below).
- `backend/src/db.js` — SQLite schema (mirrors `database/schema.sql`); `backend/src/seed.js` + `seed-data.js` — the seeded workspace and shared quality/drift/snapshot execution used by both seed and routes.
- `backend/src/middleware/` — token auth (`requireAuth`, `requireOwner`), error handling, required-field validation. `backend/src/utils/` — JSON responses/static serving, password hashing (scrypt) and token/reference generation.
- `web/` — hash-routed SPA; each of the 10 views fetches the real API.

**Level 2 — request flow.** Browser → `app.js` router → auth middleware (Bearer token → session → user → project) → route handler → engine functions over SQLite rows → JSON `{ data: … }`. Owner scoping: every domain query filters by the caller's `project_id`; cross-project ids return 404.

**Level 3 — production seam.** In a production engagement, ingestion pipelines write production request logs and feedback into `traffic_requests` / `feedback` (same columns the seed writes), and hosted-model metadata (OpenAI, Anthropic, Google, Azure OpenAI) joins on model tier. The engine and API are unchanged by that swap; see the PRD backlog.

## 2. Algorithms (exactly as implemented)

Engine: `backend/src/ai/engine.js`.

**Quality stats** — for items `{rating, thumbsUp, flagged}`:
`meanRating = Σrating / n` · `positiveRate = thumbsUpCount / n` · `flagRate = flaggedCount / n` (each 0 when n = 0), plus `ratingDistribution` (counts per star 1–5), `ratingSum`, and both counts. The engine uses the stored thumbs/flag values; the seed rule (thumbs-up = rating ≥ 4, flagged = rating ≤ 2) is a property of the seeded dataset only. All outputs rounded to 4 dp (`round4`).

**Window comparison** — deltas are current − baseline for mean, positive rate and flag rate; `ratingMeanShift` is the mean delta.

**Category distribution** — share = category count / window total, rounded to 4 dp.

**PSI** — for each category in either window, with baseline share `b` and current share `u`:
smoothing replaces any share that is exactly 0 with `PSI_EPSILON = 0.0001` (shares are **not** renormalised; non-zero shares are untouched), then
`contribution = (u′ − b′) × ln(u′ / b′)` and `PSI = Σ contribution`, rounded to 4 dp. Responses include per-category counts, raw shares, smoothed shares, share shift and contribution.

**Bands** — PSI < 0.1 `stable` · 0.1 ≤ PSI ≤ 0.25 `moderate` · PSI > 0.25 `significant`.

**Alerts (`evaluateAlerts`)** — band significant → `drift_significant` (high); band moderate → `drift_moderate` (medium); meanDelta ≤ −0.5 → `rating_drop` (high); positiveDelta ≤ −0.15 → `positive_rate_drop` (medium); flagDelta ≥ +0.15 → `flag_rate_spike` (medium).

**Worked seeded example.** Baseline counts 20/25/25/20/10 and current counts 40/20/15/15/10 (of 100 each) give shares 0.20/0.25/0.25/0.20/0.10 → 0.40/0.20/0.15/0.15/0.10 and PSI = 0.1386 + 0.0112 + 0.0511 + 0.0144 + 0 = **0.2153 (moderate)**. Seeded feedback (fixed rating lists in `seed-data.js`) gives baseline mean 83/20 = 4.15 and current mean 66/20 = 3.3.

## 3. Data model (11 tables)

| Table | Purpose / key columns |
|---|---|
| `users` | Accounts: name, unique email, role (owner/staff), project link, scrypt password hash |
| `sessions` | Bearer tokens with expiry |
| `projects` | Monitoring workspace: name, slug, team, sector, location |
| `features` | Monitored assistant surfaces: name, model tier, description (project-scoped) |
| `windows` | Monitoring windows: key (baseline/current), name, start/end dates |
| `traffic_requests` | Production request log: feature, ref, category, model tier, window, timestamp, latency, status |
| `feedback` | Feedback per request: rating, thumbs_up, flagged, flag reason, correction, status |
| `drift_snapshots` | Persisted drift results: reference, windows, psi, band, rating shift |
| `alerts` | Stored alerts: snapshot link, type, severity, title, body, status |
| `reports` | Snapshot reports: reference, title, summary, band |
| `notifications` | Per-user notifications with read flag |

DDL lives in `database/schema.sql`, mirrored in `backend/src/db.js`.

## 4. Endpoint inventory (26 + health)

Auth: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `PUT /api/v1/auth/me`.
Features: `GET /api/v1/features`, `POST /api/v1/features`.
Traffic: `GET /api/v1/traffic` (filters: `window`, `category`, `featureId`), `POST /api/v1/traffic`.
Feedback: `GET /api/v1/feedback` (filters: `window`, `category`, `flagged`, `status`), `POST /api/v1/feedback`, `PATCH /api/v1/feedback/:id`.
Quality: `GET /api/v1/quality`, `POST /api/v1/quality/calculate`.
Drift: `GET /api/v1/drift`, `POST /api/v1/drift/calculate`, `POST /api/v1/drift/snapshot`.
Alerts: `GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge`.
Misc: `GET /api/v1/dashboard`, `GET /api/v1/project`, `PUT /api/v1/project`, `GET /api/v1/reports`, `POST /api/v1/reports`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read`.
Plus `GET /health` (service, project/request/feedback/alert counts).

## 5. File inventory (40 files)

- Root (5): `README.md`, `PRD.md`, `TRD.md`, `VERIFICATION.md`, `PROJECT-DETAILS.md`
- Backend (16): `backend/README.md`, `backend/package.json`, `backend/src/server.js`, `backend/src/app.js`, `backend/src/db.js`, `backend/src/seed.js`, `backend/src/seed-data.js`, `backend/src/ai/engine.js`, `backend/src/middleware/auth.js`, `backend/src/middleware/errors.js`, `backend/src/middleware/validate.js`, `backend/src/routes/auth.js`, `backend/src/routes/feedback.js`, `backend/src/routes/misc.js`, `backend/src/utils/respond.js`, `backend/src/utils/tokens.js`
- Database (3): `database/README.md`, `database/schema.sql`, `database/seed.sql`
- Web (3): `web/index.html`, `web/app.js`, `web/styles.css`
- Tests (1): `tests/run-tests.js`
- Preview (2): `preview/make_screenshots.py`, `preview/shot-config.json`
- Screenshots (10): `screenshots/01-dashboard.png` … `screenshots/10-settings-help.png` (one per view, 1440×900)

## 6. Testing approach

`tests/run-tests.js` boots the real server on a fresh temporary SQLite database (unique temp dir per run, cleaned up afterwards) and runs 51 HTTP checks: seeded-workspace exact values, auth and owner-scoping (404s), validation (400s), writes (features, traffic, feedback, snapshots, reports, alert acknowledgement), and 16 labelled expected-output cases (FL-01…FL-16) whose expected PSI contributions, band outcomes and rating fractions are written in the test file as hand-computed literals/fractions, independent of the engine code. `node --check` passes on every JS file.

## 7. Production notes

- Passwords are scrypt-hashed with per-user salts; sessions expire after 30 days.
- The DB path is overridable with `DB_PATH`; the server creates and migrates on first start and seeds idempotently.
- All seeded data is fictional and local; production log/feedback ingestion and hosted-model integrations are the PRD backlog, not included behaviour.
