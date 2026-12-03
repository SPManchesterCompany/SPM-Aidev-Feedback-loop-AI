## Description

> Briefly describe what this PR does and why.

Closes #<!-- issue number -->

---

## Type of Change

- [ ] 🐛 Bug fix (non-breaking change that fixes an issue)
- [ ] ✨ New feature (non-breaking change that adds functionality)
- [ ] 💥 Breaking change (fix or feature that would cause existing behaviour to change)
- [ ] 📝 Documentation update
- [ ] 🧪 Test improvement
- [ ] ♻️ Refactor (no behaviour change)

---

## Changes Made

> List the key changes in this PR.

- `backend/src/…` — 
- `tests/run-tests.js` — 
- `docs/API.md` — 

---

## Testing Evidence

```bash
node tests/run-tests.js
```

```
51 passed, 0 failed   ← (paste your actual output)
```

```bash
cd backend && npm run check
```

```
(all files pass)
```

---

## Checklist

- [ ] My branch is up to date with `main`
- [ ] All 51 tests pass: `51 passed, 0 failed`
- [ ] `npm run check` passes on all JS files
- [ ] No new runtime dependencies introduced
- [ ] Engine remains deterministic and offline (no network calls)
- [ ] `docs/API.md` updated if endpoint behaviour changed
- [ ] `CHANGELOG.md` entry added under `[Unreleased]`
- [ ] Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/)
- [ ] I have read the [Contributing Guide](../CONTRIBUTING.md)

---

## Additional Notes

> Anything else reviewers should know.
