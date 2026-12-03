"use strict";
/* Live end-to-end tests for FeedbackLoop. Starts the real server against a
   FRESH temporary database and exercises the product over HTTP: accounts,
   the seeded Cobalt Retail workspace with exact expected values, and
   labelled expected-output cases (FL-01…) whose values are computed by
   hand from the fixtures — e.g. the seeded category distributions
   (baseline 20/25/25/20/10 vs current 40/20/15/15/10 of 100) give
   PSI = 0.2*ln2 - 0.05*ln0.8 - 0.10*ln0.6 - 0.05*ln0.75 = 0.2153, and the
   two-category fixture 50/50 vs 25/75 gives PSI = 0.2747. Expected values
   are written as literals/fractions here, never copied from engine output.
   Run: node tests/run-tests.js — non-zero exit on failure. */
const { spawn } = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const PORT = 4548;
const BASE = "http://127.0.0.1:" + PORT;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "feedbackloop-test-"));
const DB = path.join(tmp, "test.sqlite");
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log("PASS  " + name + (detail ? " - " + detail : "")); }
  else { failed++; console.log("FAIL  " + name + (detail ? " - " + detail : "")); }
}
async function req(method, p, token, body) {
  const res = await fetch(BASE + p, { method, headers: { "Content-Type": "application/json",
    ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const near = (a, b) => Math.abs(Number(a) - b) < 0.00011;
(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "..", "backend", "src", "server.js")],
    { env: { ...process.env, PORT: String(PORT), DB_PATH: DB }, stdio: "pipe" });
  let up = false;
  for (let i = 0; i < 50 && !up; i++) { try { const r = await fetch(BASE + "/health"); up = r.ok; } catch { await sleep(200); } }
  if (!up) { console.log("FAIL  server did not start"); process.exit(1); }
  try {
    // ---- Seeded showcase workspace: exact expected values ----
    const health = await req("GET", "/health");
    check("health reports 1 project, 200 requests, 40 feedback, 4 alerts",
      health.json.data.projectsLoaded === 1 && health.json.data.requestsLoaded === 200 &&
      health.json.data.feedbackLoaded === 40 && health.json.data.alertsLoaded === 4,
      "requests=" + health.json.data.requestsLoaded + ", feedback=" + health.json.data.feedbackLoaded);
    const login = await req("POST", "/api/v1/auth/login", null, { email: "owner@cobaltretail.co.uk", password: "Owner2026!" });
    check("seeded owner can sign in", login.status === 200, "owner@cobaltretail.co.uk");
    const T = login.json.data.token;
    check("wrong password rejected", (await req("POST", "/api/v1/auth/login", null, { email: "owner@cobaltretail.co.uk", password: "nope" })).status === 401, "HTTP 401");
    check("quality needs sign-in", (await req("GET", "/api/v1/quality")).status === 401, "HTTP 401");
    const dash = (await req("GET", "/api/v1/dashboard", T)).json.data;
    check("dashboard stats: 3 features, 200 requests, 40 feedback, 8 flagged, 1 snapshot, 4 open alerts",
      dash.stats.features === 3 && dash.stats.requests === 200 && dash.stats.feedback === 40 &&
      dash.stats.flagged === 8 && dash.stats.snapshots === 1 && dash.stats.alertsOpen === 4,
      JSON.stringify(dash.stats));
    const proj = (await req("GET", "/api/v1/project", T)).json.data.project;
    check("project profile is the Cobalt Retail AI Team in Deansgate",
      proj.team === "Cobalt Retail AI Team" && proj.location === "Deansgate, Manchester", proj.team + " · " + proj.location);
    const features = (await req("GET", "/api/v1/features", T)).json.data.features;
    check("three assistant features are seeded with request counts 68/66/66",
      features.length === 3 && features[0].requestCount === 68 && features[1].requestCount === 66 && features[2].requestCount === 66,
      features.map((f) => f.requestCount).join("/"));
    const baseTraffic = (await req("GET", "/api/v1/traffic?window=baseline", T)).json.data;
    check("baseline traffic is 100 requests split 20/25/25/20/10 by category",
      baseTraffic.total === 100 && baseTraffic.byCategory.billing === 20 && baseTraffic.byCategory.delivery === 25 &&
      baseTraffic.byCategory.account === 25 && baseTraffic.byCategory.product === 20 && baseTraffic.byCategory.other === 10,
      JSON.stringify(baseTraffic.byCategory));
    const curTraffic = (await req("GET", "/api/v1/traffic?window=current", T)).json.data;
    check("current traffic is 100 requests with the billing surge to 40",
      curTraffic.total === 100 && curTraffic.byCategory.billing === 40 && curTraffic.byCategory.delivery === 20 &&
      curTraffic.byCategory.account === 15 && curTraffic.byCategory.product === 15 && curTraffic.byCategory.other === 10,
      JSON.stringify(curTraffic.byCategory));
    const baseFb = (await req("GET", "/api/v1/feedback?window=baseline", T)).json.data;
    const curFb = (await req("GET", "/api/v1/feedback?window=current", T)).json.data;
    check("feedback holds 20 items per window (40 total)",
      baseFb.total === 20 && curFb.total === 20, "baseline=" + baseFb.total + ", current=" + curFb.total);
    const flagged = (await req("GET", "/api/v1/feedback?flagged=true", T)).json.data;
    check("flagged queue holds 8 items, each with a reason and a correction",
      flagged.total === 8 && flagged.feedback.every((f) => f.flagReason && f.correction),
      "flagged=" + flagged.total);

    // ---- Labelled expected-output cases ----
    const quality = (await req("GET", "/api/v1/quality", T)).json.data.comparison;
    check("FL-01 seeded baseline quality: mean 83/20 = 4.15, positive 16/20 = 0.8, flag 2/20 = 0.1",
      quality.baseline.meanRating === 83 / 20 && quality.baseline.positiveRate === 0.8 && quality.baseline.flagRate === 0.1,
      "mean=" + quality.baseline.meanRating + ", positive=" + quality.baseline.positiveRate + ", flag=" + quality.baseline.flagRate);
    check("FL-02 seeded current quality: mean 66/20 = 3.3, positive 10/20 = 0.5, flag 6/20 = 0.3",
      quality.current.meanRating === 66 / 20 && quality.current.positiveRate === 0.5 && quality.current.flagRate === 0.3,
      "mean=" + quality.current.meanRating + ", positive=" + quality.current.positiveRate + ", flag=" + quality.current.flagRate);
    check("FL-03 seeded deltas: mean -0.85, positive -0.3, flag +0.2",
      quality.meanDelta === -0.85 && quality.positiveDelta === -0.3 && quality.flagDelta === 0.2,
      "meanDelta=" + quality.meanDelta + ", positiveDelta=" + quality.positiveDelta + ", flagDelta=" + quality.flagDelta);
    check("FL-04 baseline rating distribution is ten 5s, six 4s, two 3s, one 2, one 1",
      quality.baseline.ratingDistribution["5"] === 10 && quality.baseline.ratingDistribution["4"] === 6 &&
      quality.baseline.ratingDistribution["3"] === 2 && quality.baseline.ratingDistribution["2"] === 1 && quality.baseline.ratingDistribution["1"] === 1,
      JSON.stringify(quality.baseline.ratingDistribution));
    const driftRes = (await req("GET", "/api/v1/drift", T)).json.data;
    const drift = driftRes.drift;
    check("FL-05 seeded PSI = 0.2*ln2 - 0.05*ln0.8 - 0.10*ln0.6 - 0.05*ln0.75 = 0.2153, band moderate",
      near(drift.psi, 0.2153) && drift.band === "moderate", "psi=" + drift.psi + ", band=" + drift.band);
    const billing = drift.contributions.find((c) => c.category === "billing");
    check("FL-06 billing contributes 0.2*ln2 = 0.1386 of the seeded PSI and its share rose 0.20 -> 0.40",
      near(billing.contribution, 0.1386) && billing.baselineShare === 0.2 && billing.currentShare === 0.4 && billing.shareShift === 0.2,
      "contribution=" + billing.contribution);
    check("FL-07 seeded rating-mean shift equals the mean delta -0.85",
      drift.ratingMeanShift === -0.85, "shift=" + drift.ratingMeanShift);
    const psi1 = (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: 50, b: 50 }, current: { a: 25, b: 75 } })).json.data.drift;
    check("FL-08 hand fixture PSI: 50/50 vs 25/75 gives 0.25*ln2-inverse terms totalling 0.2747, band significant",
      near(psi1.psi, 0.2747) && psi1.band === "significant", "psi=" + psi1.psi + ", band=" + psi1.band);
    check("FL-09 hand fixture contributions: a = 0.1733, b = 0.1014",
      near(psi1.contributions[0].contribution, 0.1733) && near(psi1.contributions[1].contribution, 0.1014),
      psi1.contributions.map((c) => c.contribution).join(","));
    const psiSame = (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: 30, b: 70 }, current: { a: 60, b: 140 } })).json.data.drift;
    check("FL-10 identical distributions (30/70 vs 60/140, same shares) give PSI exactly 0, band stable",
      psiSame.psi === 0 && psiSame.band === "stable", "psi=" + psiSame.psi);
    const psi3 = (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: 80, b: 20 }, current: { a: 70, b: 30 } })).json.data.drift;
    check("FL-11 hand fixture PSI: 80/20 vs 70/30 gives 0.0134 + 0.0405 = 0.0539, band stable",
      near(psi3.psi, 0.0539) && psi3.band === "stable", "psi=" + psi3.psi);
    const psiZero = (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: 100, b: 0 }, current: { a: 50, b: 50 } })).json.data.drift;
    const bRow = psiZero.contributions.find((c) => c.category === "b");
    check("FL-12 zero-share smoothing: b baseline share 0 is replaced by epsilon 0.0001 and PSI = 4.6043, band significant",
      psiZero.epsilon === 0.0001 && bRow.baselineSmoothed === 0.0001 && near(psiZero.psi, 4.6043) && psiZero.band === "significant",
      "psi=" + psiZero.psi + ", smoothed=" + bRow.baselineSmoothed);
    const q1 = (await req("POST", "/api/v1/quality/calculate", T, { items: [
      { rating: 5, thumbsUp: true, flagged: false }, { rating: 4, thumbsUp: true, flagged: false },
      { rating: 3, thumbsUp: false, flagged: false }, { rating: 5, thumbsUp: true, flagged: false },
      { rating: 1, thumbsUp: false, flagged: true }] })).json.data.stats;
    check("FL-13 quality fixture: ratings 5,4,3,5,1 give mean 18/5 = 3.6, positive 3/5 = 0.6, flag 1/5 = 0.2",
      q1.meanRating === 3.6 && q1.positiveRate === 0.6 && q1.flagRate === 0.2 && q1.ratingSum === 18,
      "mean=" + q1.meanRating + ", positive=" + q1.positiveRate + ", flag=" + q1.flagRate);
    const q2 = (await req("POST", "/api/v1/quality/calculate", T, { items: [
      { rating: 5, thumbsUp: true, flagged: false }, { rating: 5, thumbsUp: true, flagged: false },
      { rating: 5, thumbsUp: true, flagged: false }, { rating: 5, thumbsUp: true, flagged: false }] })).json.data.stats;
    check("FL-14 quality fixture: four 5-star items give mean 5, positive 1, flag 0",
      q2.meanRating === 5 && q2.positiveRate === 1 && q2.flagRate === 0, "mean=" + q2.meanRating);
    const q3 = (await req("POST", "/api/v1/quality/calculate", T, { items: [
      { rating: 1, thumbsUp: false, flagged: true }, { rating: 2, thumbsUp: false, flagged: true },
      { rating: 3, thumbsUp: false, flagged: false }, { rating: 4, thumbsUp: true, flagged: false }] })).json.data.stats;
    check("FL-15 quality fixture: ratings 1,2,3,4 give mean 10/4 = 2.5, positive 1/4 = 0.25, flag 2/4 = 0.5",
      q3.meanRating === 2.5 && q3.positiveRate === 0.25 && q3.flagRate === 0.5,
      "mean=" + q3.meanRating + ", positive=" + q3.positiveRate + ", flag=" + q3.flagRate);
    const psiSmall = (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: 50, b: 50 }, current: { a: 40, b: 60 } })).json.data.drift;
    check("FL-16 hand fixture PSI: 50/50 vs 40/60 gives 0.0223 + 0.0182 = 0.0405, band stable (below the 0.1 moderate threshold)",
      near(psiSmall.psi, 0.0405) && psiSmall.band === "stable", "psi=" + psiSmall.psi);

    // ---- Alerts, snapshots, reports ----
    const alerts = (await req("GET", "/api/v1/alerts", T)).json.data;
    const types = alerts.alerts.map((a) => a.type).sort().join(",");
    check("seeded snapshot raised exactly the 4 expected alerts (drift_moderate, flag_rate_spike, positive_rate_drop, rating_drop)",
      alerts.total === 4 && alerts.openCount === 4 && types === "drift_moderate,flag_rate_spike,positive_rate_drop,rating_drop", types);
    const ratingAlert = alerts.alerts.find((a) => a.type === "rating_drop");
    check("rating_drop alert is high severity", ratingAlert.severity === "high", ratingAlert.severity);
    const ack = await req("PATCH", "/api/v1/alerts/" + ratingAlert.id + "/acknowledge", T, {});
    check("acknowledging an alert sets its status to acknowledged",
      ack.status === 200 && ack.json.data.alert.status === "acknowledged", "HTTP " + ack.status);
    const snap = await req("POST", "/api/v1/drift/snapshot", T, {});
    check("a new drift snapshot recomputes PSI 0.2153 and raises 4 fresh alerts",
      snap.status === 201 && near(snap.json.data.snapshot.psi, 0.2153) && snap.json.data.alertsRaised === 4,
      "psi=" + (snap.json.data.snapshot && snap.json.data.snapshot.psi) + ", raised=" + snap.json.data.alertsRaised);
    const rep = await req("POST", "/api/v1/reports", T, { snapshotId: snap.json.data.snapshot.id });
    check("report from a snapshot is created with 201 and carries the moderate band",
      rep.status === 201 && rep.json.data.report.band === "moderate", "HTTP " + rep.status);
    const reports = (await req("GET", "/api/v1/reports", T)).json.data.reports;
    check("reports list holds the seeded report plus the new one", reports.length >= 2, "count=" + reports.length);

    // ---- Writes ----
    const newFeature = await req("POST", "/api/v1/features", T, { name: "Cobalt Assist — Store Hours", modelTier: "economy", description: "Store opening-hours surface." });
    check("creating a feature returns 201", newFeature.status === 201 && newFeature.json.data.feature.name.includes("Store Hours"), "HTTP " + newFeature.status);
    const newReq = await req("POST", "/api/v1/traffic", T, { category: "billing", windowKey: "current", featureId: newFeature.json.data.feature.id });
    check("logging a traffic request returns 201 with the billing category",
      newReq.status === 201 && newReq.json.data.request.category === "billing", "HTTP " + newReq.status);
    check("bad category is rejected with 400",
      (await req("POST", "/api/v1/traffic", T, { category: "weather", windowKey: "current" })).status === 400, "HTTP 400");
    const newFb = await req("POST", "/api/v1/feedback", T, { requestId: newReq.json.data.request.id, rating: 2, flagged: true, flagReason: "incorrect_answer — wrong opening time", correction: "Correction: the Deansgate store closes at 20:00 on Sundays." });
    check("posting feedback returns 201, flagged, with thumbs down derived from rating 2",
      newFb.status === 201 && newFb.json.data.feedback.flagged === true && newFb.json.data.feedback.thumbsUp === false, "HTTP " + newFb.status);
    check("rating outside 1-5 is rejected with 400",
      (await req("POST", "/api/v1/feedback", T, { requestId: newReq.json.data.request.id, rating: 9 })).status === 400, "HTTP 400");
    check("feedback for a missing request returns 404",
      (await req("POST", "/api/v1/feedback", T, { requestId: 99999, rating: 3 })).status === 404, "HTTP 404");
    const resolved = await req("PATCH", "/api/v1/feedback/" + newFb.json.data.feedback.id, T, { status: "resolved" });
    check("a correction can be marked resolved",
      resolved.status === 200 && resolved.json.data.feedback.status === "resolved", "HTTP " + resolved.status);
    check("drift calculate rejects a negative count with 400",
      (await req("POST", "/api/v1/drift/calculate", T, { baseline: { a: -1 }, current: { a: 1 } })).status === 400, "HTTP 400");
    check("quality calculate rejects rating 7 with 400",
      (await req("POST", "/api/v1/quality/calculate", T, { items: [{ rating: 7, thumbsUp: true, flagged: false }] })).status === 400, "HTTP 400");

    // ---- Owner scoping: a second account sees none of this data ----
    const reg = await req("POST", "/api/v1/auth/register", null,
      { fullName: "Second Owner", email: "second@example.co.uk", password: "Second2026!", projectName: "Second Workspace" });
    check("a second owner can register", reg.status === 201, "HTTP " + reg.status);
    const T2 = reg.json.data.token;
    const otherTraffic = (await req("GET", "/api/v1/traffic", T2)).json.data;
    const otherAlerts = (await req("GET", "/api/v1/alerts", T2)).json.data;
    check("second workspace starts empty (0 requests, 0 alerts)",
      otherTraffic.total === 0 && otherAlerts.total === 0, "requests=" + otherTraffic.total);
    check("second owner cannot add feedback to the first workspace's request (404)",
      (await req("POST", "/api/v1/feedback", T2, { requestId: newReq.json.data.request.id, rating: 5 })).status === 404, "HTTP 404");
    check("second owner cannot acknowledge the first workspace's alert (404)",
      (await req("PATCH", "/api/v1/alerts/" + ratingAlert.id + "/acknowledge", T2, {})).status === 404, "HTTP 404");

    // ---- Profile, notifications, project, logout ----
    const upd = await req("PUT", "/api/v1/project", T, { sector: "Retail customer support & AI monitoring" });
    check("owner can update the project profile", upd.status === 200 && upd.json.data.project.sector.includes("AI monitoring"), "HTTP " + upd.status);
    const notes = (await req("GET", "/api/v1/notifications", T)).json.data.notifications;
    check("seeded notifications are present", notes.length >= 2, "count=" + notes.length);
    check("marking notifications read succeeds",
      (await req("PATCH", "/api/v1/notifications/read", T)).json.data.markedRead === true, "markedRead=true");
    const me = (await req("GET", "/api/v1/auth/me", T)).json.data.user;
    check("signed-in profile is Amara Khan", me.fullName === "Amara Khan" && me.role === "owner", me.fullName);
    check("logout succeeds", (await req("POST", "/api/v1/auth/logout", T)).json.data.signedOut === true, "signedOut=true");
  } catch (err) {
    failed++; console.log("FAIL  unexpected error - " + (err && err.stack || err));
  } finally {
    server.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})();
