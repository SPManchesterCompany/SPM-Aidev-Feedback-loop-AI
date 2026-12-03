<div align="center">

# 🔄 FeedbackLoop

### Production AI Feedback & Drift Monitor for Engineering Teams

**Catch quality degradation before your users do.**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.5.0-brightgreen?logo=node.js&logoColor=white)](https://nodejs.org/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-blue?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero%20Runtime-orange)](./backend/package.json)
[![Tests](https://img.shields.io/badge/Tests-51%20Passing-brightgreen)](./tests/run-tests.js)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-blueviolet)](./CONTRIBUTING.md)
[![Built by SPManchester](https://img.shields.io/badge/Built%20by-SPManchester%20Private%20Limited-0057A8)](https://www.spmanchester.com)

<br/>

> **Part of the SPManchester AI Development Portfolio Series — Product 10 of 10**

<br/>

**[🌐 Website](https://www.spmanchester.com) · [📋 API Docs](./docs/API.md) · [🔬 Technical Design](./TRD.md) · [📐 Requirements](./PRD.md) · [✅ Verification](./VERIFICATION.md)**

</div>

---

## 🚀 Overview

**FeedbackLoop** is an open-source, production-grade **AI feedback collection and drift monitoring platform** built for engineering and product teams running AI-powered features in production.

AI features rarely fail loudly — **they drift silently**. A pricing change doubles billing queries. Answers get worse for the new traffic mix. Users downvote. Nobody notices until complaints arrive through another channel.

FeedbackLoop gives your AI team **one place** where:
- Production requests, ratings, flags, and corrections accumulate
- Quality is compared **window over window** with concrete statistics
- Category drift is measured with the **Population Stability Index (PSI)** — a standard financial-risk metric, not a gut feeling
- Threshold alerts fire automatically — without waiting for user complaints

> Built with zero external runtime dependencies: `node:http`, `node:sqlite`, and `node:crypto` only. No API keys required. Runs entirely offline.

---

## 🖥️ Screenshots

| Dashboard | Traffic | Feedback | Quality |
|:---------:|:-------:|:--------:|:-------:|
| ![Dashboard](./screenshots/01-dashboard.png) | ![Traffic](./screenshots/02-traffic.png) | ![Feedback](./screenshots/03-feedback.png) | ![Quality](./screenshots/04-quality.png) |

| Drift | Alerts | Corrections | Features |
|:-----:|:------:|:-----------:|:--------:|
| ![Drift](./screenshots/05-drift.png) | ![Alerts](./screenshots/06-alerts.png) | ![Corrections](./screenshots/07-corrections.png) | ![Features](./screenshots/08-features.png) |

| Reports | Settings & Help |
|:-------:|:---------------:|
| ![Reports](./screenshots/09-reports.png) | ![Settings](./screenshots/10-settings-help.png) |

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| 📊 **Quality Roll-ups** | Mean rating, positive rate, and flag rate per window, feature, and category — with the full counts behind every figure |
| 📉 **PSI Drift Detection** | Population Stability Index with per-category contribution breakdowns — billing named as the driver, not buried in an aggregate |
| 🔔 **Threshold Alerts** | Automatic stored alerts on drift, rating drops, positive-rate falls, and flag-rate spikes |
| ✏️ **Corrections Queue** | Flagged answers with reasons and reviewer free-text corrections, tracked through open → reviewed → resolved |
| 🔐 **Multi-Workspace Auth** | Token-authenticated workspaces with owner + staff roles; cross-project rows return 404 |
| 🧮 **Reusable Calculate Endpoints** | Compute PSI and quality stats for arbitrary distributions via API — not just the seeded data |
| 📋 **Snapshot Reports** | Persistent drift snapshots with auto-generated reports quoting PSI, band, and largest contributor |
| 🖥️ **10-View Web Console** | A fully-wired single-page app: Dashboard, Traffic, Feedback, Quality, Drift, Alerts, Corrections, Features, Reports, Settings |
| 🔬 **Hand-Verified Results** | 51 live end-to-end tests including 16 labelled expected-output cases with hand-computed PSI and rating figures |

---

## 🏗️ Architecture

```mermaid
flowchart TD
    Browser["🌐 Browser\nSPA — 10 Views\nHash Routing + Fetch"]

    subgraph Backend["Backend — Node.js (Zero Dependencies)"]
        Server["server.js\nnode:http · PORT env"]
        App["app.js\nRouter · /health · Static"]

        subgraph Routes["Routes"]
            Auth["auth.js\nAccounts & Sessions"]
            Feedback["feedback.js\nFeatures · Traffic · Feedback\nQuality · Drift · Alerts"]
            Misc["misc.js\nDashboard · Project\nReports · Notifications"]
        end

        subgraph Engine["AI Engine"]
            E["engine.js\nQuality Stats · PSI\nBands · Alert Rules"]
        end

        subgraph Data["Persistence"]
            DB["db.js\nSQLite Schema — 11 Tables"]
            Seed["seed.js + seed-data.js\nCobalt Retail Showcase"]
        end

        subgraph Middleware["Middleware"]
            MW["auth · errors · validate"]
        end
    end

    Browser -->|"REST API + Static"| Server
    Server --> App
    App --> Auth & Feedback & Misc
    Auth & Feedback & Misc --> E
    E --> DB
    DB --> Seed
    App --> MW
```

**Request flow:** Browser → Router → Auth Middleware (Bearer token → session → user → project) → Route Handler → Engine Functions over SQLite rows → `{ data: … }` JSON response.

**Owner scoping:** every domain query filters by the caller's `project_id`; cross-project IDs return 404.

---

## 🧠 How the Engine Works

The core logic lives in `backend/src/ai/engine.js` and is **fully deterministic** — no randomness, no external calls:

### Quality Roll-ups
For any set of feedback items:
- `meanRating = Σ ratings / n`
- `positiveRate = thumbs-up items / n`
- `flagRate = flagged items / n`
- Full 1–5 rating distribution with the counts behind every rate
- Produced **overall, per window, per category, and per feature** — with window-over-window deltas

### Drift — Population Stability Index (PSI)

$$PSI = \sum_{i} (u_i - b_i) \times \ln\left(\frac{u_i}{b_i}\right)$$

- **Smoothing (stated exactly):** any share that is exactly `0` is replaced by `0.0001` before the sum; shares are *not* renormalised afterwards; non-zero shares are untouched
- Every response carries the per-category contribution breakdown

### Drift Bands

| PSI Range | Band |
|-----------|------|
| `< 0.10` | 🟢 **Stable** |
| `0.10 – 0.25` | 🟡 **Moderate** |
| `> 0.25` | 🔴 **Significant** |

### Alert Thresholds

| Condition | Type | Severity |
|-----------|------|----------|
| PSI > 0.25 | `drift_significant` | High |
| 0.10 ≤ PSI ≤ 0.25 | `drift_moderate` | Medium |
| Mean rating delta ≤ −0.5 | `rating_drop` | High |
| Positive rate delta ≤ −0.15 | `positive_rate_drop` | Medium |
| Flag rate delta ≥ +0.15 | `flag_rate_spike` | Medium |

### Seeded Showcase Results (Cobalt Retail)

| Metric | Baseline | Current | Delta |
|--------|----------|---------|-------|
| Billing share | 20% | 40% | +20% |
| PSI | — | **0.2153** (Moderate) | — |
| Mean rating | 4.15 | 3.30 | **−0.85** |
| Positive rate | 0.80 | 0.50 | −0.30 |
| Flag rate | 0.10 | 0.30 | +0.20 |
| Alerts raised | — | **4** | — |

---

## 🗄️ Data Model

**11 SQLite tables** — all domain rows scoped by `project_id`:

| Table | Purpose |
|-------|---------|
| `users` | Accounts: name, unique email, role (owner/staff), scrypt-hashed password |
| `sessions` | Bearer tokens with 30-day expiry |
| `projects` | Monitoring workspace: name, slug, team, sector, location |
| `features` | Monitored AI surfaces: name, model tier, description |
| `windows` | Monitoring windows: key (baseline/current), name, start/end dates |
| `traffic_requests` | Production request log: feature, category, model tier, window, timestamp |
| `feedback` | Per-request feedback: 1–5 rating, thumbs, flag + reason, correction, status |
| `drift_snapshots` | Persisted drift results: PSI, band, rating shift |
| `alerts` | Stored threshold alerts: type, severity, title, body, status |
| `reports` | Snapshot reports: reference, title, summary, band |
| `notifications` | Per-user notifications with read flag |

---

## 📡 API Reference

**26 endpoints + `GET /health`** — full documentation in [`docs/API.md`](./docs/API.md).

| Area | Method | Endpoint |
|------|--------|----------|
| **Health** | GET | `/health` |
| **Auth** | POST | `/api/v1/auth/register` |
| | POST | `/api/v1/auth/login` |
| | POST | `/api/v1/auth/logout` |
| | GET | `/api/v1/auth/me` |
| | PUT | `/api/v1/auth/me` |
| **Features** | GET | `/api/v1/features` |
| | POST | `/api/v1/features` |
| **Traffic** | GET | `/api/v1/traffic` |
| | POST | `/api/v1/traffic` |
| **Feedback** | GET | `/api/v1/feedback` |
| | POST | `/api/v1/feedback` |
| | PATCH | `/api/v1/feedback/:id` |
| **Quality** | GET | `/api/v1/quality` |
| | POST | `/api/v1/quality/calculate` |
| **Drift** | GET | `/api/v1/drift` |
| | POST | `/api/v1/drift/calculate` |
| | POST | `/api/v1/drift/snapshot` |
| **Alerts** | GET | `/api/v1/alerts` |
| | PATCH | `/api/v1/alerts/:id/acknowledge` |
| **Dashboard** | GET | `/api/v1/dashboard` |
| **Project** | GET | `/api/v1/project` |
| | PUT | `/api/v1/project` |
| **Reports** | GET | `/api/v1/reports` |
| | POST | `/api/v1/reports` |
| **Notifications** | GET | `/api/v1/notifications` |
| | PATCH | `/api/v1/notifications/read` |

---

## ⚡ Quick Start

### Prerequisites

- **Node.js ≥ 22.5.0** (uses built-in `node:sqlite` — no external driver needed)
- No other runtime dependencies

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/serviceprovidermanchester/spm-aidev-feedbackloop.git
cd spm-aidev-feedbackloop

# 2. (Optional) Copy environment template
cp .env.example .env
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | HTTP server port |
| `HOST` | `0.0.0.0` | Bind address |
| `DB_PATH` | `backend/data/feedbackloop.sqlite` | SQLite database path |

### Run

```bash
# Start the server (seeds the showcase workspace on first run)
node backend/src/server.js

# Or using the npm script from the backend directory
cd backend && npm start
```

```
FeedbackLoop listening on http://0.0.0.0:4000
Console: http://0.0.0.0:4000/ — Health: GET /health
```

### Access

| Resource | URL |
|----------|-----|
| 🖥️ Web Console | http://localhost:4000/ |
| ❤️ Health Check | http://localhost:4000/health |
| 🔑 Seeded Sign-in | `owner@cobaltretail.co.uk` / `Owner2026!` |

---

## 🧪 Usage Examples

### Health Check

```bash
curl http://localhost:4000/health
```

```json
{
  "data": {
    "service": "feedbackloop",
    "status": "healthy",
    "projectsLoaded": 1,
    "requestsLoaded": 200,
    "feedbackLoaded": 40,
    "alertsLoaded": 4,
    "time": "2026-11-30T12:00:00.000Z"
  }
}
```

### Authenticate

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@cobaltretail.co.uk","password":"Owner2026!"}'
```

### Check Drift

```bash
curl http://localhost:4000/api/v1/drift \
  -H "Authorization: Bearer YOUR_TOKEN"
```

```json
{
  "data": {
    "psi": 0.2153,
    "band": "moderate",
    "categories": {
      "billing": { "contribution": 0.1386, "baseShare": 0.2, "curShare": 0.4 }
    }
  }
}
```

### Calculate PSI for Arbitrary Distributions

```bash
curl -X POST http://localhost:4000/api/v1/drift/calculate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "baseline": {"A": 50, "B": 50},
    "current":  {"A": 25, "B": 75}
  }'
```

```json
{
  "data": { "psi": 0.2747, "band": "significant" }
}
```

---

## 🧪 Running Tests

```bash
node tests/run-tests.js
```

The test suite boots the **real server** against a **fresh temporary SQLite database** and runs 51 HTTP checks:

- Seeded workspace exact values (PSI, rating means, category counts)
- Auth and owner-scoping (404 cross-project isolation)
- Input validation (400 on bad ratings, bad categories, negative counts)
- Write operations (features, traffic, feedback, snapshots, reports, acknowledgements)
- **16 labelled expected-output cases (FL-01…FL-16)** — PSI contributions, band outcomes, and rating fractions written as hand-computed literals, independent of engine code

```
51 passed, 0 failed
```

---

## 🗂️ Repository Structure

```
spm-aidev-feedbackloop/
├── backend/
│   ├── src/
│   │   ├── ai/
│   │   │   └── engine.js          # Quality stats, PSI drift, alert rules
│   │   ├── middleware/
│   │   │   ├── auth.js            # Bearer token → session → user → project
│   │   │   ├── errors.js          # Centralised error handling
│   │   │   └── validate.js        # Required-field validation
│   │   ├── routes/
│   │   │   ├── auth.js            # Accounts & sessions
│   │   │   ├── feedback.js        # Features, traffic, feedback, quality, drift, alerts
│   │   │   └── misc.js            # Dashboard, project, reports, notifications
│   │   ├── utils/
│   │   │   ├── respond.js         # JSON responses & static serving
│   │   │   └── tokens.js          # Password hashing (scrypt) & token generation
│   │   ├── app.js                 # Router, /health, body parsing, static serving
│   │   ├── db.js                  # SQLite schema (11 tables)
│   │   ├── seed.js                # Seeded Cobalt Retail showcase workspace
│   │   ├── seed-data.js           # Fixture data: requests, feedback, corrections
│   │   └── server.js              # HTTP server bootstrap
│   ├── package.json
│   └── README.md
├── database/
│   ├── schema.sql                 # DDL for all 11 tables
│   ├── seed.sql                   # Seeded dataset summary
│   └── README.md
├── docs/
│   └── API.md                     # Full endpoint reference
├── preview/
│   ├── make_screenshots.py        # PIL screenshot renderer (1440×900)
│   └── shot-config.json           # Screenshot configuration
├── screenshots/                   # 10 views, 1440×900 PNGs
│   ├── 01-dashboard.png
│   └── … (10 total)
├── tests/
│   └── run-tests.js               # 51 live end-to-end tests
├── web/
│   ├── app.js                     # SPA — 10 views, hash routing
│   ├── index.html                 # Entry point
│   └── styles.css                 # Console stylesheet
├── .env.example                   # Environment variable template
├── .gitignore
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE                        # MIT — © 2026 SPManchester Private Limited
├── PRD.md                         # Product Requirements Document
├── README.md                      # This file
├── SECURITY.md
├── TRD.md                         # Technical Requirements Document
└── VERIFICATION.md                # Live test evidence & artefact counts
```

---

## 🗺️ Roadmap

| Priority | Item | Status |
|----------|------|--------|
| P1 | **Production log pipeline** — stream real assistant request logs into `traffic_requests` from hosting platforms / log stores | 📋 Backlog |
| P1 | **Production feedback pipeline** — wire in-product thumbs/rating/flag widgets into `feedback` | 📋 Backlog |
| P2 | **Hosted model metadata** — join requests to OpenAI, Anthropic, Google, Azure OpenAI for per-tier cost/quality views | 📋 Backlog |
| P2 | **Rolling windows & scheduling** — automatic daily/weekly snapshots instead of two fixed windows | 📋 Backlog |
| P3 | **Alert delivery** — email, Slack, and webhook delivery for stored alerts | 📋 Backlog |
| P3 | **Embedding-level drift** — vector-space drift measures alongside category PSI | 📋 Backlog |

> See [`PRD.md §7`](./PRD.md) for the full honest scope and backlog with rationale.

---

## 🤝 Contributing

Contributions are welcome! Please read our **[Contributing Guide](./CONTRIBUTING.md)** before opening a pull request.

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat: add rolling window scheduler`
4. Push and open a Pull Request

> See [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) for community standards.

---

## 🔒 Security

Found a vulnerability? Please **do not** open a public issue. Follow our responsible disclosure process in [`SECURITY.md`](./SECURITY.md) or email **[info@spmanchester.com](mailto:info@spmanchester.com)**.

---

## 📄 License

This project is licensed under the **MIT License** — see the [`LICENSE`](./LICENSE) file for details.

```
Copyright (c) 2026 SPManchester Private Limited
```

---

## 👤 Author

**Sayed Mudassar Akbar**  
Founder & Lead Engineer, SPManchester Private Limited

---

<div align="center">

## 🏢 About SPManchester Private Limited

**SPManchester Private Limited** is a Manchester-based software engineering company delivering enterprise-grade web, mobile, AI, and digital solutions for businesses across the UK and beyond.

FeedbackLoop is **Product 10 of 10** in our **AI Development Portfolio Series** — a complete set of open-source developer/engineering-facing AI tools: prompt engineering, RAG retrieval, model evaluation, vector search, tokenisation, agent workflows, data annotation, safety filtering, intelligent routing, and production drift monitoring.

| 🌐 Website | 📧 Contact | 💼 Portfolio |
|:-----------:|:----------:|:-----------:|
| [spmanchester.com](https://www.spmanchester.com) | [info@spmanchester.com](mailto:info@spmanchester.com) | [AI Dev Series on GitHub](https://github.com/serviceprovidermanchester) |

> **Built with ❤️ in Manchester by [SPManchester Private Limited](https://www.spmanchester.com)**

</div>
