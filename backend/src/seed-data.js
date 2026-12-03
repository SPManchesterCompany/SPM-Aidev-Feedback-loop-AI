"use strict";
// Seed data for FeedbackLoop. The showcase business is Cobalt Retail, a
// fictional Manchester retailer on Deansgate running a customer support
// assistant ("Cobalt Assist"). All request traffic and feedback below are
// seeded local data: counts and rating lists are fixed constants here so
// every roll-up and drift figure is deterministic and hand-computable.
//
// Seeded drift story: in the current week a billing problem drives a surge
// of billing queries, quality falls, and flags rise.
//   Traffic (100 requests per window):
//     baseline counts  billing 20, delivery 25, account 25, product 20, other 10
//     current counts   billing 40, delivery 20, account 15, product 15, other 10
//     shares baseline  0.20 / 0.25 / 0.25 / 0.20 / 0.10
//     shares current   0.40 / 0.20 / 0.15 / 0.15 / 0.10
//     PSI = 0.2*ln2 + (-0.05)*ln0.8 + (-0.10)*ln0.6 + (-0.05)*ln0.75 + 0
//         = 0.1386 + 0.0112 + 0.0511 + 0.0144 = 0.2153 -> band "moderate"
//   Feedback (20 items per window, attached to every 5th request):
//     baseline ratings: ten 5s, six 4s, two 3s, one 2, one 1
//       sum 83, mean 83/20 = 4.15, thumbs-up (rating>=4) 16/20 = 0.8,
//       flagged (rating<=2) 2/20 = 0.1
//     current ratings: five 5s, five 4s, four 3s, three 2s, three 1s
//       sum 66, mean 66/20 = 3.3, thumbs-up 10/20 = 0.5, flagged 6/20 = 0.3
//     deltas: mean -0.85, positive -0.3, flag +0.2
//   Seeded alerts from those figures (engine thresholds): drift_moderate,
//   rating_drop, positive_rate_drop, flag_rate_spike = 4 alerts.
const PRODUCT = {
  name: "FeedbackLoop", tagline: "Watch quality and drift before users feel it",
  serviceId: "spm-aidev-feedbackloop-api",
  ownerName: "Amara Khan", ownerEmail: "owner@cobaltretail.co.uk", ownerPassword: "Owner2026!",
  staffName: "Tom Doyle", staffEmail: "team@cobaltretail.co.uk", staffPassword: "Team2026!",
};
const PROJECT = {
  name: "Cobalt Retail — Support Assistant Monitoring", slug: "cobalt-retail-assist",
  team: "Cobalt Retail AI Team", sector: "Retail customer support", location: "Deansgate, Manchester",
};
const CATEGORIES = ["billing", "delivery", "account", "product", "other"];
const FEATURES = [
  { name: "Cobalt Assist — Support Chat", modelTier: "standard",
    description: "Main customer support assistant answering billing, delivery, account and product queries in chat." },
  { name: "Cobalt Assist — Order Tracking", modelTier: "standard",
    description: "Assistant surface for delivery status, tracking links and courier queries." },
  { name: "Cobalt Assist — Returns Helper", modelTier: "advanced",
    description: "Assistant surface for returns, refunds and product exchanges, on the advanced model tier." },
];
const WINDOWS = [
  { key: "baseline", name: "Baseline week", startsOn: "2026-10-26", endsOn: "2026-11-01" },
  { key: "current", name: "Current week", startsOn: "2026-11-02", endsOn: "2026-11-08" },
];
const BASE_COUNTS = { billing: 20, delivery: 25, account: 25, product: 20, other: 10 };
const CUR_COUNTS = { billing: 40, delivery: 20, account: 15, product: 15, other: 10 };
const BASE_RATINGS = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 3, 3, 2, 1];
const CUR_RATINGS = [5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1];
const FLAG_REASONS = {
  billing: "incorrect_answer — assistant quoted the wrong charge amount",
  delivery: "incorrect_answer — assistant gave a stale delivery date",
  account: "unhelpful — assistant did not resolve the account change",
  product: "incorrect_answer — assistant described the wrong product detail",
  other: "unhelpful — assistant missed the point of the query",
};
const CORRECTIONS = {
  billing: "Correction: the correct charge is the amount on the November invoice; the assistant double-counted the delivery fee.",
  delivery: "Correction: the parcel arrives Thursday, not Tuesday — the tracking feed had updated after the reply.",
  account: "Correction: email changes need the verification link flow, not a direct profile edit.",
  product: "Correction: the jacket is water-resistant, not waterproof, per the product specification.",
  other: "Correction: the query was about store opening hours; the assistant answered about delivery instead.",
};
module.exports = { PRODUCT, PROJECT, CATEGORIES, FEATURES, WINDOWS, BASE_COUNTS, CUR_COUNTS, BASE_RATINGS, CUR_RATINGS, FLAG_REASONS, CORRECTIONS };
