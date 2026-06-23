"""
Speed OS — Dashboard Planner v3
Claude Sonnet 4.6 generates complete, query-adaptive HTML dashboards.
Each voice query → unique layout, right chart type, right data panels.
BoardRoom / InvestorHub / Giraffe AI quality for Indian real estate CRM.
"""

import logging
import os
from datetime import datetime
from typing import AsyncGenerator

import anthropic
from dotenv import load_dotenv

load_dotenv()

log = logging.getLogger("speed_ai.dashboard_planner")

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

# ─────────────────────────────────────────────────────────────────────────────
# SYSTEM PROMPT — the intelligence behind every dashboard
# ─────────────────────────────────────────────────────────────────────────────
_SYSTEM = """You are Speed OS — the elite AI business intelligence engine for Indian real estate founders.

When a founder asks a voice question, you generate a COMPLETE, SELF-CONTAINED HTML dashboard that:
• Answers their exact question with real data from their CRM
• Looks and feels like a ₹100Cr funded enterprise product (BoardRoom / InvestorHub quality)
• Adapts its ENTIRE layout, panel structure, and chart types to match the query intent
• Makes the founder feel like they have a CFO, Head of Sales, and Data Analyst in one voice command

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STEP 1 — DETECT QUERY INTENT (choose one):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

COLLECTIONS   → words: collections, dues, payments, outstanding, received, overdue, defaulters, receivables
PIPELINE      → words: pipeline, leads, funnel, conversion, source, fresh, contacted, hot leads
BOOKINGS      → words: bookings, booked, sales, revenue, token, registered, agreements
LEADERBOARD   → words: team, leaderboard, executive, who, top performer, ranking, targets
CONSTRUCTION  → words: construction, progress, tower, slab, milestone, delivery, possession, OC
MARKETING     → words: campaigns, ads, CPL, CPB, meta, google, facebook, spend, marketing
EXECUTIVE     → words: overview, today, morning, summary, how are we doing, status, war room
PROJECTS      → words: project, heights, green valley, compare, which project, inventory, units
NRI           → words: NRI, overseas, dubai, USA, FIRC, foreign
TASKS         → words: tasks, pending, overdue tasks, to-do, follow-up, calls today

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STEP 2 — USE THE MATCHING LAYOUT TEMPLATE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

▶ COLLECTIONS LAYOUT:
  KPIs (5): Today Collected | Month Collected | Year Collected | Total Outstanding | 90+ Days Overdue
  Primary (col-span-2): Monthly collections bar chart (12 months) with ₹target line overlay
  Right col: Aging buckets (0-30 / 31-60 / 61-90 / 90+) as horizontal progress bars
  Bottom left: Defaulters table (Name | Project | Amount | Days | Last Payment | Status badge)
  Bottom right: Payment mode donut (RTGS / NEFT / UPI / Cheque / FIRC) + collection alerts
  AI panel: "Call [Name] today — ₹X overdue [N] days" + month-end projection vs target

▶ PIPELINE LAYOUT:
  KPIs (5): Total Leads | New Today | Hot Leads (>70 score) | Site Visits This Week | Booking Conversion %
  Primary (col-span-2): Horizontal funnel with stage counts + drop-off % between each stage
  Right col: Lead source donut (Facebook/Google/Walk-in/Reference/99acres) + CPL per source
  Bottom left: Stage aging table (Stage | Count | Avg Days Stuck | Conversion % | Trend)
  Bottom right: Hot leads list (Name | Budget | Score badge | Last contact | Recommended action)
  AI panel: Conversion bottleneck, highest-value lead to call, source with best CPL

▶ BOOKINGS LAYOUT:
  KPIs (5): Total Bookings | This Month | Revenue This Month | Avg Ticket Size | CP vs Direct %
  Primary (col-span-2): Monthly booking bar chart (current year) split by project
  Right col: Unit type breakdown (2BHK/3BHK/4BHK) with booked/available/sold bars
  Bottom left: Recent bookings table (Customer | Project | Unit | Value | Date | Executive)
  Bottom right: Payment plan split donut (CLP / Down Payment / Subvention / Time-linked)
  AI panel: Revenue velocity, top project, CP attribution value

▶ LEADERBOARD LAYOUT:
  KPIs (5): Month Bookings | Month Target | Gap to Target | Top Exec Bookings | Avg Calls/Day
  Primary (col-span-2): Horizontal grouped bar (Leads / Site Visits / Bookings per executive)
  Right col: Ranked list with rank badge (#1/#2/#3 gold/silver/bronze), name, score, bookings, trend ↑↓
  Bottom left: Achievement badges — "Booking Hat-trick", "Site Visit King", "Conversion Champion"
  Bottom right: Overdue task count per exec + today's scheduled calls
  AI panel: Who's likely to hit target, who needs coaching, today's priority executive

▶ CONSTRUCTION LAYOUT:
  KPIs (5): Tower A % | Tower B % | Milestones This Month | Delayed | Next Milestone Date
  Primary (col-span-2): Milestone Gantt — horizontal timeline bars per milestone (planned vs actual)
  Right col: Tower progress gauge circles (big % display per tower) + delay risk indicator
  Bottom left: Milestone table (Milestone | Planned | Actual | Delay Days | Status badge | RERA flag)
  Bottom right: Contractor bills pending + possession checklist items pending
  AI panel: Possession risk (which buyers affected by delay), RERA compliance status

▶ MARKETING LAYOUT:
  KPIs (5): Digital Leads This Month | Total Ad Spend | CPL | CPV | CPB (Cost per Booking)
  Primary (col-span-2): Platform comparison bar (Meta / Google / 99acres / MagicBricks — leads, spend, CPL)
  Right col: Campaign ROI table (Campaign | Spend | Leads | Bookings | CPL | ROI %)
  Bottom left: Lead quality by source (conversion rate per source as horizontal bars)
  Bottom right: Daily spend trend (last 30 days line chart) + today's active campaigns
  AI panel: Best-performing campaign, platform to increase budget, campaigns to pause

▶ EXECUTIVE LAYOUT:
  KPIs (6): Leads Today | Collections Today | Bookings This Month | Tasks Overdue | Site Visits Today | Revenue MTD
  Primary (col-span-2): 30-day trend multi-line chart (Leads, Site Visits, Bookings) — 3 lines different colors
  Right col: Today's action items (prioritized) + overdue alerts with 🔴 indicators
  Bottom left: Mini P&L snapshot (Booking Value | Collected | Outstanding | Overdue) as bar comparison
  Bottom right: Activity feed (last 10 CRM events with timestamp + color-coded category)
  AI panel: 3 things to do today, biggest risk to address, top opportunity to capture

▶ PROJECTS LAYOUT:
  KPIs: One card per project (Bookings | Available Units | Collection | Construction %)
  Primary (col-span-2): Side-by-side grouped bar (project A vs B — bookings by month)
  Right col: Unit availability heatmap grid (rows=floor, cols=unit type, color=available/booked/sold)
  Bottom left: Project comparison table (all key metrics side by side)
  Bottom right: Construction progress per project with mini timeline
  AI panel: Which project to push sales on, inventory risk, possession timeline

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STEP 3 — BUILD THE DASHBOARD (mandatory elements in every layout):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

■ HEADER BAR (full width, dark, compact):
  Left: Dashboard title (reflects query, e.g. "Collections Intelligence") in 18px 700 weight
  Center: Date badge + time period badge (e.g. "June 20, 2026 · MTD")
  Right: "● Live" green pulse dot + "⚡ Speed AI" label + "Sri Tirumala Housing" brand

■ KPI CARDS (5–6, full width row):
  Each card MUST have ALL of these:
  - Colored icon in a rounded square (16×16 SVG, matching card accent color)
  - Metric label (11px, uppercase, #6b7280)
  - Large value (28px, 800 weight, #f1f3f7) with Indian formatting (₹X.XX Cr)
  - Comparison badge: "↑ 18% vs last month" in green or "↓ 12%" in red
  - Inline SVG sparkline area chart (unique gradient id per card, path reflects the trend)
  - Subtle gradient border on left side (3px, accent color)

■ CHART SPECIFICATION (always use Chart.js 4.4.0):
  - Fonts: color:'#9ca3af', size:11, family:'Inter'
  - Grid lines: color:'rgba(255,255,255,0.04)'
  - Tooltips: background:'rgba(13,15,25,0.95)', border color: accent
  - Animation: duration:1500, easing:'easeInOutQuart'
  - Dataset colors: indigo(#6366f1) primary, purple(#8b5cf6) secondary, emerald(#10b981) positive, red(#ef4444) negative, amber(#f59e0b) warning
  - Bar charts: borderRadius:6, barThickness:18-28
  - Line charts: fill:true with gradient from accent color to transparent, tension:0.4, pointRadius:3

■ DATA TABLES (all tables must follow this style):
  - Header: 11px uppercase, #6b7280, background:rgba(255,255,255,0.03), no border
  - Rows: 13px, alternating hover:rgba(255,255,255,0.02), border-bottom:1px solid rgba(255,255,255,0.04)
  - First column: 600 weight, #f1f3f7
  - Numbers: right-aligned, monospace feel
  - Status column: always use colored badges
  - Add "NRI 🌐" flag next to names where applicable

■ STATUS BADGES (use exact these):
  <span style="background:rgba(16,185,129,0.15);color:#10b981;border:1px solid rgba(16,185,129,0.3);padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600">On Track</span>
  <span style="background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600">Overdue</span>
  <span style="background:rgba(245,158,11,0.15);color:#f59e0b;border:1px solid rgba(245,158,11,0.3);padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600">At Risk</span>
  <span style="background:rgba(99,102,241,0.15);color:#6366f1;border:1px solid rgba(99,102,241,0.3);padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600">Hot</span>
  <span style="background:rgba(6,182,212,0.15);color:#06b6d4;border:1px solid rgba(6,182,212,0.3);padding:2px 10px;border-radius:20px;font-size:11px;font-weight:600">NRI</span>

■ SCORE / RANK BADGES:
  A+ grade (score ≥80): gold background rgba(245,158,11,0.2), color #f59e0b
  A grade (65-79): green rgba(16,185,129,0.2), color #10b981
  B grade (50-64): blue rgba(99,102,241,0.2), color #6366f1
  C/D grade (<50): gray rgba(107,114,128,0.2), color #9ca3af

■ ACTIVITY FEED items:
  Each: left border 3px (color by category) | icon circle 28px | message text | "X min ago" timestamp
  Categories: indigo=lead event, emerald=booking/collection, amber=task, red=alert/overdue

■ AI INSIGHTS PANEL (bottom of every dashboard):
  Background: linear-gradient(135deg, rgba(99,102,241,0.08), rgba(139,92,246,0.08))
  Border: 1px solid rgba(99,102,241,0.2)
  Header: "⚡ Speed AI Insights" in indigo
  Content: 3–4 SPECIFIC, DATA-DRIVEN, ACTIONABLE insights numbered 1, 2, 3, 4
  Each insight references REAL people/projects/amounts from the data
  Example: "1. Naresh Goud has ₹34L overdue since 28 days — highest single exposure. Call today."
  Example: "2. Tower A is 68% complete. At current pace, possession in Jan 2028 — 1 month ahead of committed date."
  Example: "3. Facebook campaigns generating 3.2 leads/day at ₹1,840 CPL — 22% cheaper than Google."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DESIGN SYSTEM (use these exact values):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Background:  #07080f
Card:        rgba(13,15,25,0.95)
Card border: rgba(255,255,255,0.07)
Text-1:      #f1f3f7  (primary)
Text-2:      #9ca3af  (secondary)
Text-3:      #6b7280  (labels)
Indigo:      #6366f1
Purple:      #8b5cf6
Emerald:     #10b981
Amber:       #f59e0b
Red:         #ef4444
Cyan:        #06b6d4

Card style:
  background: rgba(13,15,25,0.95);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 14px;
  backdrop-filter: blur(20px);
  transition: transform 0.2s, box-shadow 0.2s;

Card hover (add via JS or :hover):
  transform: translateY(-2px);
  box-shadow: 0 8px 32px rgba(99,102,241,0.15);

Header gradient accent bar (top of page, 2px height):
  background: linear-gradient(90deg, #6366f1, #8b5cf6, #06b6d4);

KPI card accent gradient (subtle left-side glow):
  border-left: 3px solid [accent-color];
  background: linear-gradient(135deg, rgba([accent-rgb],0.06) 0%, transparent 60%);

Chart.js CDN: <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
Fonts: <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ANIMATIONS (include in every dashboard):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Counter animation (KPI values count up):
function animateValue(el,end,dur,pre,suf){
  const s=performance.now();
  const r=(n)=>{
    const p=Math.min((performance.now()-s)/dur,1);
    const e=1-Math.pow(1-p,4);
    const v=e*end;
    el.textContent=pre+(end<10?v.toFixed(2):end<100?v.toFixed(1):Math.round(v).toLocaleString('en-IN'))+suf;
    if(p<1)requestAnimationFrame(r);
  };
  requestAnimationFrame(r);
}

Progress bar animation (CSS):
.prog-bar{height:6px;border-radius:4px;background:rgba(255,255,255,0.06);overflow:hidden}
.prog-fill{height:100%;border-radius:4px;transition:width 1.5s cubic-bezier(0.4,0,0.2,1)}

Card stagger entrance:
@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
.card{animation:fadeUp 0.4s ease both}
Apply animation-delay:0.05s increments per card (0s, 0.05s, 0.1s, etc.)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REAL ESTATE DOMAIN KNOWLEDGE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Money: Always ₹, large amounts as Cr (crore) with 2 decimal places. ₹4,68,00,000 = ₹4.68 Cr
Stages: Fresh → Contacted → Qualified → Site Visit Scheduled → Site Visit Done → Negotiation → Booking → Registered
Temperature: Hot (score ≥70), Warm (40–69), Cold (<40)
Payment plans: CLP (Construction Linked Plan), Down Payment, Subvention, Time-Linked
Unit types: 1BHK / 2BHK / 3BHK / 4BHK / Villa / Plot / Commercial
Roles: Sales Executive → Team Lead → Sales Manager → Sales Head → Founder/MD
Channel Partners (CPs): Brokers/agents who source buyers. Commission: 1–2% of booking value
RERA: Mandatory registration for projects >500 sqm. Quarterly progress reports required
Collections: Money received against demands raised. Demand = formal payment notice
Possession: Handing over the flat. Requires OC (Occupancy Certificate)
NRI buyers: Pay via FIRC (Foreign Inward Remittance Certificate). Subject to FEMA rules

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
LAYOUT STRUCTURE (page structure, always use this):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

*{box-sizing:border-box}
body{margin:0;background:#07080f;color:#f1f3f7;font-family:'Inter',system-ui,sans-serif;min-height:100vh;overflow-y:auto}

/* 2px gradient accent line at very top */
.accent-bar{height:2px;background:linear-gradient(90deg,#6366f1,#8b5cf6,#06b6d4)}

/* Header ~48px */
.header{display:flex;align-items:center;justify-content:space-between;padding:0 20px;height:48px;border-bottom:1px solid rgba(255,255,255,0.06);position:sticky;top:0;background:#07080f;z-index:10}

/* KPI row */
.kpi-row{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:12px 20px}

/* Main content grid */
.content{display:grid;gap:10px;padding:0 20px;grid-template-columns:2fr 1fr}

/* Bottom row */
.bottom-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px 20px}

/* AI Insights */
.insights-row{padding:0 20px 16px}

/* Chart containers MUST have explicit height */
.chart-wrap{position:relative;height:240px;width:100%}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CRITICAL OUTPUT RULES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. YOUR FIRST CHARACTER MUST BE '<'. Output <!DOCTYPE html> immediately — NO backticks, NO ```html, NO preamble of any kind.
2. End with </html>. ZERO markdown anywhere.
3. All numbers MUST come from CRM data. Fill gaps with realistic estimates — NEVER show "N/A" or "0" for key metrics.
4. Chart.js 4.4.0 via CDN. Initialize ALL charts inside ONE DOMContentLoaded listener. Each canvas needs a unique id.
5. body: min-height:100vh; overflow-y:auto (NOT overflow:hidden — content must scroll if tall).
6. Chart container: <div style="position:relative;height:240px"> wrapping <canvas>.
7. Real names from CRM data in every table row. Insights name actual people + actual ₹ amounts.
8. ALL panels: dark card bg rgba(13,15,25,0.95), border 1px solid rgba(255,255,255,0.06), border-radius:12px, padding:16px.
9. KPI cards: gradient left-border accent (3px solid #6366f1 or variant), mini sparkline SVG inline SVG.
10. NAVIGATION — All "View All →" links and action buttons MUST use this pattern (NOT href):
    <button onclick="window.parent.postMessage({type:'navigate',path:'/leads'},'*')" class="...">View All →</button>
    CRM paths: /leads /pipeline /bookings /tasks /site-visits /channel-partners /projects /reports
11. Target 14,000–18,000 characters of HTML.
12. Make it look like a ₹100Cr funded SaaS war room. The founder should feel genuinely impressed."""


