"use strict";
// Seeds FeedbackLoop on first start (idempotent): the showcase business
// (Cobalt Retail, Deansgate, Manchester), its owner and staff accounts,
// three assistant features, two monitoring windows, 200 seeded production
// requests (100 per window, counts fixed in seed-data.js), 40 feedback
// items (20 per window, rating lists fixed in seed-data.js), one drift
// snapshot and the alerts the engine raises from it, a summary report and
// notifications. createProject() is also used by registration, so a new
// account gets its own empty monitoring workspace (with the standard
// windows and categories ready).
const { getDb } = require("./db");
const { PRODUCT, PROJECT, CATEGORIES, FEATURES, WINDOWS, BASE_COUNTS, CUR_COUNTS, BASE_RATINGS, CUR_RATINGS, FLAG_REASONS, CORRECTIONS } = require("./seed-data");
const { qualityStats, compareQuality, computePsi, evaluateAlerts } = require("./ai/engine");
const { hashPassword, refCode } = require("./utils/tokens");

function slugify(s) {
  return String(s || "my-project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-project";
}
function uniqueSlug(db, base) {
  let slug = base, n = 2;
  while (db.prepare("SELECT id FROM projects WHERE slug = ?").get(slug)) slug = base + "-" + (n++);
  return slug;
}
function createProject(db, ownerUserId, fields) {
  const info = db.prepare(`INSERT INTO projects (owner_user_id, name, slug, team, sector, location)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(ownerUserId, fields.name, uniqueSlug(db, slugify(fields.slug || fields.name)),
      fields.team || "", fields.sector || "", fields.location || "");
  const projectId = info.lastInsertRowid;
  db.prepare("UPDATE users SET project_id = ? WHERE id = ?").run(projectId, ownerUserId);
  for (const w of WINDOWS)
    db.prepare("INSERT INTO windows (project_id, key, name, starts_on, ends_on) VALUES (?, ?, ?, ?, ?)")
      .run(projectId, w.key, w.name, w.startsOn, w.endsOn);
  return db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
}
function featureShape(f) {
  return { id: f.id, projectId: f.project_id, name: f.name, modelTier: f.model_tier,
    description: f.description, createdAt: f.created_at };
}
function requestShape(r) {
  return { id: r.id, projectId: r.project_id, featureId: r.feature_id, ref: r.ref,
    category: r.category, modelTier: r.model_tier, windowKey: r.window_key,
    requestedAt: r.requested_at, latencyMs: r.latency_ms, status: r.status, createdAt: r.created_at };
}
function feedbackShape(f) {
  return { id: f.id, projectId: f.project_id, requestId: f.request_id,
    requestRef: f.request_ref || "", category: f.category || "", windowKey: f.window_key || "",
    rating: f.rating, thumbsUp: !!f.thumbs_up, flagged: !!f.flagged,
    flagReason: f.flag_reason, correction: f.correction, status: f.status, createdAt: f.created_at };
}
function feedbackRows(db, projectId, windowKey) {
  const sql = `SELECT f.*, t.ref AS request_ref, t.category AS category, t.window_key AS window_key, t.feature_id AS feature_id
    FROM feedback f JOIN traffic_requests t ON t.id = f.request_id
    WHERE f.project_id = ?` + (windowKey ? " AND t.window_key = ?" : "") + " ORDER BY f.id";
  return windowKey ? db.prepare(sql).all(projectId, windowKey) : db.prepare(sql).all(projectId);
}
function itemsOf(rows) {
  return rows.map((r) => ({ rating: r.rating, thumbsUp: !!r.thumbs_up, flagged: !!r.flagged,
    category: r.category, featureId: r.feature_id }));
}
function qualityFor(db, projectId) {
  const base = qualityStats(itemsOf(feedbackRows(db, projectId, "baseline")));
  const cur = qualityStats(itemsOf(feedbackRows(db, projectId, "current")));
  return compareQuality(base, cur);
}
function countsFor(db, projectId, windowKey) {
  const rows = db.prepare(`SELECT category, COUNT(*) AS n FROM traffic_requests
    WHERE project_id = ? AND window_key = ? GROUP BY category`).all(projectId, windowKey);
  const counts = {};
  for (const c of CATEGORIES) counts[c] = 0;
  for (const r of rows) counts[r.category] = r.n;
  return counts;
}
function driftFor(db, projectId) {
  const psi = computePsi(countsFor(db, projectId, "baseline"), countsFor(db, projectId, "current"));
  const q = qualityFor(db, projectId);
  return { ...psi, ratingMeanShift: q.ratingMeanShift, quality: q };
}
// Persist a snapshot plus the alerts the engine raises from it.
function createSnapshot(db, project, createdBy) {
  const drift = driftFor(db, project.id);
  const info = db.prepare(`INSERT INTO drift_snapshots (project_id, reference, baseline_window, current_window, psi, band, rating_shift, created_by)
    VALUES (?, ?, 'baseline', 'current', ?, ?, ?, ?)`)
    .run(project.id, refCode("DRF"), drift.psi, drift.band, drift.ratingMeanShift, createdBy || "");
  const snapshot = db.prepare("SELECT * FROM drift_snapshots WHERE id = ?").get(info.lastInsertRowid);
  const raised = evaluateAlerts({ psi: drift.psi, band: drift.band, meanDelta: drift.quality.meanDelta,
    positiveDelta: drift.quality.positiveDelta, flagDelta: drift.quality.flagDelta });
  const ins = db.prepare(`INSERT INTO alerts (project_id, snapshot_id, type, severity, title, body)
    VALUES (?, ?, ?, ?, ?, ?)`);
  for (const a of raised) ins.run(project.id, snapshot.id, a.type, a.severity, a.title, a.body);
  return { snapshot, drift, raised };
}
function snapshotShape(s) {
  return { id: s.id, projectId: s.project_id, reference: s.reference,
    baselineWindow: s.baseline_window, currentWindow: s.current_window, psi: s.psi,
    band: s.band, ratingShift: s.rating_shift, createdBy: s.created_by, createdAt: s.created_at };
}
function alertShape(a) {
  return { id: a.id, projectId: a.project_id, snapshotId: a.snapshot_id, type: a.type,
    severity: a.severity, title: a.title, body: a.body, status: a.status, createdAt: a.created_at };
}
function seed() {
  const db = getDb();
  if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n > 0) return;
  const owner = db.prepare("INSERT INTO users (full_name, email, role, password_hash) VALUES (?, ?, 'owner', ?)")
    .run(PRODUCT.ownerName, PRODUCT.ownerEmail, hashPassword(PRODUCT.ownerPassword));
  const ownerId = owner.lastInsertRowid;
  const project = createProject(db, ownerId, PROJECT);
  const pid = project.id;
  db.prepare("INSERT INTO users (full_name, email, role, project_id, password_hash) VALUES (?, ?, 'staff', ?, ?)")
    .run(PRODUCT.staffName, PRODUCT.staffEmail, pid, hashPassword(PRODUCT.staffPassword));
  const features = FEATURES.map((f) => {
    const info = db.prepare("INSERT INTO features (project_id, name, model_tier, description) VALUES (?, ?, ?, ?)")
      .run(pid, f.name, f.modelTier, f.description);
    return db.prepare("SELECT * FROM features WHERE id = ?").get(info.lastInsertRowid);
  });
  // Traffic: for each window, walk categories in CATEGORIES order with the
  // fixed per-category counts; timestamps spread deterministically across
  // the window week; feature cycles by global index; latency is a fixed
  // arithmetic pattern (no randomness anywhere in the seed).
  const insReq = db.prepare(`INSERT INTO traffic_requests (project_id, feature_id, ref, category, model_tier, window_key, requested_at, latency_ms, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'answered')`);
  const requestIds = { baseline: [], current: [] };
  for (const win of WINDOWS) {
    const counts = win.key === "baseline" ? BASE_COUNTS : CUR_COUNTS;
    const ratings = win.key === "baseline" ? BASE_RATINGS : CUR_RATINGS;
    let idx = 0;
    const start = new Date(win.startsOn + "T09:00:00Z");
    for (const category of CATEGORIES) {
      for (let i = 0; i < counts[category]; i++, idx++) {
        const feature = features[idx % features.length];
        const when = new Date(start.getTime() + (idx % 7) * 86400000 + (idx % 8) * 3600000);
        const ref = (win.key === "baseline" ? "REQ-B" : "REQ-C") + String(idx + 1).padStart(3, "0");
        const info = insReq.run(pid, feature.id, ref, category, feature.model_tier, win.key,
          when.toISOString().slice(0, 19).replace("T", " "), 420 + ((idx * 37) % 640));
        requestIds[win.key].push({ id: info.lastInsertRowid, category });
      }
    }
    // Feedback: one item for every 5th request (indexes 0,5,...,95) in
    // creation order, rating taken in order from the fixed rating list.
    // thumbs_up = rating >= 4; flagged = rating <= 2 (seed rule, stated in
    // seed-data.js); flagged items carry the category flag reason and a
    // free-text correction.
    const insFb = db.prepare(`INSERT INTO feedback (project_id, request_id, rating, thumbs_up, flagged, flag_reason, correction, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open')`);
    let fbIdx = 0;
    for (let i = 0; i < requestIds[win.key].length; i += 5) {
      const rating = ratings[fbIdx++];
      const entry = requestIds[win.key][i];
      const flagged = rating <= 2 ? 1 : 0;
      insFb.run(pid, entry.id, rating, rating >= 4 ? 1 : 0, flagged,
        flagged ? FLAG_REASONS[entry.category] : "",
        flagged ? CORRECTIONS[entry.category] : "");
    }
    void ratings;
  }
  const { snapshot, drift } = createSnapshot(db, project, PRODUCT.ownerName);
  db.prepare(`INSERT INTO reports (project_id, snapshot_id, reference, title, summary, band, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(pid, snapshot.id, refCode("RPT"), "Drift report — baseline week vs current week",
      "Category PSI is " + drift.psi + " (" + drift.band + " band; billing share rose 0.20 -> 0.40 and contributes " +
      drift.contributions.find((c) => c.category === "billing").contribution + " of the PSI total). Mean rating moved " +
      drift.quality.meanDelta + " (4.15 -> 3.3), positive rate " + drift.quality.positiveDelta +
      ", flag rate +" + drift.quality.flagDelta + ". Four alerts were raised from this snapshot.",
      snapshot.band, PRODUCT.ownerName);
  db.prepare("INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'alert', ?, ?)")
    .run(ownerId, "Drift snapshot " + snapshot.reference + " raised 4 alerts",
      "PSI " + drift.psi + " (moderate) with a billing surge in the current week; mean rating is down 0.85.");
  db.prepare("INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'system', ?, ?)")
    .run(ownerId, "Welcome to FeedbackLoop", "Cobalt Assist traffic for the baseline and current weeks is ready to review.");
}
module.exports = { seed, createProject, slugify, featureShape, requestShape, feedbackShape, feedbackRows, qualityFor, driftFor, createSnapshot, snapshotShape, alertShape, countsFor };
