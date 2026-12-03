"use strict";
// FeedbackLoop feedback & drift engine — deterministic quality roll-ups and
// population-stability drift maths over production request/feedback rows.
// Plain JavaScript, no network calls, no API keys. Every number the API
// returns is produced here and carries the counts/shares behind it so each
// figure can be recomputed by hand.
//
// Quality definitions (exactly as implemented; see TRD.md):
//   meanRating   = sum of ratings / number of feedback items (0 if none)
//   positiveRate = thumbs-up items / items (0 if none)
//   flagRate     = flagged items / items (0 if none)
//   An item counts as thumbs-up when thumbsUp is true; in the seeded
//   dataset thumbsUp = (rating >= 4) and flagged = (rating <= 2), but the
//   engine always uses the stored flags, never re-derives them.
//   All reported rates/means are rounded to 4 decimal places (round4).
//
// Drift — Population Stability Index (PSI), exactly as implemented:
//   For each category c, with baseline share b and current share u
//   (share = category count / window total):
//     SMOOTHING: any share that is exactly 0 is replaced by
//     PSI_EPSILON = 0.0001 before the PSI sum. Shares are NOT
//     renormalised after smoothing, and non-zero shares are untouched.
//     contribution(c) = (u' - b') * ln(u' / b')   [u', b' = smoothed shares]
//     PSI = sum of contribution(c) over all categories in either window.
//   Drift band rule (implemented rule, documented as such):
//     PSI < 0.1            -> "stable"
//     0.1 <= PSI <= 0.25   -> "moderate"
//     PSI > 0.25           -> "significant"
//   ratingMeanShift = current mean rating - baseline mean rating.
//
// Alerts (evaluateAlerts) — thresholds, exactly as implemented:
//   band "significant"          -> drift_significant (high)
//   band "moderate"             -> drift_moderate (medium)
//   meanDelta <= -0.5           -> rating_drop (high)
//   positiveDelta <= -0.15      -> positive_rate_drop (medium)
//   flagDelta >= +0.15          -> flag_rate_spike (medium)

const PSI_EPSILON = 0.0001;

function round4(n) { return Math.round((Number(n) + Number.EPSILON) * 10000) / 10000; }

// items: [{ rating, thumbsUp, flagged }]
function qualityStats(items) {
  const list = Array.isArray(items) ? items : [];
  const count = list.length;
  let ratingSum = 0, thumbsUpCount = 0, flaggedCount = 0;
  const distribution = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  for (const it of list) {
    const r = Number(it.rating) || 0;
    ratingSum += r;
    if (it.thumbsUp) thumbsUpCount++;
    if (it.flagged) flaggedCount++;
    if (distribution[String(r)] !== undefined) distribution[String(r)]++;
  }
  return {
    count, ratingSum,
    meanRating: count ? round4(ratingSum / count) : 0,
    thumbsUpCount, flaggedCount,
    positiveRate: count ? round4(thumbsUpCount / count) : 0,
    flagRate: count ? round4(flaggedCount / count) : 0,
    ratingDistribution: distribution,
  };
}

function compareQuality(baseline, current) {
  return {
    baseline, current,
    meanDelta: round4(current.meanRating - baseline.meanRating),
    positiveDelta: round4(current.positiveRate - baseline.positiveRate),
    flagDelta: round4(current.flagRate - baseline.flagRate),
    ratingMeanShift: round4(current.meanRating - baseline.meanRating),
  };
}

// counts: { category: n } -> { total, perCategory: [{category, count, share}] }
function categoryDistribution(counts) {
  const cats = Object.keys(counts || {});
  const total = cats.reduce((s, c) => s + (Number(counts[c]) || 0), 0);
  return {
    total,
    perCategory: cats.map((category) => ({
      category, count: Number(counts[category]) || 0,
      share: total ? round4((Number(counts[category]) || 0) / total) : 0,
    })),
  };
}

function driftBand(psi) {
  if (psi < 0.1) return "stable";
  if (psi <= 0.25) return "moderate";
  return "significant";
}

function smooth(share) { return share === 0 ? PSI_EPSILON : share; }

// baselineCounts / currentCounts: { category: n }
function computePsi(baselineCounts, currentCounts) {
  const cats = [];
  for (const c of Object.keys(baselineCounts || {})) if (!cats.includes(c)) cats.push(c);
  for (const c of Object.keys(currentCounts || {})) if (!cats.includes(c)) cats.push(c);
  const baseDist = categoryDistribution(baselineCounts || {});
  const curDist = categoryDistribution(currentCounts || {});
  const baseShare = Object.fromEntries(baseDist.perCategory.map((r) => [r.category, r.share]));
  const curShare = Object.fromEntries(curDist.perCategory.map((r) => [r.category, r.share]));
  let psi = 0;
  const contributions = cats.map((category) => {
    const bRaw = baseShare[category] || 0, uRaw = curShare[category] || 0;
    const b = smooth(bRaw), u = smooth(uRaw);
    const contribution = (u - b) * Math.log(u / b);
    psi += contribution;
    return {
      category,
      baselineCount: Number((baselineCounts || {})[category]) || 0,
      currentCount: Number((currentCounts || {})[category]) || 0,
      baselineShare: bRaw, currentShare: uRaw,
      baselineSmoothed: b, currentSmoothed: u,
      shareShift: round4(uRaw - bRaw),
      contribution: round4(contribution),
    };
  });
  const psiRounded = round4(psi);
  return {
    psi: psiRounded, band: driftBand(psiRounded),
    epsilon: PSI_EPSILON,
    formula: "PSI = sum over categories of (current% - baseline%) * ln(current% / baseline%), zero shares replaced by 0.0001 without renormalisation",
    baselineTotal: baseDist.total, currentTotal: curDist.total,
    contributions,
  };
}

function evaluateAlerts(input) {
  const alerts = [];
  if (input.band === "significant") alerts.push({ type: "drift_significant", severity: "high",
    title: "Significant category drift (PSI " + input.psi + ")",
    body: "PSI " + input.psi + " is above the 0.25 significant threshold; the current category mix has moved materially from the baseline window." });
  else if (input.band === "moderate") alerts.push({ type: "drift_moderate", severity: "medium",
    title: "Moderate category drift (PSI " + input.psi + ")",
    body: "PSI " + input.psi + " sits in the 0.1-0.25 moderate band; watch the categories with the largest PSI contributions." });
  if (input.meanDelta <= -0.5) alerts.push({ type: "rating_drop", severity: "high",
    title: "Mean rating dropped by " + Math.abs(input.meanDelta),
    body: "Mean rating moved " + input.meanDelta + " window over window, beyond the -0.5 alert threshold." });
  if (input.positiveDelta <= -0.15) alerts.push({ type: "positive_rate_drop", severity: "medium",
    title: "Positive rate dropped by " + Math.abs(input.positiveDelta),
    body: "Thumbs-up share moved " + input.positiveDelta + " window over window, beyond the -0.15 alert threshold." });
  if (input.flagDelta >= 0.15) alerts.push({ type: "flag_rate_spike", severity: "medium",
    title: "Flag rate rose by " + input.flagDelta,
    body: "Flagged share moved +" + input.flagDelta + " window over window, reaching the +0.15 alert threshold." });
  return alerts;
}

module.exports = { round4, qualityStats, compareQuality, categoryDistribution, computePsi, driftBand, evaluateAlerts, PSI_EPSILON };