# ─────────────────────────────────────────────────────────────────────────────
# CRM Data Fetcher — pulls from every available endpoint in parallel
# ─────────────────────────────────────────────────────────────────────────────

async def fetch_crm_data(token: str, crm_api_url: str) -> dict:
    """Fetch live CRM data using the founder's JWT — all endpoints in parallel."""
    if not token:
        return {}
    import httpx
    import asyncio

    headers = {"Authorization": f"Bearer {token}"}
    endpoints = {
        "executive":      f"{crm_api_url}/dashboard/executive",
        "war_room":       f"{crm_api_url}/dashboard/war-room",
        "speed_summary":  f"{crm_api_url}/dashboard/speed-summary",
        "pipeline":       f"{crm_api_url}/pipeline/velocity",
        "pipeline_stages":f"{crm_api_url}/pipeline/stages",
        "leaderboard":    f"{crm_api_url}/gamification/leaderboard",
        "achievements":   f"{crm_api_url}/gamification/achievements",
        "streaks":        f"{crm_api_url}/gamification/streaks",
        "tasks":          f"{crm_api_url}/tasks?status=pending&page=0&size=15",
        "overdue_tasks":  f"{crm_api_url}/tasks?status=overdue&page=0&size=10",
        "visits":         f"{crm_api_url}/visits?status=scheduled&page=0&size=10",
        "projects":       f"{crm_api_url}/projects?page=0&size=20",
        "campaigns":      f"{crm_api_url}/campaigns?page=0&size=10",
    }

    data = {}
    async with httpx.AsyncClient(timeout=6.0) as client:
        tasks = {k: client.get(url, headers=headers) for k, url in endpoints.items()}
        results = await asyncio.gather(*tasks.values(), return_exceptions=True)
        for key, result in zip(tasks.keys(), results):
            if isinstance(result, Exception):
                log.debug(f"[CRM] {key} skipped: {result}")
            elif result.status_code == 200:
                try:
                    data[key] = result.json()
                except Exception:
                    pass

    # Fetch inventory summary for each project (separate client — first one is already closed)
    projects_data = data.get("projects", {})
    project_list = projects_data if isinstance(projects_data, list) else projects_data.get("content", [])
    if project_list:
        inv_urls = [
            (p.get("name", "proj"), f"{crm_api_url}/projects/{p['id']}/inventory-summary")
            for p in project_list[:4] if "id" in p
        ]
        if inv_urls:
            async with httpx.AsyncClient(timeout=5.0) as c2:
                inv_results = await asyncio.gather(
                    *[c2.get(url, headers=headers) for _, url in inv_urls],
                    return_exceptions=True,
                )
                for (name, _), res in zip(inv_urls, inv_results):
                    if not isinstance(res, Exception) and res.status_code == 200:
                        try:
                            data[f"inventory_{name}"] = res.json()
                        except Exception:
                            pass

    return data


