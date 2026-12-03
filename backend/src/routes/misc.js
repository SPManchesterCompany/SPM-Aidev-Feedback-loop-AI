"use strict";
// Dashboard, project profile, reports and notifications.
const { getDb } = require("../db");
const { ok, fail } = require("../utils/respond");
const { requireAuth, requireOwner, myProject } = require("../middleware/auth");
const { requireFields } = require("../middleware/validate");
const { refCode } = require("../utils/tokens");
const { snapshotShape, alertShape, driftFor } = require("../seed");

const reportShape = (r) => ({ id: r.id, projectId: r.project_id, snapshotId: r.snapshot_id,
  reference: r.reference, title: r.title, summary: r.summary, band: r.band,
  createdBy: r.created_by, createdAt: r.created_at });
const projectShape = (p) => ({ id: p.id, name: p.name, slug: p.slug, team: p.team,
  sector: p.sector, location: p.location, createdAt: p.created_at });

module.exports = [
  ["GET", "/api/v1/dashboard", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const drift = driftFor(db, p.id);
    const latestSnapshot = db.prepare("SELECT * FROM drift_snapshots WHERE project_id = ? ORDER BY id DESC LIMIT 1").get(p.id) || null;
    return ok(res, { project: projectShape(p),
      stats: { features: db.prepare("SELECT COUNT(*) AS n FROM features WHERE project_id = ?").get(p.id).n,
        requests: db.prepare("SELECT COUNT(*) AS n FROM traffic_requests WHERE project_id = ?").get(p.id).n,
        feedback: db.prepare("SELECT COUNT(*) AS n FROM feedback WHERE project_id = ?").get(p.id).n,
        flagged: db.prepare("SELECT COUNT(*) AS n FROM feedback WHERE project_id = ? AND flagged = 1").get(p.id).n,
        snapshots: db.prepare("SELECT COUNT(*) AS n FROM drift_snapshots WHERE project_id = ?").get(p.id).n,
        alertsOpen: db.prepare("SELECT COUNT(*) AS n FROM alerts WHERE project_id = ? AND status = 'open'").get(p.id).n },
      quality: drift.quality, drift: { psi: drift.psi, band: drift.band, contributions: drift.contributions },
      latestSnapshot: latestSnapshot ? snapshotShape(latestSnapshot) : null,
      recentAlerts: db.prepare("SELECT * FROM alerts WHERE project_id = ? ORDER BY id DESC LIMIT 5").all(p.id).map(alertShape) });
  }],
  ["GET", "/api/v1/project", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    return ok(res, { project: projectShape(p) });
  }],
  ["PUT", "/api/v1/project", requireOwner, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    db.prepare("UPDATE projects SET name = ?, team = ?, sector = ?, location = ? WHERE id = ?")
      .run(req.body.name || p.name, req.body.team ?? p.team, req.body.sector ?? p.sector, req.body.location ?? p.location, p.id);
    return ok(res, { project: projectShape(db.prepare("SELECT * FROM projects WHERE id = ?").get(p.id)) });
  }],
  ["GET", "/api/v1/reports", requireAuth, async (req, res) => {
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const rows = getDb().prepare("SELECT * FROM reports WHERE project_id = ? ORDER BY id DESC").all(p.id);
    return ok(res, { reports: rows.map(reportShape) });
  }],
  ["POST", "/api/v1/reports", requireAuth, async (req, res) => {
    requireFields(req.body, ["snapshotId"]);
    const p = myProject(req); if (!p) return fail(res, 404, "NO_PROJECT", "No project is attached to this account");
    const db = getDb();
    const s = db.prepare("SELECT * FROM drift_snapshots WHERE id = ? AND project_id = ?").get(Number(req.body.snapshotId), p.id);
    if (!s) return fail(res, 404, "SNAPSHOT_NOT_FOUND", "Drift snapshot not found");
    const drift = driftFor(db, p.id);
    const top = [...drift.contributions].sort((a, b) => b.contribution - a.contribution)[0];
    const summary = "Snapshot " + s.reference + ": PSI " + s.psi + " (" + s.band + " band), rating shift " + s.rating_shift +
      ". Largest PSI contribution: " + top.category + " at " + top.contribution +
      " (share " + top.baselineShare + " -> " + top.currentShare + "). Mean rating " +
      drift.quality.baseline.meanRating + " -> " + drift.quality.current.meanRating +
      ", positive rate delta " + drift.quality.positiveDelta + ", flag rate delta +" + drift.quality.flagDelta + ".";
    const info = db.prepare(`INSERT INTO reports (project_id, snapshot_id, reference, title, summary, band, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(p.id, s.id, refCode("RPT"), req.body.title || ("Drift report — " + s.reference), summary, s.band, req.user.full_name);
    return ok(res, { report: reportShape(db.prepare("SELECT * FROM reports WHERE id = ?").get(info.lastInsertRowid)) }, 201);
  }],
  ["GET", "/api/v1/notifications", requireAuth, async (req, res) =>
    ok(res, { notifications: getDb().prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50").all(req.user.id) })],
  ["PATCH", "/api/v1/notifications/read", requireAuth, async (req, res) => {
    getDb().prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(req.user.id);
    return ok(res, { markedRead: true });
  }],
];
void requireOwner;
