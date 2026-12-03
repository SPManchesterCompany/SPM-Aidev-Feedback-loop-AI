"use strict";
// FeedbackLoop console — hash-routed SPA, every view calls the real API.
const app = document.getElementById("app");
const authbox = document.getElementById("authbox");
let token = localStorage.getItem("fl_token") || "";
let me = null;
async function api(method, path, body) {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json.error && json.error.message) || ("HTTP " + res.status));
  return json.data;
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pill = (t, kind) => '<span class="pill ' + (kind || "") + '">' + esc(t) + "</span>";
function bandPill(b) { return pill(b, b === "significant" ? "bad" : b === "moderate" ? "warn" : ""); }
function renderAuth() {
  authbox.innerHTML = me ? ("Signed in as <b>" + esc(me.fullName) + "</b> <button id='logout' class='ghost'>Sign out</button>")
    : "<span>Sign in to load the Cobalt Retail workspace</span>";
  const b = document.getElementById("logout");
  if (b) b.onclick = async () => { try { await api("POST", "/api/v1/auth/logout"); } catch {} token = ""; me = null; localStorage.removeItem("fl_token"); renderAuth(); route(); };
}
function loginView() {
  app.innerHTML = "<h1>Sign in</h1><p class='muted'>Seeded owner account for the Cobalt Retail workspace.</p>" +
    "<form class='card' id='login'><label>Email</label><input name='email' value='owner@cobaltretail.co.uk'>" +
    "<label>Password</label><input name='password' type='password' value='Owner2026!'><button>Sign in</button><p id='msg'></p></form>";
  document.getElementById("login").onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    try { const d = await api("POST", "/api/v1/auth/login", { email: f.get("email"), password: f.get("password") });
      token = d.token; localStorage.setItem("fl_token", token); me = d.user; renderAuth(); route();
    } catch (err) { document.getElementById("msg").innerHTML = "<span class='err'>" + esc(err.message) + "</span>"; }
  };
}
const table = (heads, rows) => "<table><tr>" + heads.map((h) => "<th>" + h + "</th>").join("") + "</tr>" + rows.join("") + "</table>";
const tr = (cells) => "<tr>" + cells.map((c) => "<td>" + c + "</td>").join("") + "</tr>";