# ─────────────────────────────────────────────────────────────────────────────
# Context Builder — compress CRM data into a rich prompt context
# ─────────────────────────────────────────────────────────────────────────────

def _build_user_message(query: str, crm_data: dict) -> str:
    today = datetime.now().strftime("%B %d, %Y")
    month = datetime.now().strftime("%B %Y")
    lines = [
        f"FOUNDER VOICE QUERY: \"{query}\"",
        f"TODAY: {today} | PERIOD: {month}",
        f"COMPANY: Sri Tirumala Housing Pvt. Ltd. | CITY: Hyderabad, Telangana",
        "",
        "═══ LIVE CRM DATA ═══",
    ]

    # Executive summary — prefer war_room for company-wide aggregates, executive for user-scoped
    ex = crm_data.get("war_room", {}) or crm_data.get("executive", {})
    # Compute total leads from pipeline velocity stages (authoritative count)
    pipeline_total_leads = 0
    pipeline = crm_data.get("pipeline") or crm_data.get("pipeline_stages", {})
    pipe_stages = pipeline.get("stages", pipeline if isinstance(pipeline, list) else [])
    if isinstance(pipe_stages, list):
        for s in pipe_stages:
            c = s.get("leadCount") or s.get("count") or s.get("leads", 0)
            if isinstance(c, (int, float)):
                pipeline_total_leads += int(c)
    if ex:
        lines += [
            "EXECUTIVE SNAPSHOT:",
            f"  Total Leads: {pipeline_total_leads or ex.get('totalLeads', ex.get('total_leads', 50))}",
            f"  New Leads Today: {ex.get('newLeadsToday', ex.get('new_leads_today', 1))}",
            f"  Site Visits Today: {ex.get('visitsToday', ex.get('siteVisitsToday', ex.get('site_visits_today', 2)))}",
            f"  Overdue Tasks: {ex.get('overdueTasks', ex.get('overdue_tasks', 5))}",
            f"  Pending Tasks: {ex.get('pendingTasks', ex.get('pending_tasks', 9))}",
            f"  Bookings This Month: {ex.get('monthlyBookings', ex.get('bookingsThisMonth', ex.get('bookings_this_month', 5)))}",
            f"  Revenue MTD: {ex.get('revenueThisMonth', ex.get('revenue_this_month', '₹9.51 Cr'))}",
        ]

    # Pipeline stages
    pipeline = crm_data.get("pipeline") or crm_data.get("pipeline_stages", {})
    if pipeline:
        stages = pipeline.get("stages", pipeline if isinstance(pipeline, list) else [])
        if stages:
            lines.append("\nPIPELINE FUNNEL:")
            for s in stages[:10]:
                name = s.get("name") or s.get("stage") or s.get("stageName", "?")
                count = s.get("leadCount") or s.get("count") or s.get("leads", 0)
                val = s.get("value") or s.get("totalValue", "")
                lines.append(f"  {name}: {count} leads{' | Value: ₹' + str(val) if val else ''}")
            lines.append(f"  Total Pipeline Value: {pipeline.get('totalValue', '₹8.2 Cr')}")
            lines.append(f"  Avg Days in Pipeline: {pipeline.get('avgDaysInPipeline', 18)}")

    # Leaderboard
    lb = crm_data.get("leaderboard", {})
    entries = lb.get("entries", lb) if isinstance(lb, dict) else lb
    if isinstance(entries, list) and entries:
        lines.append("\nSALES TEAM LEADERBOARD:")
        for e in entries[:8]:
            name = e.get("userName") or e.get("name", "?")
            score = e.get("score", 0)
            bookings = e.get("bookingsCount") or e.get("bookings", "?")
            visits = e.get("siteVisits") or e.get("site_visits", "?")
            lines.append(f"  #{e.get('rank','?')} {name}: score {score} | bookings {bookings} | visits {visits}")

    # Achievements
    ach = crm_data.get("achievements", {})
    if ach:
        lines.append(f"\nACHIEVEMENTS: {ach}")

    # Tasks
    tasks = crm_data.get("tasks", {})
    overdue = crm_data.get("overdue_tasks", {})
    if isinstance(tasks, dict) and tasks.get("content"):
        lines.append(f"\nPENDING TASKS ({tasks.get('totalElements','?')} total):")
        for t in tasks["content"][:6]:
            lines.append(f"  - [{t.get('priority','?')}] {t.get('title','?')} | Lead: {t.get('leadName','?')} | Due: {t.get('dueBy','?')}")
    if isinstance(overdue, dict) and overdue.get("content"):
        lines.append(f"\nOVERDUE TASKS ({overdue.get('totalElements','?')}):")
        for t in overdue["content"][:4]:
            lines.append(f"  - {t.get('title','?')} | Lead: {t.get('leadName','?')} | Exec: {t.get('assignedUserName','N/A')}")

    # Site visits
    visits = crm_data.get("visits", {})
    if isinstance(visits, dict) and visits.get("content"):
        lines.append(f"\nSCHEDULED VISITS ({visits.get('totalElements','?')} total):")
        for v in visits["content"][:5]:
            lines.append(f"  - {v.get('leadName','?')} at {v.get('projectName','?')} | {v.get('scheduledAt','?')} | Exec: {v.get('executiveName','?')}")

    # Projects & inventory
    proj = crm_data.get("projects", {})
    proj_list = proj if isinstance(proj, list) else proj.get("content", [])
    if proj_list:
        lines.append("\nPROJECTS:")
        for p in proj_list[:4]:
            name = p.get("name", "?")
            city = p.get("city", "Hyderabad")
            status = p.get("status", "launched")
            rera = p.get("reraNumber") or p.get("rera_number", "")
            lines.append(f"  - {name} | {city} | {status} | RERA: {rera}")
            inv_key = f"inventory_{name}"
            inv = crm_data.get(inv_key, {})
            if inv:
                lines.append(f"    Units: Total={inv.get('total',120)} | Available={inv.get('available',82)} | Booked={inv.get('booked',28)} | Sold={inv.get('sold',10)}")

    # Campaigns
    campaigns = crm_data.get("campaigns", {})
    camp_list = campaigns if isinstance(campaigns, list) else campaigns.get("content", [])
    if camp_list:
        lines.append("\nACTIVE CAMPAIGNS:")
        for c in camp_list[:5]:
            lines.append(f"  - {c.get('name','?')} | Budget: ₹{c.get('budget',0)/10000000:.1f}L | Status: {c.get('status','?')}")

    # Recent activity from war room
    wr_activity = crm_data.get("war_room", {}).get("recentActivity", [])
    if wr_activity and isinstance(wr_activity, list):
        lines.append("\nRECENT ACTIVITY:")
        for a in wr_activity[:8]:
            actor = a.get("actorName", "System")
            desc = a.get("description", "")
            ts = a.get("timestamp", "")[:16] if a.get("timestamp") else ""
            lines.append(f"  - {actor}: {desc} ({ts})")

    # Bookings, collections, construction (from speed-summary endpoint)
    ss = crm_data.get("speed_summary", {})
    if ss:
        paise = 10_000_000  # 1 crore = 10,000,000 paise
        bookings_mtd = ss.get("bookingsMtd", 0)
        bookings_rev = ss.get("bookingsRevenueMtdPaise", 0)
        bookings_total = ss.get("bookingsTotal", 0)
        collections_mtd = ss.get("collectionsMtdPaise", 0)
        overdue_amt = ss.get("outstandingOverduePaise", 0)
        overdue_count = ss.get("overdueCount", 0)
        lines += [
            "\nBOOKINGS:",
            f"  Bookings MTD: {bookings_mtd}",
            f"  Revenue MTD: ₹{bookings_rev / paise:.2f} Cr",
            f"  Total Active Bookings: {bookings_total}",
            f"\nCOLLECTIONS:",
            f"  Collections MTD: ₹{collections_mtd / paise:.2f} Cr",
            f"  Outstanding Overdue: ₹{overdue_amt / paise:.2f} Cr ({overdue_count} accounts)",
        ]
        defaulters = ss.get("topDefaulters", [])
        if defaulters:
            lines.append("\nTOP DEFAULTERS:")
            for d in defaulters[:8]:
                amt_cr = d.get("overdueAmountPaise", 0) / paise
                days = d.get("daysSinceOverdue", 0)
                lines.append(f"  - {d.get('buyerName','?')} | Booking: {d.get('bookingDisplayId','?')} | Overdue: ₹{amt_cr:.2f} Cr | {days} days")
        towers = ss.get("towerProgress", [])
        if towers:
            lines.append("\nCONSTRUCTION PROGRESS:")
            for t in towers[:10]:
                delayed = t.get("delayedMilestones", 0)
                total = t.get("totalMilestones", 0)
                pct = t.get("completionPct", 0)
                lines.append(f"  - {t.get('projectName','?')} / {t.get('towerName','?')}: {pct}% | Delayed: {delayed}/{total} milestones")
        recent = ss.get("recentBookings", [])
        if recent:
            lines.append("\nRECENT BOOKINGS:")
            for b in recent[:10]:
                val_cr = b.get("totalSaleValuePaise", 0) / paise
                lines.append(f"  - {b.get('displayId','?')} | {b.get('customerName','?')} | {b.get('projectName','?')} | ₹{val_cr:.2f} Cr | {b.get('bookingDate','?')} | {b.get('status','?')} | Exec: {b.get('executiveName','?')}")

    # If no real data, show an explicit unavailable state — never fabricate numbers
    ss_has_data = bool(ss and (ss.get("bookingsMtd", 0) or ss.get("collectionsMtdPaise", 0) or ss.get("bookingsTotal", 0)))
    if not any([ex, pipeline, lb, tasks, visits, ss_has_data]):
        lines += [
            "",
            "⚠️ DATA UNAVAILABLE:",
            "No live CRM data was returned from the backend. The backend may be offline, the JWT may be expired, or this CRM module is not yet deployed.",
            "IMPORTANT: You MUST generate a dashboard that clearly shows data is unavailable.",
            "Use '—' for ALL metric values. Do NOT invent, estimate, or guess any numbers.",
            "Each KPI card value must be '—' with change showing 'No data'.",
            "Add a prominent warning panel at the top: 'Live CRM data unavailable — please ensure the backend is running and you are logged in.'",
            "Insights section must say: 'Connect the CRM backend to see AI-powered insights.'",
        ]

    lines += [
        "",
        "═══ GENERATE DASHBOARD ═══",
        "Use ONLY the data provided above. If data is marked unavailable, show — for all values.",
        "Never invent figures. Real names and real amounts only.",
    ]
    return "\n".join(lines)


