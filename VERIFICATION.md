# FeedbackLoop — Verification

## Method

- `node --check` run on every JavaScript file in the product — all pass.
- `node tests/run-tests.js` boots the real server against a fresh temporary SQLite database (unique temp dir per run, removed afterwards) and exercises the product over HTTP: seeded workspace exact values, auth, owner scoping, validation, writes, and 16 labelled expected-output cases (FL-01…FL-16) whose PSI contributions, bands and rating fractions are hand-computed literals in the test file, independent of the engine.
- Screenshots rendered with `python3 preview/make_screenshots.py` (PIL, 1440×900), using the seeded values in `preview/shot-config.json`; the drift and quality renders were visually inspected, per-category values were cross-checked against a live server run, and one overlap defect in the drift render was fixed and re-rendered.

## Result

```
51 passed, 0 failed
```

## Key evidence (real values from the run)

- Health: 1 project, **200 requests, 40 feedback, 4 alerts** loaded.
- Dashboard stats: 3 features, 200 requests, 40 feedback, **8 flagged**, 1 snapshot, 4 open alerts.
- Traffic: baseline 100 requests split **20/25/25/20/10**; current 100 with billing surging to **40**.
- FL-05 seeded PSI = **0.2153**, band **moderate**; FL-06 billing contribution **0.1386** (share 0.20 → 0.40).
- FL-08 hand fixture 50/50 vs 25/75 → PSI **0.2747**, band **significant** (contributions 0.1733 + 0.1014).
- FL-12 zero-share smoothing: epsilon **0.0001** applied, PSI **4.6043**.
- FL-01/02 seeded quality: baseline mean **83/20 = 4.15** (positive 0.8, flag 0.1); current mean **66/20 = 3.3** (positive 0.5, flag 0.3); deltas −0.85 / −0.3 / +0.2.
- Seeded snapshot raised exactly the 4 expected alerts: `drift_moderate, flag_rate_spike, positive_rate_drop, rating_drop`; a fresh snapshot recomputes PSI 0.2153 and raises 4 more.
- Owner scoping: a second registered workspace sees 0 requests/alerts and gets 404 adding feedback to, or acknowledging alerts of, the first workspace.

## PASS list (full output)

```
PASS  health reports 1 project, 200 requests, 40 feedback, 4 alerts - requests=200, feedback=40
PASS  seeded owner can sign in - owner@cobaltretail.co.uk
PASS  wrong password rejected - HTTP 401
PASS  quality needs sign-in - HTTP 401
PASS  dashboard stats: 3 features, 200 requests, 40 feedback, 8 flagged, 1 snapshot, 4 open alerts
PASS  project profile is the Cobalt Retail AI Team in Deansgate - Cobalt Retail AI Team · Deansgate, Manchester
PASS  three assistant features are seeded with request counts 68/66/66 - 68/66/66
PASS  baseline traffic is 100 requests split 20/25/25/20/10 by category
PASS  current traffic is 100 requests with the billing surge to 40
PASS  feedback holds 20 items per window (40 total) - baseline=20, current=20
PASS  flagged queue holds 8 items, each with a reason and a correction - flagged=8
PASS  FL-01 seeded baseline quality: mean 83/20 = 4.15, positive 16/20 = 0.8, flag 2/20 = 0.1
PASS  FL-02 seeded current quality: mean 66/20 = 3.3, positive 10/20 = 0.5, flag 6/20 = 0.3
PASS  FL-03 seeded deltas: mean -0.85, positive -0.3, flag +0.2
PASS  FL-04 baseline rating distribution is ten 5s, six 4s, two 3s, one 2, one 1
PASS  FL-05 seeded PSI = 0.2153, band moderate
PASS  FL-06 billing contributes 0.2*ln2 = 0.1386 of the seeded PSI and its share rose 0.20 -> 0.40
PASS  FL-07 seeded rating-mean shift equals the mean delta -0.85
PASS  FL-08 hand fixture PSI: 50/50 vs 25/75 gives 0.2747, band significant
PASS  FL-09 hand fixture contributions: a = 0.1733, b = 0.1014
PASS  FL-10 identical distributions (30/70 vs 60/140, same shares) give PSI exactly 0, band stable
PASS  FL-11 hand fixture PSI: 80/20 vs 70/30 gives 0.0539, band stable
PASS  FL-12 zero-share smoothing: b baseline share 0 is replaced by epsilon 0.0001 and PSI = 4.6043, band significant
PASS  FL-13 quality fixture: ratings 5,4,3,5,1 give mean 18/5 = 3.6, positive 3/5 = 0.6, flag 1/5 = 0.2
PASS  FL-14 quality fixture: four 5-star items give mean 5, positive 1, flag 0
PASS  FL-15 quality fixture: ratings 1,2,3,4 give mean 10/4 = 2.5, positive 1/4 = 0.25, flag 2/4 = 0.5
PASS  FL-16 hand fixture PSI: 50/50 vs 40/60 gives 0.0405, band stable
PASS  seeded snapshot raised exactly the 4 expected alerts (drift_moderate, flag_rate_spike, positive_rate_drop, rating_drop)
PASS  rating_drop alert is high severity - high
PASS  acknowledging an alert sets its status to acknowledged - HTTP 200
PASS  a new drift snapshot recomputes PSI 0.2153 and raises 4 fresh alerts
PASS  report from a snapshot is created with 201 and carries the moderate band - HTTP 201
PASS  reports list holds the seeded report plus the new one - count=2
PASS  creating a feature returns 201 - HTTP 201
PASS  logging a traffic request returns 201 with the billing category - HTTP 201
PASS  bad category is rejected with 400 - HTTP 400
PASS  posting feedback returns 201, flagged, with thumbs down derived from rating 2 - HTTP 201
PASS  rating outside 1-5 is rejected with 400 - HTTP 400
PASS  feedback for a missing request returns 404 - HTTP 404
PASS  a correction can be marked resolved - HTTP 200
PASS  drift calculate rejects a negative count with 400 - HTTP 400
PASS  quality calculate rejects rating 7 with 400 - HTTP 400
PASS  a second owner can register - HTTP 201
PASS  second workspace starts empty (0 requests, 0 alerts) - requests=0
PASS  second owner cannot add feedback to the first workspace's request (404) - HTTP 404
PASS  second owner cannot acknowledge the first workspace's alert (404) - HTTP 404
PASS  owner can update the project profile - HTTP 200
PASS  seeded notifications are present - count=2
PASS  marking notifications read succeeds - markedRead=true
PASS  signed-in profile is Amara Khan - Amara Khan
PASS  logout succeeds - signedOut=true

51 passed, 0 failed
```

## Artefact counts

- Files: 40 · Views: 10 · Screenshots: 10 (1440×900 PNGs, all > 10 KB)
- API endpoints: 26 under `/api/v1` plus `GET /health`
- SQLite tables: 11 (`users, sessions, projects, features, windows, traffic_requests, feedback, drift_snapshots, alerts, reports, notifications`)
