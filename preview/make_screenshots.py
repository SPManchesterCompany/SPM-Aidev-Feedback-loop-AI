#!/usr/bin/env python3
"""Renders a PNG of every console view of FeedbackLoop at desktop 1440x900
into ../screenshots/. The drawings replicate the console's real design
system (web/styles.css): deep teal-green #134E4A header, teal #14B8A6
accent, warm-grey #F5F5F4 page background — with the showcase business's
seeded data (Cobalt Retail, Deansgate, Manchester) and its real seeded
quality and drift results from preview/shot-config.json."""
import json, os
from PIL import Image, ImageDraw, ImageFont
W, H = 1440, 900
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "screenshots")
os.makedirs(OUT, exist_ok=True)
CFG = json.loads(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "shot-config.json")).read())
def hx(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
BRAND = hx(CFG["header"]); ACCENT = hx(CFG["accent"]); BG = hx(CFG["bg"])
WHITE = (255, 255, 255); INK = (28, 25, 23); MUTED = (120, 113, 108); LINE = (231, 229, 228)
BAD = (185, 28, 28); WARN = (180, 83, 9); GOOD = (15, 118, 110); TEAL_INK = (4, 33, 29)
FD = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"; FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FM = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"; FMB = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
def F(s, b=False, mono=False):
    return ImageFont.truetype((FMB if b else FM) if mono else (FB if b else FD), int(s))
def wrap(d, t, f, mw):
    ws, lines, cur = str(t).split(), [], ""
    for w in ws:
        tt = (cur + " " + w).strip()
        if d.textlength(tt, font=f) <= mw: cur = tt
        elif cur: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
NAV = ["Dashboard", "Traffic", "Feedback", "Quality", "Drift", "Alerts", "Corrections", "Features", "Reports", "Help"]
class Page:
    def __init__(self, title, active=""):
        self.img = Image.new("RGB", (W, H), BG); self.d = ImageDraw.Draw(self.img)
        d = self.d
        d.rectangle([0, 0, W, 64], fill=BRAND)
        d.text((28, 20), CFG["name"], font=F(20, True, mono=True), fill=WHITE)
        x = 268
        for n in NAV:
            col = ACCENT if n == active else (214, 237, 233)
            d.text((x, 25), n, font=F(12.5, n == active), fill=col); x += d.textlength(n, font=F(12.5)) + 18
        d.text((W - 250, 24), CFG["owner"] + " · " + CFG["business"], font=F(11.5), fill=WHITE)
        d.rectangle([0, 64, W, 96], fill=ACCENT)
        d.text((W // 2, 72), CFG["name"] + " — " + CFG["tagline"].lower() + " · ratings · PSI drift · alerts · corrections",
               font=F(12, True, mono=True), fill=TEAL_INK, anchor="ma")
        self.y = 128
        d.text((40, self.y), title, font=F(27, True), fill=INK); self.y += 48
    def save(self, name): self.img.save(os.path.join(OUT, name)); print("wrote", name)
    def card(self, x, y, w, h, fill=WHITE):
        self.d.rounded_rectangle([x, y, x + w, y + h], 14, fill=fill, outline=LINE, width=1)
    def text(self, x, y, s, size=14, bold=False, color=INK, mono=False):
        self.d.text((x, y), str(s), font=F(size, bold, mono), fill=color)
    def para(self, x, y, s, size=13, color=MUTED, maxw=520, lh=19):
        for ln in wrap(self.d, s, F(size), maxw): self.d.text((x, y), ln, font=F(size), fill=color); y += lh
        return y
    def pill(self, x, y, label, kind=None):
        fill = {"good": (236, 253, 245), "bad": (254, 242, 242), "warn": (255, 251, 235)}.get(kind, (204, 251, 241))
        fg = {"good": GOOD, "bad": BAD, "warn": WARN}.get(kind, BRAND)
        w = self.d.textlength(label, font=F(11, True, mono=True)) + 20
        self.d.rounded_rectangle([x, y, x + w, y + 24], 12, fill=fill, outline=LINE)
        self.d.text((x + 10, y + 5), label, font=F(11, True, mono=True), fill=fg); return x + w + 8
    def btn(self, x, y, label, accent=False, w=None):
        w = w or (self.d.textlength(label, font=F(13.5, True)) + 34)
        self.d.rounded_rectangle([x, y, x + w, y + 38], 10, fill=ACCENT if accent else BRAND)
        self.d.text((x + w / 2, y + 10), label, font=F(13.5, True), fill=TEAL_INK if accent else WHITE, anchor="ma")
        return x + w + 10
    def field(self, x, y, label, value, w=560):
        self.text(x, y, label.upper(), 11, True, MUTED)
        self.d.rounded_rectangle([x, y + 20, x + w, y + 58], 9, outline=LINE)
        self.text(x + 12, y + 30, value, 13)
        return y + 74
    def table(self, x, y, cols, rows, widths, mono_cols=()):
        d = self.d; cx = x
        for h, wd in zip(cols, widths): d.text((cx, y), h.upper(), font=F(11, True), fill=MUTED); cx += wd
        y += 24; d.line([x, y, x + sum(widths), y], fill=BRAND, width=2); y += 10
        for row in rows:
            cx = x; lines = 1
            for ci, (v, wd) in enumerate(zip(row, widths)):
                f = F(12.5, mono=ci in mono_cols)
                ls = wrap(d, str(v), f, wd - 12); lines = max(lines, len(ls))
                for j, ln in enumerate(ls): d.text((cx, y + j * 17), ln, font=f, fill=INK)
                cx += wd
            y += 17 * lines + 13; d.line([x, y - 6, x + sum(widths), y - 6], fill=LINE, width=1)
        return y
    def stat_cards(self, pairs, y=None):
        y = y or self.y; x = 40
        for v, l in pairs:
            self.card(x, y, 248, 104); self.text(x + 18, y + 14, v, 28, True, BRAND, mono=True)
            self.text(x + 18, y + 58, l, 13, False, MUTED); x += 266
        return y + 128

def dashboard():
    p = Page(CFG["team"] + " — monitoring dashboard", "Dashboard"); s = CFG["stats"]
    p.card(40, p.y, 1360, 150, fill=BRAND)
    p.text(64, p.y + 16, CFG["business"] + " — Cobalt Assist", 23, True, WHITE)
    p.text(64, p.y + 52, "Support assistant monitoring · " + CFG["location"] + " — seeded drift headline:", 13, False, (203, 225, 220))
    p.text(64, p.y + 82, s["psi"], 34, True, ACCENT, mono=True)
    p.text(300, p.y + 96, "PSI (" + s["band"] + ") · billing share 0.20 -> 0.40 · mean rating 4.15 -> 3.3", 12.5, False, (203, 225, 220), mono=True)
    y = p.stat_cards([(str(s["requests"]), "Requests monitored"), (str(s["feedback"]), "Feedback items"),
                      (str(s["flagged"]), "Flagged items"), (str(s["alertsOpen"]), "Open alerts"), (s["psi"], "Drift PSI — moderate")], p.y + 174)
    p.text(40, y, "Quality, window over window", 19, True); y += 38
    p.card(40, y, 1360, 190)
    p.table(64, y + 18, ["Window", "Items", "Mean rating", "Positive rate", "Flag rate"],
            [list(r) for r in CFG["quality"]], [300, 140, 220, 220, 220], mono_cols=(1, 2, 3, 4))
    y += 218; p.text(40, y, "Latest alerts", 19, True); y += 38
    x = 40
    for sev, typ, title, st in CFG["alerts"][:3]:
        x = p.pill(x, y, sev + ": " + typ, kind="bad" if sev == "high" else "warn")
    return p
def traffic():
    p = Page("Production traffic — baseline week", "Traffic")
    p.para(40, p.y, "100 seeded requests in the baseline window (200 across both weeks). Current-week counts show the billing surge: billing 20 -> 40 while delivery, account and product all fall.", 13, MUTED, 1200); p.y += 26
    p.card(40, p.y, 1360, 300)
    p.table(64, p.y + 18, ["Ref", "Category", "Tier", "Requested at", "Latency ms", "Status"],
            [list(r) for r in CFG["trafficBaseline"]], [150, 160, 140, 300, 160, 140], mono_cols=(0, 4))
    y = p.y + 326; p.text(40, y, "Category counts by window", 19, True); y += 36
    p.card(40, y, 1360, 300)
    p.table(64, y + 18, ["Category", "Baseline", "Current", "Base %", "Cur %", "Shift"],
            [list(r) for r in CFG["trafficCounts"]], [220, 160, 160, 160, 160, 160], mono_cols=(1, 2, 3, 4, 5))
    return p
def feedback():
    p = Page("Feedback inbox", "Feedback")
    p.para(40, p.y, "40 feedback items on seeded traffic: a 1–5 rating, a thumbs signal, flags with reasons and free-text corrections. Baseline mean 4.15 falls to 3.3 in the current week.", 13, MUTED, 1200); p.y += 26
    p.card(40, p.y, 1360, 340)
    p.table(64, p.y + 18, ["Request", "Window", "Category", "Rating", "Thumbs", "Flagged", "Status"],
            [list(r) for r in CFG["feedbackRows"]], [160, 150, 160, 120, 110, 140, 120], mono_cols=(0, 3))
    y = p.y + 366; p.text(40, y, "Rating distribution — baseline", 19, True); y += 36
    x = 40
    for lab in ["5 ×10", "4 ×6", "3 ×2", "2 ×1", "1 ×1"]: x = p.pill(x, y, "rating " + lab)
    return p
def quality():
    p = Page("Quality roll-ups", "Quality")
    p.para(40, p.y, "Mean rating, positive rate (thumbs-up share) and flag rate per window, with per-category breakdowns. Every figure carries the counts behind it so it can be recomputed by hand.", 13, MUTED, 1200); p.y += 26
    y = p.stat_cards([("4.15", "Baseline mean"), ("3.3", "Current mean"), ("-0.85", "Mean delta"), ("-0.3", "Positive delta"), ("+0.2", "Flag delta")], p.y)
    p.text(40, y, "Per category — current week", 19, True); y += 38
    p.card(40, y, 1360, 300)
    p.table(64, y + 18, ["Category", "Items", "Mean", "Positive rate", "Flag rate"],
            [list(r) for r in CFG["perCategoryCurrent"]], [220, 140, 180, 220, 180], mono_cols=(1, 2, 3, 4))
    return p
def drift():
    p = Page("Category drift — PSI", "Drift")
    p.para(40, p.y, "Population Stability Index: PSI = sum of (cur% - base%) x ln(cur% / base%) per category; a zero share is replaced by 0.0001 without renormalisation. Bands: <0.1 stable, 0.1-0.25 moderate, >0.25 significant.", 13, MUTED, 1200); p.y += 48
    y = p.stat_cards([("0.2153", "PSI — moderate"), ("-0.85", "Rating-mean shift"), ("0.1386", "Billing contribution"), ("100 + 100", "Requests per window"), ("5", "Categories tracked")], p.y)
    p.text(40, y, "Per-category PSI contributions", 19, True); y += 38
    p.card(40, y, 1360, 300)
    p.table(64, y + 18, ["Category", "Base n", "Cur n", "Base %", "Cur %", "Shift", "Contribution"],
            [list(r) for r in CFG["psiRows"]], [200, 120, 120, 120, 120, 120, 180], mono_cols=(1, 2, 3, 4, 5, 6))
    return p
def alerts():
    p = Page("Alerts", "Alerts")
    p.para(40, p.y, "Alerts are generated and stored when drift bands or quality thresholds are crossed: significant/moderate PSI, mean rating drop of 0.5+, positive-rate drop of 0.15+, flag-rate rise of 0.15+.", 13, MUTED, 1200); p.y += 26
    p.card(40, p.y, 1360, 320)
    p.table(64, p.y + 18, ["Severity", "Type", "Alert", "Status"],
            [[a[0], a[1], a[2], a[3]] for a in CFG["alerts"]], [150, 260, 560, 120], mono_cols=(1,))
    y = p.y + 346; x = 40
    x = p.pill(x, y, "4 open", kind="warn"); p.pill(x, y, "1 high severity", kind="bad")
    return p
def corrections():
    p = Page("Corrections queue", "Corrections")
    p.para(40, p.y, "Flagged feedback with reasons and free-text corrections — the human review queue behind the 8 flagged items (2 in the baseline week, 6 in the current week).", 13, MUTED, 1200); p.y += 26
    p.card(40, p.y, 1360, 430)
    p.table(64, p.y + 18, ["Request", "Category", "Rating", "Flag reason", "Correction"],
            [list(r) for r in CFG["corrections"]], [140, 130, 90, 380, 460], mono_cols=(0, 2))
    return p
def features():
    p = Page("Monitored features", "Features")
    p.para(40, p.y, "Assistant surfaces under monitoring, with model tiers and the traffic and feedback volumes the roll-ups are built from.", 13, MUTED, 1200); p.y += 26
    p.card(40, p.y, 1360, 240)
    p.table(64, p.y + 18, ["Feature", "Model tier", "Requests", "Feedback"],
            [list(r) for r in CFG["features"]], [560, 180, 140, 140], mono_cols=(2, 3))
    y = p.y + 266; p.text(40, y, "Add a feature", 19, True); y += 36
    p.card(40, y, 1360, 250)
    y2 = p.field(64, y + 16, "Name", "e.g. Cobalt Assist — Store Hours")
    y2 = p.field(64, y2, "Model tier", "standard")
    p.btn(64, y2 + 4, "Add feature", accent=True)
    return p
def reports():
    p = Page("Drift reports", "Reports")
    r = CFG["report"]
    p.card(40, p.y, 1360, 120, fill=BRAND)
    p.text(64, p.y + 16, r["title"], 19, True, WHITE)
    p.text(64, p.y + 52, "Band: moderate · Snapshot DRF seeded · by " + CFG["owner"], 13, False, (203, 225, 220))
    y = p.y + 146
    p.card(40, y, 1360, 210)
    p.para(64, y + 20, r["summary"], 13.5, INK, 1230, 21)
    y += 236; p.text(40, y, "New report", 19, True); y += 38
    p.para(40, y, "Reports are generated from a stored drift snapshot, so the PSI, band and rating shift in the text always match the snapshot row.", 13, MUTED, 1100)
    p.btn(40, y + 30, "Create report from latest snapshot", accent=True)
    return p
def settings():
    p = Page("Settings & help", "Help")
    p.card(40, p.y, 1360, 300)
    p.text(64, p.y + 20, CFG["team"], 18, True)
    p.para(64, p.y + 56, "Project: Cobalt Retail — Support Assistant Monitoring · Sector: Retail customer support · Location: " + CFG["location"] + ". Owner: " + CFG["owner"] + " (owner@cobaltretail.co.uk).", 13.5, INK, 1200, 21)
    p.para(64, p.y + 116, "How to read this console: Quality shows whether users are happy; Drift (PSI) shows whether the question mix moved; Alerts fire when bands or thresholds are crossed; Corrections is the human review queue behind flagged answers.", 13, MUTED, 1200, 21)
    p.para(64, p.y + 186, "Honest scope: all traffic and feedback here is seeded local data for a fictional business. In a production engagement, live request logs and feedback pipelines stream into the same tables and endpoints — that integration is the documented backlog seam.", 13, MUTED, 1200, 21)
    y = p.y + 326; p.text(40, y, "Notifications", 19, True); y += 38
    p.card(40, y, 1360, 190)
    p.table(64, y + 18, ["Title", "Detail"],
            [["Drift snapshot raised 4 alerts", "PSI 0.2153 (moderate) with a billing surge in the current week; mean rating is down 0.85."],
             ["Welcome to FeedbackLoop", "Cobalt Assist traffic for the baseline and current weeks is ready to review."]], [420, 760])
    return p

PAGES = [("01-dashboard.png", dashboard), ("02-traffic.png", traffic), ("03-feedback.png", feedback),
         ("04-quality.png", quality), ("05-drift.png", drift), ("06-alerts.png", alerts),
         ("07-corrections.png", corrections), ("08-features.png", features), ("09-reports.png", reports),
         ("10-settings-help.png", settings)]
if __name__ == "__main__":
    for name, fn in PAGES: fn().save(name)