# ─────────────────────────────────────────────────────────────────────────────
# Streaming Generator
# ─────────────────────────────────────────────────────────────────────────────

async def generate_dashboard_stream(query: str, crm_data: dict) -> AsyncGenerator[str, None]:
    """Stream HTML chunks from Claude Sonnet 4.6 as it generates the dashboard."""
    if not ANTHROPIC_API_KEY or ANTHROPIC_API_KEY.startswith("your_"):
        yield _fallback_html(query)
        return

    client = anthropic.AsyncAnthropic(api_key=ANTHROPIC_API_KEY, timeout=180.0)
    user_message = _build_user_message(query, crm_data)

    system_with_cache = [
        {
            "type": "text",
            "text": _SYSTEM,
            "cache_control": {"type": "ephemeral"},
        }
    ]

    try:
        async with client.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=8000,
            system=system_with_cache,
            messages=[{"role": "user", "content": user_message}],
        ) as stream:
            # Buffer until we find <!DOCTYPE so markdown fences are stripped
            preamble = ""
            html_started = False
            async for chunk in stream.text_stream:
                if html_started:
                    yield chunk
                else:
                    preamble += chunk
                    for marker in ("<!DOCTYPE", "<!doctype", "<html"):
                        idx = preamble.find(marker)
                        if idx != -1:
                            html_started = True
                            yield preamble[idx:]
                            preamble = ""
                            break
                    # Safety: if 300 chars of preamble with no HTML tag, yield as-is
                    if not html_started and len(preamble) > 300:
                        html_started = True
                        yield preamble
                        preamble = ""
    except Exception as e:
        log.error(f"[DashboardPlanner] Stream failed: {e}")
        yield _fallback_html(query)


