# FeedbackLoop — Database

SQLite database accessed through Node's built-in `node:sqlite` module — no external driver. Zero runtime dependencies.

**Maintained by [SPManchester Private Limited](https://www.spmanchester.com)**

---

## Schema

`schema.sql` documents all 11 tables. The same DDL is mirrored in `backend/src/db.js` so the server creates and migrates the database automatically on first start.

| Table | Purpose |
|-------|---------|
| `users` | Accounts: name, unique email, role (owner/staff), scrypt-hashed password |
| `sessions` | Bearer tokens with 30-day expiry |
| `projects` | Monitoring workspace: name, slug, team, sector, location |
| `features` | Monitored AI surfaces: name, model tier, description |
| `windows` | Monitoring windows: key (baseline/current), name, start/end dates |
| `traffic_requests` | Production request log: feature, category, model tier, window, timestamp, latency, status |
| `feedback` | Per-request feedback: 1–5 rating, thumbs, flag + reason, correction, status |
| `drift_snapshots` | Persisted drift results: PSI, band, rating shift |
| `alerts` | Stored threshold alerts: type, severity, title, body, status |
| `reports` | Snapshot reports: reference, title, summary, band |
| `notifications` | Per-user notifications with read flag |

Every domain row is scoped by `project_id`; reads for another project's rows return 404.

---

## Seed Data

`seed.sql` summarises the seeded dataset. The executable seed lives in `backend/src/seed.js` + `backend/src/seed-data.js` and runs idempotently on server start.

**Seeded showcase:** Cobalt Retail — a fictional Manchester retailer on Deansgate whose support assistant suffers a billing-query surge: billing share 0.20 → 0.40, PSI 0.2153 (moderate), mean rating 4.15 → 3.3, 4 alerts raised.

---

## Database Path

Default location: `backend/data/feedbackloop.sqlite`

Override with the `DB_PATH` environment variable:

```bash
DB_PATH=/custom/path/feedbackloop.sqlite node backend/src/server.js
```

The test harness uses a fresh temporary database per run (cleaned up afterwards).

---

*Part of the [SPManchester AI Development Portfolio Series](https://github.com/serviceprovidermanchester)*
