"use strict";
// Features, traffic, feedback, quality roll-ups, drift and alerts — the
// core FeedbackLoop domain. All reads are scoped to the caller's project;
// another project's rows return 404.
const { getDb } = require("../db");
const { ok, fail } = require("../utils/respond");
const { requireAuth, myProject } = require("../middleware/auth");
const { requireFields } = require("../middleware/validate");
const { qualityStats, computePsi } = require("../ai/engine");
const { CATEGORIES } = require("../seed-data");
const { featureShape, requestShape, feedbackShape, feedbackRows, qualityFor, driftFor, createSnapshot, snapshotShape, alertShape } = require("../seed");

function groupStats(rows, keyFn) {
  const groups = {};
  for (const r of rows) {
    const k = keyFn(r);
    (groups[k] = groups[k] || []).push({ rating: r.rating, thumbsUp: !!r.thumbs_up, flagged: !!r.flagged });
  }
  return Object.entries(groups).map(([key, items]) => ({ key, ...qualityStats(items) }));
}

module.exports = [
  // ---- Features ----
  ["GET", "/api/v1/features", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const rows = db.prepare("SELECT * FROM features WHERE project_id = ? ORDER BY id").all(p.id);
    return ok(res, { features: rows.map((f) => ({ ...featureShape(f),
      requestCount: db.prepare("SELECT COUNT(*) AS n FROM traffic_requests WHERE feature_id = ?").get(f.id).n,
      feedbackCount: db.prepare(`SELECT COUNT(*) AS n FROM feedback fb JOIN traffic_requests t ON t.id = fb.request_id WHERE t.feature_id = ?`).get(f.id).n })) });
  }],
  ["POST", "/api/v1/features", requireAuth, async (req, res) => {
    requireFields(req.body, ["name"]);
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const info = db.prepare("INSERT INTO features (project_id, name, model_tier, description) VALUES (?, ?, ?, ?)")
      .run(p.id, req.body.name, req.body.modelTier || "standard", req.body.description || "");
    return ok(res, { feature: featureShape(db.prepare("SELECT * FROM features WHERE id = ?").get(info.lastInsertRowid)) }, 201);
  }],
  // ---- Traffic ----
  ["GET", "/api/v1/traffic", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    let sql = "SELECT * FROM traffic_requests WHERE project_id = ?";
    const args = [p.id];
    if (req.query.window) { sql += " AND window_key = ?"; args.push(req.query.window); }
    if (req.query.category) { sql += " AND category = ?"; args.push(req.query.category); }
    if (req.query.featureId) { sql += " AND feature_id = ?"; args.push(Number(req.query.featureId)); }
    sql += " ORDER BY id";
    const rows = db.prepare(sql).all(...args);
    const byCategory = {};
    for (const r of rows) byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    return ok(res, { requests: rows.map(requestShape), total: rows.length, byCategory });
  }],
  ["POST", "/api/v1/traffic", requireAuth, async (req, res) => {
    requireFields(req.body, ["category", "windowKey"]);
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    if (!CATEGORIES.includes(req.body.category)) return fail(res, 400, "BAD_CATEGORY", "Category must be one of: " + CATEGORIES.join(", "));
    if (!["baseline", "current"].includes(req.body.windowKey)) return fail(res, 400, "BAD_WINDOW", "windowKey must be baseline or current");
    const db = getDb();
    let feature = null;
    if (req.body.featureId) {
      feature = db.prepare("SELECT * FROM features WHERE id = ? AND project_id = ?").get(Number(req.body.featureId), p.id);
      if (!feature) return fail(res, 404, "FEATURE_NOT_FOUND", "Feature not found");
    }
    const n = db.prepare("SELECT COUNT(*) AS n FROM traffic_requests WHERE project_id = ?").get(p.id).n;
    const info = db.prepare(`INSERT INTO traffic_requests (project_id, feature_id, ref, category, model_tier, window_key, requested_at, latency_ms, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'answered')`)
      .run(p.id, feature ? feature.id : null, req.body.ref || ("REQ-X" + String(n + 1).padStart(3, "0")),
        req.body.category, req.body.modelTier || (feature ? feature.model_tier : "standard"),
        req.body.windowKey, req.body.requestedAt || new Date().toISOString().slice(0, 19).replace("T", " "),
        Number(req.body.latencyMs) || 500);
    return ok(res, { request: requestShape(db.prepare("SELECT * FROM traffic_requests WHERE id = ?").get(info.lastInsertRowid)) }, 201);
  }],
  // ---- Feedback ----
  ["GET", "/api/v1/feedback", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    let rows = feedbackRows(getDb(), p.id, req.query.window || null);
    if (req.query.category) rows = rows.filter((r) => r.category === req.query.category);
    if (req.query.flagged === "true") rows = rows.filter((r) => r.flagged === 1);
    if (req.query.status) rows = rows.filter((r) => r.status === req.query.status);
    return ok(res, { feedback: rows.map(feedbackShape), total: rows.length });
  }],
  ["POST", "/api/v1/feedback", requireAuth, async (req, res) => {
    requireFields(req.body, ["requestId", "rating"]);
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(res, 400, "BAD_RATING", "Rating must be an integer 1-5");
    const db = getDb();
    const request = db.prepare("SELECT * FROM traffic_requests WHERE id = ? AND project_id = ?").get(Number(req.body.requestId), p.id);
    if (!request) return fail(res, 404, "REQUEST_NOT_FOUND", "Traffic request not found");
    const thumbsUp = req.body.thumbsUp !== undefined ? (req.body.thumbsUp ? 1 : 0) : (rating >= 4 ? 1 : 0);
    const flagged = req.body.flagged ? 1 : 0;
    const info = db.prepare(`INSERT INTO feedback (project_id, request_id, rating, thumbs_up, flagged, flag_reason, correction, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`)
      .run(p.id, request.id, rating, thumbsUp, flagged, req.body.flagReason || "", req.body.correction || "");
    const row = feedbackRows(db, p.id).find((r) => r.id === Number(info.lastInsertRowid));
    return ok(res, { feedback: feedbackShape(row) }, 201);
  }],
  ["PATCH", "/api/v1/feedback/:id", requireAuth, async (req, res, params) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const row = db.prepare("SELECT * FROM feedback WHERE id = ? AND project_id = ?").get(Number(params.id), p.id);
    if (!row) return fail(res, 404, "FEEDBACK_NOT_FOUND", "Feedback not found");
    const status = req.body.status || row.status;
    if (!["open", "reviewed", "resolved"].includes(status)) return fail(res, 400, "BAD_STATUS", "Status must be open, reviewed or resolved");
    db.prepare("UPDATE feedback SET status = ?, correction = ? WHERE id = ?")
      .run(status, req.body.correction ?? row.correction, row.id);
    const fresh = feedbackRows(db, p.id).find((r) => r.id === row.id);
    return ok(res, { feedback: feedbackShape(fresh) });
  }],
  // ---- Quality ----
  ["GET", "/api/v1/quality", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const comparison = qualityFor(db, p.id);
    const all = feedbackRows(db, p.id);
    return ok(res, { comparison,
      perCategory: groupStats(all, (r) => r.window_key + ":" + r.category).map((g) => {
        const [windowKey, category] = g.key.split(":"); const { key, ...rest } = g; return { windowKey, category, ...rest }; }),
      perFeature: groupStats(all, (r) => r.window_key + ":" + (r.feature_id || "none")).map((g) => {
        const [windowKey, featureId] = g.key.split(":"); const { key, ...rest } = g;
        const f = featureId !== "none" ? db.prepare("SELECT * FROM features WHERE id = ?").get(Number(featureId)) : null;
        return { windowKey, featureId: featureId === "none" ? null : Number(featureId), featureName: f ? f.name : "Unassigned", ...rest }; }) });
  }],
  ["POST", "/api/v1/quality/calculate", requireAuth, async (req, res) => {
    const items = Array.isArray(req.body.items) ? req.body.items : null;
    if (!items || items.length === 0) return fail(res, 400, "BAD_ITEMS", "Provide a non-empty items array of {rating, thumbsUp, flagged}");
    for (const it of items) {
      const r = Number(it.rating);
      if (!Number.isInteger(r) || r < 1 || r > 5) return fail(res, 400, "BAD_RATING", "Every item rating must be an integer 1-5");
    }
    return ok(res, { stats: qualityStats(items.map((it) => ({ rating: Number(it.rating), thumbsUp: !!it.thumbsUp, flagged: !!it.flagged }))) });
  }],
  // ---- Drift ----
  ["GET", "/api/v1/drift", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const drift = driftFor(db, p.id);
    const windows = db.prepare("SELECT * FROM windows WHERE project_id = ? ORDER BY id").all(p.id)
      .map((w) => ({ id: w.id, key: w.key, name: w.name, startsOn: w.starts_on, endsOn: w.ends_on }));
    return ok(res, { drift, windows,
      snapshots: db.prepare("SELECT * FROM drift_snapshots WHERE project_id = ? ORDER BY id DESC").all(p.id).map(snapshotShape) });
  }],
  ["POST", "/api/v1/drift/calculate", requireAuth, async (req, res) => {
    requireFields(req.body, ["baseline", "current"]);
    const clean = (o) => {
      if (!o || typeof o !== "object" || Array.isArray(o)) return null;
      const out = {};
      for (const [k, v] of Object.entries(o)) { const n = Number(v); if (!Number.isFinite(n) || n < 0) return null; out[k] = n; }
      return Object.keys(out).length ? out : null;
    };
    const baseline = clean(req.body.baseline), current = clean(req.body.current);
    if (!baseline || !current) return fail(res, 400, "BAD_DISTRIBUTION", "baseline and current must be objects mapping category to a non-negative count");
    return ok(res, { drift: computePsi(baseline, current) });
  }],
  ["POST", "/api/v1/drift/snapshot", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const { snapshot, drift, raised } = createSnapshot(db, p, req.user.full_name);
    return ok(res, { snapshot: snapshotShape(snapshot), drift, alertsRaised: raised.length, alerts: raised }, 201);
  }],
  // ---- Alerts ----
  ["GET", "/api/v1/alerts", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    let rows = getDb().prepare("SELECT * FROM alerts WHERE project_id = ? ORDER BY id DESC").all(p.id);
    if (req.query.status) rows = rows.filter((r) => r.status === req.query.status);
    return ok(res, { alerts: rows.map(alertShape), total: rows.length,
      openCount: rows.filter((r) => r.status === "open").length });
  }],
  ["PATCH", "/api/v1/alerts/:id/acknowledge", requireAuth, async (req, res, params) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const row = db.prepare("SELECT * FROM alerts WHERE id = ? AND project_id = ?").get(Number(params.id), p.id);
    if (!row) return fail(res, 404, "ALERT_NOT_FOUND", "Alert not found");
    db.prepare("UPDATE alerts SET status = 'acknowledged' WHERE id = ?").run(row.id);
    return ok(res, { alert: alertShape(db.prepare("SELECT * FROM alerts WHERE id = ?").get(row.id)) });
  }],
];