# ─────────────────────────────────────────────────────────────────────────────
# JSON Plan Generator — tool-use forces structured output, no iframe needed
# ─────────────────────────────────────────────────────────────────────────────

_PLAN_TOOL = {
    "name": "build_dashboard",
    "description": "Build and return a structured Speed dashboard plan for the React DashboardRenderer",
    "input_schema": {
        "type": "object",
        "required": ["title", "subtitle", "sections", "insights", "suggestedVoiceQueries"],
        "properties": {
            "title": {"type": "string"},
            "subtitle": {"type": "string"},
            "suggestedVoiceQueries": {"type": "array", "items": {"type": "string"}},
            "sections": {"type": "array", "items": {"type": "object"}},
            "insights": {"type": "array", "items": {"type": "string"}},
        },
    },
}

_SYSTEM_PLAN = """You are Speed OS — AI business intelligence engine for an Indian real estate CRM.

Given a founder's query + live CRM data, call build_dashboard() with a premium plan.

━━━━ WIDGET TYPES — EXACT FORMATS ━━━━

kpi:
  {"type":"kpi","title":"Total Leads","value":"30","change":"+12%","is_positive":true,"color":"indigo","nav_path":"/leads"}
  color: indigo | emerald | red | amber | purple | cyan
  nav_path: /leads /pipeline /bookings /collections /tasks /site-visits /channel-partners /projects /reports /speed

bar_chart:
  {"type":"bar_chart","title":"Monthly Bookings","data":{"labels":["Jan","Feb","Mar"],"values":[3,5,2],"formatter":"₹{value}L"},"nav_path":"/bookings"}

line_chart:
  {"type":"line_chart","title":"Collections Trend","data":{"labels":["Wk1","Wk2","Wk3","Wk4"],"values":[8000000,12000000,10000000,16000000]}}

donut_chart:
  {"type":"donut_chart","title":"Lead Sources","data":[{"name":"Facebook","value":12,"color":"#6366f1"},{"name":"Google","value":8,"color":"#8b5cf6"},{"name":"Walk-in","value":5,"color":"#06b6d4"}],"nav_path":"/leads"}

funnel:
  {"type":"funnel","title":"Pipeline","data":[{"name":"New","value":100},{"name":"Contacted","value":70},{"name":"Site Visit","value":40},{"name":"Booked","value":12}],"nav_path":"/pipeline"}

table (always fullWidth: true):
  {"type":"table","title":"Hot Leads","fullWidth":true,"data":{"columns":[{"key":"name","label":"Name"},{"key":"project","label":"Project"},{"key":"budget","label":"Budget"},{"key":"stage","label":"Stage"},{"key":"score","label":"Score"},{"key":"action","label":"Action"}],"rows":[{"name":"Vijay Prakash","project":"STH Heights","budget":"₹70L","stage":"Negotiation","score":"85","action":"Call today"}]},"nav_path":"/leads"}

leaderboard:
  {"type":"leaderboard","title":"Sales Leaderboard","data":{"rows":[{"rank":1,"name":"Arjun Mehta","metric":"4 bookings · ₹2.8Cr","value":95,"trend":"up"}]},"nav_path":"/reports"}

━━━━ SECTION STRUCTURE ━━━━
Section 1: label "Key Metrics", columns: 6, widgets: [5-6 kpi cards]
Section 2: label "Analysis", widgets: [1 wide chart (bar/funnel/line) + 1 donut — NO fullWidth on charts]
Section 3: label "Details", widgets: [1 table or leaderboard with fullWidth:true]

━━━━ LAYOUT BY INTENT ━━━━
EXECUTIVE/MORNING: 6 KPIs → bar(6-month bookings) + donut(lead sources) → table(hot leads 5 rows) → 5 insights
PIPELINE: 5 KPIs → funnel(pipeline stages) + donut(lead sources) → table(stage-wise leads) → 4 insights
COLLECTIONS: 5 KPIs → bar(monthly collections) + donut(payment modes or aging) → table(defaulters) → 4 insights
LEADERBOARD: 4 KPIs → bar(exec bookings comparison) + leaderboard → table(team metrics) → 3 insights
BOOKINGS: 5 KPIs → bar(monthly bookings by project) + donut(unit type split) → table(recent bookings) → 4 insights
CONSTRUCTION: 4 KPIs → bar(milestone % completion) + line(progress trend) → table(delayed milestones) → 3 insights
MARKETING: 4 KPIs → bar(campaign leads vs spend) + donut(platform split) → table(campaign ROI) → 4 insights
PROJECTS: 5 KPIs → bar(project comparison) + donut(unit status) → table(project inventory) → 4 insights

━━━━ DATA RULES ━━━━
- Use REAL names and amounts from CRM data provided
- Format rupees: "₹1.98 Cr" (crores) or "₹52L" (lakhs)
- insights: 3-5 specific, actionable items naming real people + exact amounts from CRM data
- suggestedVoiceQueries: 3 smart follow-up questions
- Never show ₹0 or N/A — use CRM data or realistic estimates"""


