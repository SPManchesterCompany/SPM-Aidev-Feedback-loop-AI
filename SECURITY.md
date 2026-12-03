# Security Policy

**FeedbackLoop** is an open-source project maintained by **[SPManchester Private Limited](https://www.spmanchester.com)**.

We take security seriously and appreciate responsible disclosure from the community.

---

## Supported Versions

| Version | Supported |
|---------|-----------|
| `1.x` (current `main`) | ✅ Active |
| Older forks/branches | ❌ Not supported |

---

## Reporting a Vulnerability

**Please do NOT open a public GitHub issue for security vulnerabilities.**

Publicly disclosing a vulnerability before a fix is available puts all users at risk. Instead, follow this responsible disclosure process:

### Step 1 — Email Us Privately

Send a detailed report to:

📧 **[info@spmanchester.com](mailto:info@spmanchester.com)**

**Subject line:** `[SECURITY] FeedbackLoop — <brief description>`

### Step 2 — Include in Your Report

Please provide as much of the following as possible:

- **Description** of the vulnerability and its potential impact
- **Affected component** (e.g., `backend/src/middleware/auth.js`, API endpoint)
- **Steps to reproduce** — a minimal proof of concept is very helpful
- **Node.js version** and OS you tested on
- **Your suggested fix** (optional but appreciated)

### Step 3 — What to Expect

| Timeline | Action |
|----------|--------|
| **Within 2 business days** | Acknowledgement of receipt |
| **Within 7 business days** | Preliminary assessment and severity classification |
| **Within 30 days** | Fix released (or timeline communicated if more complex) |
| **After fix is released** | Credit given in `CHANGELOG.md` (if you wish to be named) |

We ask that you **do not disclose the vulnerability publicly** until we have released a fix and given users reasonable time to update.

---

## Scope

### In Scope
- Authentication and session management (`backend/src/middleware/auth.js`, `backend/src/routes/auth.js`)
- Owner-scoping / tenant isolation (cross-project data leakage)
- Input validation bypasses leading to unexpected server behaviour
- SQL injection or query manipulation in `backend/src/db.js`
- Token generation weaknesses (`backend/src/utils/tokens.js`)
- Path traversal in static file serving (`backend/src/utils/respond.js`)

### Out of Scope
- Vulnerabilities in the **seeded demo data** (Cobalt Retail is a fictional showcase)
- Issues that require the attacker to already have owner-level credentials
- Denial-of-service via overwhelming legitimate traffic (this is a local/self-hosted tool)
- Security of your own deployment infrastructure

---

## Security Design Notes

This project is designed with the following security properties:

- **Passwords** are hashed with **scrypt** and per-user salts (`node:crypto`)
- **Sessions** use cryptographically random tokens and expire after 30 days
- **Tenant isolation**: every domain query filters by `project_id`; cross-project IDs return 404, never the wrong project's data
- **Zero external dependencies**: no third-party packages means no supply-chain risk from npm
- **No network calls**: the engine is fully offline; no data leaves the server

---

## Contact

- **Security Email:** [info@spmanchester.com](mailto:info@spmanchester.com)
- **Website:** [spmanchester.com](https://www.spmanchester.com)
- **Maintainer:** SPManchester Private Limited, Manchester, UK
