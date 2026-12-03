# Changelog

All notable changes to **FeedbackLoop** are documented in this file.

This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

---

## [1.0.0] — 2026-11-30

### Added
- Initial public release by **SPManchester Private Limited**
- **Quality roll-ups** — mean rating, positive rate, flag rate per window, feature, and category with window-over-window deltas
- **PSI drift monitoring** — Population Stability Index with per-category contribution breakdowns, zero-share smoothing (ε = 0.0001), and stable/moderate/significant bands
- **Threshold alerts** — automatic stored alerts on `drift_significant`, `drift_moderate`, `rating_drop`, `positive_rate_drop`, `flag_rate_spike`
- **Corrections queue** — flagged feedback with reasons and reviewer free-text corrections, tracked through open → reviewed → resolved lifecycle
- **Multi-workspace auth** — scrypt-hashed passwords, 30-day Bearer token sessions, owner + staff roles, full project-level tenant isolation (cross-project IDs → 404)
- **Reusable calculate endpoints** — PSI for arbitrary distributions (`POST /api/v1/drift/calculate`) and quality stats for arbitrary feedback sets (`POST /api/v1/quality/calculate`)
- **Drift snapshots and reports** — persistent PSI snapshots with auto-generated markdown-style reports
- **10-view SPA console** — Dashboard, Traffic, Feedback, Quality, Drift, Alerts, Corrections, Features, Reports, Settings & Help
- **26 REST API endpoints** + `GET /health`
- **11 SQLite tables** — schema in `database/schema.sql`, mirrored in `backend/src/db.js`
- **51 live end-to-end tests** — including 16 labelled hand-computed expected-output cases (FL-01…FL-16)
- Seeded showcase workspace: **Cobalt Retail** — billing surge story (PSI 0.2153, mean rating 4.15 → 3.30, 4 alerts)
- Zero runtime dependencies — `node:http`, `node:sqlite`, `node:crypto` only
- MIT License — © 2026 SPManchester Private Limited

---

*Maintained by [SPManchester Private Limited](https://www.spmanchester.com) · [info@spmanchester.com](mailto:info@spmanchester.com)*