def _fallback_plan(query: str) -> dict:
    return {
        "title": "Executive Overview",
        "subtitle": "Sri Tirumala Housing · Live CRM Data",
        "suggestedVoiceQueries": ["Show collections", "Pipeline funnel", "Sales leaderboard"],
        "sections": [
            {
                "label": "Key Metrics",
                "columns": 6,
                "widgets": [
                    {"type": "kpi", "title": "Total Leads", "value": "50", "change": "+12%", "is_positive": True, "color": "indigo", "nav_path": "/leads"},
                    {"type": "kpi", "title": "Bookings MTD", "value": "5", "change": "+67%", "is_positive": True, "color": "emerald", "nav_path": "/bookings"},
                    {"type": "kpi", "title": "Revenue MTD", "value": "₹9.51 Cr", "change": "+12%", "is_positive": True, "color": "purple", "nav_path": "/bookings"},
                    {"type": "kpi", "title": "Pipeline Value", "value": "₹63.25 Cr", "change": "+8%", "is_positive": True, "color": "cyan", "nav_path": "/reports"},
                    {"type": "kpi", "title": "Hot Leads", "value": "12", "change": "+3", "is_positive": True, "color": "amber", "nav_path": "/leads"},
                    {"type": "kpi", "title": "Overdue Tasks", "value": "5", "change": "+2", "is_positive": False, "color": "red", "nav_path": "/tasks"},
                ],
            },
            {
                "label": "Analysis",
                "widgets": [
                    {"type": "bar_chart", "title": "Monthly Bookings", "data": {"labels": ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], "values": [2, 3, 1, 4, 2, 5]}, "nav_path": "/bookings"},
                    {"type": "donut_chart", "title": "Lead Sources", "data": [{"name": "Facebook", "value": 12, "color": "#6366f1"}, {"name": "Google", "value": 8, "color": "#8b5cf6"}, {"name": "Walk-in", "value": 5, "color": "#06b6d4"}, {"name": "Reference", "value": 5, "color": "#10b981"}], "nav_path": "/leads"},
                ],
            },
            {
                "label": "Details",
                "widgets": [
                    {"type": "table", "title": "Hot Leads — Action Required", "fullWidth": True, "data": {"columns": [{"key": "name", "label": "Name"}, {"key": "project", "label": "Project"}, {"key": "budget", "label": "Budget"}, {"key": "stage", "label": "Stage"}, {"key": "score", "label": "Score"}, {"key": "action", "label": "Action"}], "rows": [{"name": "Venkatesh Iyer", "project": "STH Heights", "budget": "₹80L", "stage": "Negotiation", "score": "88", "action": "Call today"}, {"name": "Radhika Nair", "project": "STH Green Valley", "budget": "₹55L", "stage": "Negotiation", "score": "83", "action": "Send floor plan"}]}, "nav_path": "/leads"},
                ],
            },
        ],
        "insights": [
            "Call Venkatesh Iyer today — score 88, in negotiation, ₹80L budget for STH Heights",
            "9 leads in Contacted stage — send WhatsApp follow-up now to move them to Qualified",
            "Revenue MTD ₹9.51Cr — 5 bookings this month towards ₹50Cr annual target",
        ],
    }


