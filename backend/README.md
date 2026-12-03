# FeedbackLoop — Backend

Zero-dependency Node.js backend (`node:http`, `node:sqlite`, `node:crypto` only) plus the feedback & drift engine in `src/ai/engine.js` and the static web console it serves from `../../web`.

**Maintained by [SPManchester Private Limited](https://www.spmanchester.com)**

---

## Quick Start

```bash
# From the repository root
node backend/src/server.js

# Or from this directory
npm start
```

```
FeedbackLoop listening on http://0.0.0.0:4000
Console: http://0.0.0.0:4000/ — Health: GET /health
```

**Seeded sign-in:** `owner@cobaltretail.co.uk` / `Owner2026!`

---

## Commands

| Command | Description |
|---------|-------------|
| `npm start` | Start the server (auto-seeds on first run) |
| `npm run check` | Syntax-check all JS source files |
| `node ../../tests/run-tests.js` | Run the full 51-test suite (from repo root: `node tests/run-tests.js`) |

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | HTTP server port |
| `HOST` | `0.0.0.0` | Bind address |
| `DB_PATH` | `backend/data/feedbackloop.sqlite` | SQLite database path |

---

## Layout

```
src/
├── ai/
│   └── engine.js          # Quality stats, PSI drift, alert rules — fully deterministic
├── middleware/
│   ├── auth.js            # Bearer token → session → user → project
│   ├── errors.js          # Centralised error handling
│   └── validate.js        # Required-field validation
├── routes/
│   ├── auth.js            # POST/GET /api/v1/auth/*
│   ├── feedback.js        # Features, traffic, feedback, quality, drift, alerts
│   └── misc.js            # Dashboard, project, reports, notifications
├── utils/
│   ├── respond.js         # JSON responses & static file serving
│   └── tokens.js          # scrypt password hashing & token generation
├── app.js                 # Router, /health, body parsing, static serving
├── db.js                  # SQLite schema (11 tables), auto-migrate on start
├── seed.js                # Cobalt Retail showcase workspace seeder (idempotent)
├── seed-data.js           # Fixture data: requests, feedback, corrections
└── server.js              # node:http bootstrap
```

---

*Part of the [SPManchester AI Development Portfolio Series](https://github.com/serviceprovidermanchester)*
