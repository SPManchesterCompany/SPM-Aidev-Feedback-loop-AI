# FeedbackLoop — API Reference

**Base URL:** `http://localhost:4000`  
**API prefix:** `/api/v1`  
**Auth:** Bearer token in `Authorization` header (obtained from `/api/v1/auth/login`)

---

## Authentication

All endpoints except `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, and `GET /health` require a valid Bearer token.

```
Authorization: Bearer <token>
```

Tokens expire after **30 days**. Cross-project resource access returns `404 NOT_FOUND`.

---

## Standard Response Envelope

```json
{ "data": { … } }          // 200 / 201 success
{ "error": { "code": "…", "message": "…" } }  // 4xx / 5xx error
```

---

## GET /health

Returns service health and seeded dataset counts. No authentication required.

**Response 200:**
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

---

## Auth Endpoints

### POST /api/v1/auth/register

Register a new owner account (creates a new monitoring workspace).

**Body:**
```json
{
  "name": "Amara Khan",
  "email": "amara@example.com",
  "password": "SecurePass2026!"
}
```

**Response 201:**
```json
{ "data": { "token": "…", "user": { "id": 2, "name": "Amara Khan", "email": "amara@example.com", "role": "owner" } } }
```

---

### POST /api/v1/auth/login

Authenticate and obtain a Bearer token.

**Body:**
```json
{ "email": "owner@cobaltretail.co.uk", "password": "Owner2026!" }
```

**Response 200:**
```json
{ "data": { "token": "…", "user": { … } } }
```

**Errors:** `401 INVALID_CREDENTIALS`

---

### POST /api/v1/auth/logout

Invalidate the current session token.

**Response 200:**
```json
{ "data": { "signedOut": true } }
```

---

### GET /api/v1/auth/me

Return the authenticated user's profile.

**Response 200:**
```json
{ "data": { "user": { "id": 1, "name": "Amara Khan", "email": "owner@cobaltretail.co.uk", "role": "owner" } } }
```

---

### PUT /api/v1/auth/me

Update the authenticated user's name or email.

**Body:**
```json
{ "name": "Amara Khan (Updated)" }
```

**Response 200:**
```json
{ "data": { "user": { … } } }
```

---

## Features

### GET /api/v1/features

List all monitored AI features in the workspace, with request and feedback counts.

**Response 200:**
```json
{
  "data": {
    "features": [
      { "id": 1, "name": "Support Chat", "modelTier": "tier-m", "requestCount": 68, "feedbackCount": 14 }
    ]
  }
}
```

---

### POST /api/v1/features

Register a new AI feature.

**Body:**
```json
{ "name": "Returns Helper", "modelTier": "tier-s", "description": "Returns and refund queries" }
```

**Response 201:**
```json
{ "data": { "feature": { "id": 4, … } } }
```

---

## Traffic

### GET /api/v1/traffic

Retrieve production request log with per-category counts.

**Query params:**
| Param | Type | Description |
|-------|------|-------------|
| `window` | string | Filter by window key: `baseline` or `current` |
| `category` | string | Filter by category name |
| `featureId` | number | Filter by feature ID |

**Response 200:**
```json
{
  "data": {
    "total": 100,
    "byCategory": { "billing": 40, "delivery": 20, "account": 15, "product": 15, "other": 10 },
    "requests": [ … ]
  }
}
```

---

### POST /api/v1/traffic

Log a production request.

**Body:**
```json
{
  "featureId": 1,
  "category": "billing",
  "modelTier": "tier-m",
  "windowKey": "current",
  "latencyMs": 320,
  "status": "success"
}
```

**Errors:** `400 INVALID_CATEGORY` if category not in project's category list.

---

## Feedback

### GET /api/v1/feedback

Retrieve feedback items with optional filters.

**Query params:**
| Param | Type | Description |
|-------|------|-------------|
| `window` | string | `baseline` or `current` |
| `category` | string | Category name |
| `flagged` | boolean | `true` to return only flagged items |
| `status` | string | Correction status: `open`, `reviewed`, `resolved` |

**Response 200:**
```json
{
  "data": {
    "total": 8,
    "feedback": [
      { "id": 5, "rating": 2, "thumbsUp": false, "flagged": true, "flagReason": "Wrong answer", "correction": "…", "status": "open" }
    ]
  }
}
```

---

### POST /api/v1/feedback

Submit feedback for a production request.

**Body:**
```json
{
  "requestId": 42,
  "rating": 2,
  "thumbsUp": false,
  "flagged": true,
  "flagReason": "Incorrect billing information",
  "correction": "The correct cancellation window is 14 days."
}
```

**Errors:** `400 INVALID_RATING` (must be 1–5), `404 REQUEST_NOT_FOUND`

---

### PATCH /api/v1/feedback/:id

Update the correction status of a feedback item.

**Body:**
```json
{ "status": "resolved" }
```

Valid transitions: `open` → `reviewed` → `resolved`

---

## Quality

### GET /api/v1/quality

Return quality roll-ups for the workspace — overall, per window, per category, and per feature — with window-over-window deltas.

**Response 200 (excerpt):**
```json
{
  "data": {
    "comparison": {
      "baseline": { "meanRating": 4.15, "positiveRate": 0.8, "flagRate": 0.1, "count": 20 },
      "current":  { "meanRating": 3.3,  "positiveRate": 0.5, "flagRate": 0.3, "count": 20 },
      "deltas":   { "meanRating": -0.85, "positiveRate": -0.3, "flagRate": 0.2 }
    }
  }
}
```

---

### POST /api/v1/quality/calculate

Compute quality stats for an arbitrary set of feedback items. No data is persisted.

**Body:**
```json
{
  "items": [
    { "rating": 5, "thumbsUp": true,  "flagged": false },
    { "rating": 2, "thumbsUp": false, "flagged": true  }
  ]
}
```

**Errors:** `400 INVALID_RATING` if any rating is outside 1–5.

---

## Drift

### GET /api/v1/drift

Return the latest PSI drift calculation between baseline and current windows with per-category contributions.

**Response 200 (excerpt):**
```json
{
  "data": {
    "psi": 0.2153,
    "band": "moderate",
    "categories": {
      "billing": { "baseCount": 20, "curCount": 40, "baseShare": 0.2, "curShare": 0.4, "contribution": 0.1386 }
    }
  }
}
```

---

### POST /api/v1/drift/calculate

Compute PSI for arbitrary category distributions. No data is persisted.

**Body:**
```json
{
  "baseline": { "A": 50, "B": 50 },
  "current":  { "A": 25, "B": 75 }
}
```

**Response 200:**
```json
{ "data": { "psi": 0.2747, "band": "significant", "categories": { … } } }
```

**Errors:** `400 NEGATIVE_COUNT` if any count is negative.

---

### POST /api/v1/drift/snapshot

Persist the current PSI calculation and automatically generate threshold alerts.

**Response 201:**
```json
{
  "data": {
    "snapshot": { "id": 2, "psi": 0.2153, "band": "moderate", "ratingMeanShift": -0.85 },
    "alertsRaised": 4
  }
}
```

---

## Alerts

### GET /api/v1/alerts

List stored threshold alerts.

**Query params:**
| Param | Type | Description |
|-------|------|-------------|
| `status` | string | `open` or `acknowledged` |

**Response 200:**
```json
{
  "data": {
    "alerts": [
      { "id": 1, "type": "rating_drop", "severity": "high", "title": "Mean rating dropped 0.85 points", "status": "open" }
    ]
  }
}
```

---

### PATCH /api/v1/alerts/:id/acknowledge

Acknowledge an alert.

**Response 200:**
```json
{ "data": { "alert": { "id": 1, "status": "acknowledged" } } }
```

**Errors:** `404 NOT_FOUND` for cross-project alert IDs.

---

## Dashboard

### GET /api/v1/dashboard

Return summary statistics for the workspace.

**Response 200:**
```json
{
  "data": {
    "stats": {
      "features": 3, "requests": 200, "feedback": 40,
      "flagged": 8, "snapshots": 1, "alertsOpen": 4
    },
    "recentAlerts": [ … ],
    "recentFeedback": [ … ]
  }
}
```

---

## Project

### GET /api/v1/project

Return the workspace project profile.

### PUT /api/v1/project

Update the project profile (name, team, sector, location).

---

## Reports

### GET /api/v1/reports

List all drift reports.

### POST /api/v1/reports

Generate a report from a snapshot.

**Body:**
```json
{ "snapshotId": 1 }
```

**Response 201:**
```json
{
  "data": {
    "report": {
      "id": 2, "reference": "RPT-2026-002", "band": "moderate",
      "summary": "PSI 0.2153 (moderate). Billing is the largest contributor (0.1386)."
    }
  }
}
```

---

## Notifications

### GET /api/v1/notifications

List per-user notifications.

### PATCH /api/v1/notifications/read

Mark all notifications as read.

**Response 200:**
```json
{ "data": { "markedRead": true } }
```

---

## Error Codes

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `BAD_JSON` | Request body is not valid JSON |
| 400 | `MISSING_FIELDS` | Required fields absent |
| 400 | `INVALID_RATING` | Rating outside 1–5 |
| 400 | `INVALID_CATEGORY` | Category not in project's category list |
| 400 | `NEGATIVE_COUNT` | Negative count in drift calculate |
| 401 | `UNAUTHORIZED` | Missing or invalid Bearer token |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 404 | `NOT_FOUND` | Resource not found or cross-project access attempt |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

---

*Maintained by [SPManchester Private Limited](https://www.spmanchester.com) · [info@spmanchester.com](mailto:info@spmanchester.com)*
