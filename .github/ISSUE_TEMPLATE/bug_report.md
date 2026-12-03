---
name: Bug Report
about: Report a reproducible bug in FeedbackLoop
title: "[BUG] "
labels: bug
assignees: ''
---

## Bug Description

A clear and concise description of the bug.

## Steps to Reproduce

1. Start server with `node backend/src/server.js`
2. Make request: `curl …`
3. See error: `…`

## Expected Behaviour

What you expected to happen.

## Actual Behaviour

What actually happened. Include the full error message or unexpected response.

## Test Suite Output

```
node tests/run-tests.js
```

Paste the output here.

## Environment

| Field | Value |
|-------|-------|
| Node.js version | `node --version` |
| OS | e.g. Ubuntu 24.04 / Windows 11 / macOS 15 |
| Affected file/endpoint | e.g. `POST /api/v1/drift/snapshot` |

## Additional Context

Any other context, screenshots, or reproduction scripts.
