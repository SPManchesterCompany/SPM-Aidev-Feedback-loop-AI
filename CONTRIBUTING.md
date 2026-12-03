# Contributing to FeedbackLoop

Thank you for your interest in contributing to **FeedbackLoop** — a production AI feedback & drift monitoring platform built and maintained by **[SPManchester Private Limited](https://www.spmanchester.com)**.

We welcome all contributions: bug fixes, feature enhancements, documentation improvements, and test coverage expansions.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [How to Contribute](#how-to-contribute)
- [Branch Naming](#branch-naming)
- [Commit Conventions](#commit-conventions)
- [Pull Request Guidelines](#pull-request-guidelines)
- [Issue Reporting](#issue-reporting)
- [Development Setup](#development-setup)
- [Testing Requirements](#testing-requirements)
- [Contact](#contact)

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md). Please read it before contributing.

---

## Getting Started

1. **Fork** the repository on GitHub
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/spm-aidev-feedbackloop.git
   cd spm-aidev-feedbackloop
   ```
3. **Add the upstream remote:**
   ```bash
   git remote add upstream https://github.com/serviceprovidermanchester/spm-aidev-feedbackloop.git
   ```
4. **Keep your fork in sync:**
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

---

## How to Contribute

### Reporting Bugs
- Search existing [issues](https://github.com/serviceprovidermanchester/spm-aidev-feedbackloop/issues) first
- If not found, open a **Bug Report** using the issue template
- Include: Node.js version, OS, reproduction steps, expected vs actual behaviour

### Suggesting Features
- Open a **Feature Request** issue with a clear problem statement and proposed solution
- Align with the project's zero-dependency philosophy (no new runtime dependencies without prior discussion)

### Submitting Code
1. Create a branch from `main` (see [Branch Naming](#branch-naming))
2. Make your changes
3. Ensure all 51 tests still pass: `node tests/run-tests.js`
4. Run syntax check: `cd backend && npm run check`
5. Open a Pull Request

---

## Branch Naming

Use the format: `type/short-description`

| Type | Use for |
|------|---------|
| `feat/` | New features |
| `fix/` | Bug fixes |
| `docs/` | Documentation only |
| `test/` | Test additions or fixes |
| `refactor/` | Code restructuring, no behaviour change |
| `chore/` | Build scripts, CI, tooling |

**Examples:**
```
feat/rolling-window-scheduler
fix/psi-smoothing-edge-case
docs/api-endpoint-examples
```

---

## Commit Conventions

This project follows [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short summary>

<optional body>

<optional footer>
```

**Types:** `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `perf`

**Examples:**
```
feat(engine): add rolling-window PSI computation
fix(drift): handle zero-share smoothing for new categories
docs(api): add curl examples for /drift/calculate
test: add FL-17 hand fixture for three-category PSI
chore: update .gitignore for SQLite temp files
```

**Rules:**
- Use the **imperative mood** in the summary: "add" not "added" or "adds"
- Keep the summary under **72 characters**
- Reference issue numbers in the footer: `Fixes #42`

---

## Pull Request Guidelines

- **One concern per PR** — keep PRs focused; split unrelated changes
- **Fill in the PR template** completely — description, testing evidence, checklist
- **All tests must pass** — `51 passed, 0 failed` before requesting review
- **No new runtime dependencies** — this is a zero-dependency project; discuss first in an issue if you believe an exception is warranted
- **Respect the architecture** — the engine must remain deterministic and offline
- **Update docs** if you change API behaviour, add endpoints, or change algorithm behaviour
- PRs are reviewed by SPManchester maintainers within **5 business days**

---

## Issue Reporting

When filing a bug, include:

```
**Node.js version:** node --version
**OS:** e.g. Ubuntu 24.04 / Windows 11 / macOS 15
**Steps to reproduce:**
1. …
2. …
**Expected behaviour:** …
**Actual behaviour:** …
**Test output:** (paste node tests/run-tests.js output)
```

---

## Development Setup

```bash
# Node.js >= 22.5.0 required
node --version

# Start the server (auto-seeds on first run)
node backend/src/server.js

# Syntax check all JS files
cd backend && npm run check

# Run the full test suite (fresh temp DB each run)
node tests/run-tests.js
```

No package installation step is needed — this project has **zero runtime dependencies**.

---

## Testing Requirements

- All contributions must maintain **51 passed, 0 failed**
- If you add a new engine behaviour, add a corresponding **labelled expected-output case** (FL-N+1) with hand-computed expected values written as literals — never copied from engine output
- The test suite boots a real server against a fresh temporary SQLite database; keep tests integration-level (HTTP), not unit-level

---

## Contact

- **Maintainer:** SPManchester Private Limited
- **Website:** [spmanchester.com](https://www.spmanchester.com)
- **Email:** [info@spmanchester.com](mailto:info@spmanchester.com)
- **Security issues:** See [SECURITY.md](./SECURITY.md) — do not open public issues for vulnerabilities

---

*Thank you for helping make FeedbackLoop better. Every contribution is valued.*