const VIEWS = {
  async dashboard() {
    const d = await api("GET", "/api/v1/dashboard");
    const q = d.quality;
    app.innerHTML = "<h1>" + esc(d.project.team) + " — monitoring dashboard</h1><p class='muted'>" + esc(d.project.name) + " · " + esc(d.project.location) + ". Seeded production traffic for a support assistant across a baseline week and a current week.</p>" +
      "<div class='grid'>" +
      [["Requests monitored", d.stats.requests], ["Feedback items", d.stats.feedback], ["Flagged items", d.stats.flagged], ["Open alerts", d.stats.alertsOpen], ["Drift PSI", d.drift.psi + " (" + d.drift.band + ")"], ["Mean rating (current)", q.current.meanRating]]
        .map(([l, v]) => "<div class='card stat'><b>" + esc(v) + "</b>" + esc(l) + "</div>").join("") + "</div>" +
      "<h2>Quality, window over window</h2>" + table(["Window", "Items", "Mean rating", "Positive rate", "Flag rate"],
        [tr(["Baseline", q.baseline.count, q.baseline.meanRating, q.baseline.positiveRate, q.baseline.flagRate]),
         tr(["Current", q.current.count, q.current.meanRating, q.current.positiveRate, q.current.flagRate]),
         tr(["<b>Delta</b>", "", "<b>" + q.meanDelta + "</b>", "<b>" + q.positiveDelta + "</b>", "<b>+" + q.flagDelta + "</b>"])]) +
      "<h2>Recent alerts</h2>" + (d.recentAlerts.length ? table(["Severity", "Alert", "Status"], d.recentAlerts.map((a) => tr([pill(a.severity, a.severity === "high" ? "bad" : "warn"), esc(a.title), esc(a.status)]))) : "<p class='muted'>No alerts yet.</p>");
  },
  async traffic() {
    const w = location.hash.includes("window=current") ? "current" : "baseline";
    const d = await api("GET", "/api/v1/traffic?window=" + w);
    app.innerHTML = "<h1>Production traffic — " + w + " week</h1><p class='muted'>" + d.total + " seeded requests in this window. Switch window: <a href='#/traffic'>baseline</a> · <a href='#/traffic?window=current'>current</a>. Category counts: " +
      Object.entries(d.byCategory).map(([k, v]) => k + " " + v).join(" · ") + ".</p>" +
      table(["Ref", "Category", "Model tier", "Requested at", "Latency (ms)", "Status"],
        d.requests.slice(0, 40).map((r) => tr([esc(r.ref), pill(r.category, "grey"), esc(r.modelTier), esc(r.requestedAt), r.latencyMs, esc(r.status)]))) +
      "<p class='muted'>First 40 of " + d.total + " shown; the API returns the full window.</p>" +
      "<h2>Log a request</h2><form class='card' id='addreq'><label>Category</label><select name='category'><option>billing</option><option>delivery</option><option>account</option><option>product</option><option>other</option></select><label>Window</label><select name='windowKey'><option>baseline</option><option>current</option></select><button>Add request</button></form>";
    document.getElementById("addreq").onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target);
      await api("POST", "/api/v1/traffic", { category: f.get("category"), windowKey: f.get("windowKey") }); route(); };
  },
  async feedback() {
    const d = await api("GET", "/api/v1/feedback");
    app.innerHTML = "<h1>Feedback inbox</h1><p class='muted'>" + d.total + " feedback items (ratings 1–5, thumbs, flags with reasons, free-text corrections) collected on seeded traffic.</p>" +
      table(["Request", "Window", "Category", "Rating", "Thumbs", "Flagged", "Status"],
        d.feedback.map((f) => tr([esc(f.requestRef), esc(f.windowKey), pill(f.category, "grey"), f.rating + " / 5", f.thumbsUp ? "Up" : "—", f.flagged ? pill("flagged", "bad") : "—", esc(f.status)])));
  },
  async quality() {
    const d = await api("GET", "/api/v1/quality");
    const c = d.comparison;
    app.innerHTML = "<h1>Quality roll-ups</h1><p class='muted'>Mean rating, positive rate (thumbs-up share) and flag rate per window, with per-category and per-feature breakdowns — every figure carries its counts.</p>" +
      "<div class='grid'>" + [["Baseline mean", c.baseline.meanRating], ["Current mean", c.current.meanRating], ["Mean delta", c.meanDelta], ["Positive delta", c.positiveDelta], ["Flag delta", "+" + c.flagDelta]]
        .map(([l, v]) => "<div class='card stat'><b>" + esc(v) + "</b>" + esc(l) + "</div>").join("") + "</div>" +
      "<h2>Per category (current week)</h2>" + table(["Category", "Items", "Mean", "Positive", "Flag rate"],
        d.perCategory.filter((g) => g.windowKey === "current").map((g) => tr([pill(g.category, "grey"), g.count, g.meanRating, g.positiveRate, g.flagRate]))) +
      "<h2>Per feature (current week)</h2>" + table(["Feature", "Items", "Mean", "Positive", "Flag rate"],
        d.perFeature.filter((g) => g.windowKey === "current").map((g) => tr([esc(g.featureName), g.count, g.meanRating, g.positiveRate, g.flagRate])));
  },
  async drift() {
    const d = await api("GET", "/api/v1/drift");
    const dr = d.drift;
    app.innerHTML = "<h1>Category drift — PSI</h1><p class='muted'>Population Stability Index between the baseline and current windows. PSI = Σ (cur% − base%) × ln(cur% / base%); a zero share is replaced by 0.0001 without renormalisation. Bands: &lt;0.1 stable · 0.1–0.25 moderate · &gt;0.25 significant.</p>" +
      "<div class='grid'><div class='card stat'><b>" + dr.psi + "</b>PSI — " + esc(dr.band) + "</div><div class='card stat'><b>" + dr.ratingMeanShift + "</b>Rating-mean shift</div></div>" +
      table(["Category", "Base count", "Cur count", "Base %", "Cur %", "Shift", "PSI contribution"],
        dr.contributions.map((c) => tr([pill(c.category, "grey"), c.baselineCount, c.currentCount, c.baselineShare, c.currentShare, c.shareShift, c.contribution]))) +
      "<h2>Take a snapshot</h2><p class='muted'>Stores this drift result and raises alerts for any crossed thresholds.</p><button id='snap'>Create drift snapshot</button> <span id='snapmsg'></span>" +
      "<h2>Snapshots</h2>" + table(["Reference", "PSI", "Band", "Rating shift", "By"], d.snapshots.map((s) => tr([esc(s.reference), s.psi, bandPill(s.band), s.ratingShift, esc(s.createdBy)])));
    document.getElementById("snap").onclick = async () => { const r = await api("POST", "/api/v1/drift/snapshot", {});
      document.getElementById("snapmsg").textContent = "Snapshot " + r.snapshot.reference + " created; " + r.alertsRaised + " alerts raised."; };
  },
  async alerts() {
    const d = await api("GET", "/api/v1/alerts");
    app.innerHTML = "<h1>Alerts</h1><p class='muted'>" + d.openCount + " open of " + d.total + " alerts. Alerts are generated when drift bands or quality thresholds are crossed.</p>" +
      table(["Severity", "Type", "Alert", "Detail", "Status", ""],
        d.alerts.map((a) => tr([pill(a.severity, a.severity === "high" ? "bad" : "warn"), esc(a.type), esc(a.title), esc(a.body), esc(a.status),
          a.status === "open" ? "<button data-ack='" + a.id + "'>Acknowledge</button>" : ""])));
    app.querySelectorAll("[data-ack]").forEach((b) => b.onclick = async () => { await api("PATCH", "/api/v1/alerts/" + b.dataset.ack + "/acknowledge", {}); route(); });
  },
  async corrections() {
    const d = await api("GET", "/api/v1/feedback?flagged=true");
    app.innerHTML = "<h1>Corrections queue</h1><p class='muted'>Flagged feedback with reasons and free-text corrections — the review queue the team works through to fix assistant behaviour.</p>" +
      table(["Request", "Category", "Rating", "Flag reason", "Correction", "Status", ""],
        d.feedback.map((f) => tr([esc(f.requestRef), pill(f.category, "grey"), f.rating, esc(f.flagReason), esc(f.correction), esc(f.status),
          f.status !== "resolved" ? "<button data-res='" + f.id + "'>Mark resolved</button>" : ""])));
    app.querySelectorAll("[data-res]").forEach((b) => b.onclick = async () => { await api("PATCH", "/api/v1/feedback/" + b.dataset.res, { status: "resolved" }); route(); });
  },
  async features() {
    const d = await api("GET", "/api/v1/features");
    app.innerHTML = "<h1>Monitored features</h1><p class='muted'>Assistant surfaces under monitoring, with their model tiers and traffic/feedback volumes.</p>" +
      table(["Feature", "Model tier", "Requests", "Feedback", "Description"],
        d.features.map((f) => tr([esc(f.name), pill(f.modelTier, "grey"), f.requestCount, f.feedbackCount, esc(f.description)]))) +
      "<h2>Add a feature</h2><form class='card' id='addf'><label>Name</label><input name='name' required><label>Model tier</label><select name='modelTier'><option>standard</option><option>advanced</option><option>economy</option></select><label>Description</label><input name='description'><button>Add feature</button></form>";
    document.getElementById("addf").onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target);
      await api("POST", "/api/v1/features", { name: f.get("name"), modelTier: f.get("modelTier"), description: f.get("description") }); route(); };
  },
  async reports() {
    const [r, dr] = await Promise.all([api("GET", "/api/v1/reports"), api("GET", "/api/v1/drift")]);
    app.innerHTML = "<h1>Drift reports</h1>" + table(["Reference", "Title", "Band", "Summary"],
      r.reports.map((x) => tr([esc(x.reference), esc(x.title), bandPill(x.band), esc(x.summary)]))) +
      "<h2>New report from the latest snapshot</h2><button id='mk'>Create report</button> <span id='mkmsg'></span>";
    document.getElementById("mk").onclick = async () => {
      if (!dr.snapshots.length) { document.getElementById("mkmsg").textContent = "Take a drift snapshot first."; return; }
      const rep = await api("POST", "/api/v1/reports", { snapshotId: dr.snapshots[0].id });
      document.getElementById("mkmsg").textContent = "Report " + rep.report.reference + " created."; route();
    };
  },
  async settings() {
    const p = (await api("GET", "/api/v1/project")).project;
    const notes = (await api("GET", "/api/v1/notifications")).notifications;
    app.innerHTML = "<h1>Settings &amp; help</h1><div class='card'><p><b>" + esc(p.name) + "</b><br>Team: " + esc(p.team) + "<br>Sector: " + esc(p.sector) + "<br>Location: " + esc(p.location) + "</p>" +
      "<p class='muted'>How to read this console: Quality shows whether users are happy; Drift (PSI) shows whether the question mix moved; Alerts fire when bands or thresholds are crossed; Corrections is the human review queue behind flagged answers.</p>" +
      "<p class='muted'>Honest scope: all traffic and feedback here is seeded local data for a fictional business. In a production engagement, live request logs and feedback pipelines stream into the same tables and endpoints — that integration is the documented backlog seam.</p></div>" +
      "<h2>Notifications</h2>" + table(["Title", "Detail"], notes.map((n) => tr([esc(n.title), esc(n.body)]))) +
      "<p><button id='read'>Mark notifications read</button></p>";
    document.getElementById("read").onclick = async () => { await api("PATCH", "/api/v1/notifications/read", {}); route(); };
  },
};
async function route() {
  const name = (location.hash.replace(/^#\//, "").split("?")[0] || "dashboard");
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#/" + name));
  if (!token) { loginView(); return; }
  if (!me) { try { me = (await api("GET", "/api/v1/auth/me")).user; renderAuth(); } catch { token = ""; loginView(); return; } }
  const view = VIEWS[name] || VIEWS.dashboard;
  try { await view(); } catch (err) { app.innerHTML = "<p class='err'>" + esc(err.message) + "</p>"; }
}
window.addEventListener("hashchange", route);
renderAuth(); route();