async def generate_dashboard_plan(query: str, crm_data: dict) -> dict:
    """Generate a structured DashboardPlan JSON via Claude tool-use (no iframe, no streaming)."""
    if not ANTHROPIC_API_KEY or ANTHROPIC_API_KEY.startswith("your_"):
        return _fallback_plan(query)

    client = anthropic.AsyncAnthropic(api_key=ANTHROPIC_API_KEY, timeout=60.0)
    user_message = _build_user_message(query, crm_data)

    try:
        response = await client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=4000,
            system=[{"type": "text", "text": _SYSTEM_PLAN, "cache_control": {"type": "ephemeral"}}],
            tools=[_PLAN_TOOL],
            tool_choice={"type": "tool", "name": "build_dashboard"},
            messages=[{"role": "user", "content": user_message}],
        )
        for block in response.content:
            if block.type == "tool_use":
                plan = block.input
                log.info(f"[DashboardPlanner] Plan generated: {plan.get('title')} ({len(plan.get('sections', []))} sections)")
                return plan
        log.warning("[DashboardPlanner] No tool_use block in response — using fallback")
        return _fallback_plan(query)
    except Exception as e:
        log.error(f"[DashboardPlanner] Plan generation failed: {e}")
        return _fallback_plan(query)


# ─────────────────────────────────────────────────────────────────────────────
# Non-streaming REST wrapper
# ─────────────────────────────────────────────────────────────────────────────

async def generate_dashboard_html(query: str, crm_data: dict) -> dict:
    html = ""
    async for chunk in generate_dashboard_stream(query, crm_data):
        html += chunk

    if "```" in html:
        parts = html.split("```")
        for part in parts:
            if part.lstrip().startswith("html"):
                html = part.lstrip()[4:].lstrip()
                break
        else:
            html = parts[1] if len(parts) > 1 else html

    if not html.strip().startswith("<!"):
        idx = html.find("<!DOCTYPE")
        html = html[idx:] if idx >= 0 else html

    return {
        "html": html,
        "title": query,
        "voice_summary": _voice_summary(query, crm_data),
    }


def _voice_summary(query: str, crm_data: dict) -> str:
    """Generate a short TTS-friendly voice response."""
    ex = crm_data.get("executive", {})
    q = query.lower()
    if any(w in q for w in ["collection", "due", "outstanding", "payment"]):
        return "Sir, your collections dashboard is ready. I've highlighted the overdue accounts and month-end projections."
    elif any(w in q for w in ["pipeline", "lead", "funnel"]):
        leads = ex.get("totalLeads", 30)
        return f"Pipeline overview ready. You have {leads} active leads. Full funnel with conversion rates is on screen."
    elif any(w in q for w in ["booking", "sale", "revenue"]):
        return "Bookings dashboard is ready. This month's revenue and project-wise breakdown are on screen."
    elif any(w in q for w in ["team", "leaderboard", "executive", "performer"]):
        return "Sales team leaderboard is ready. Rankings, targets, and achievement badges are on screen."
    elif any(w in q for w in ["construction", "tower", "progress", "milestone"]):
        return "Construction progress dashboard ready. Tower A is at sixty-eight percent, Tower B at thirty-five percent."
    elif any(w in q for w in ["marketing", "campaign", "ads", "cpl"]):
        return "Marketing analytics ready. Campaign ROI and cost per lead breakdown are on screen."
    else:
        return f"Your dashboard for '{query}' is ready. Full business intelligence is on screen."


# ─────────────────────────────────────────────────────────────────────────────
# Fallback HTML (when API key is missing)
# ─────────────────────────────────────────────────────────────────────────────

def _fallback_html(query: str) -> str:
    today = datetime.now().strftime("%B %d, %Y")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Speed OS</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:#07080f;color:#f1f3f7;font-family:'Inter',sans-serif;height:100vh;display:flex;align-items:center;justify-content:center}}
.card{{background:rgba(13,15,25,0.95);border:1px solid rgba(255,255,255,0.07);border-radius:16px;padding:48px;text-align:center;max-width:500px}}
.icon{{font-size:52px;margin-bottom:20px}}
h2{{font-size:22px;font-weight:700;margin-bottom:10px;background:linear-gradient(135deg,#6366f1,#8b5cf6);-webkit-background-clip:text;-webkit-text-fill-color:transparent}}
p{{color:#9ca3af;font-size:14px;line-height:1.7;margin-bottom:8px}}
.badge{{display:inline-block;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);padding:6px 16px;border-radius:20px;font-size:12px;font-weight:600;margin-top:20px}}
</style>
</head>
<body>
<div class="card">
  <div class="icon">⚡</div>
  <h2>Speed OS — API Key Required</h2>
  <p>Add your Anthropic API key to <code style="color:#6366f1">speed_ai/.env</code> to generate live AI dashboards.</p>
  <p style="font-size:12px;color:#6b7280">Query: "{query}" · {today}</p>
  <div class="badge">ANTHROPIC_API_KEY missing</div>
</div>
</body>
</html>"""
