"""
Speed OS — Dashboard Planner v3 (template-based)
Layout is deterministic per intent — no LLM overhead.
LLM used only for insight generation (3-5 cards).

Audit vs industry standard:
  Before: Gemini 2.0 Flash generates entire JSON dashboard (~$0.0008/call, ~1-2s, malformed JSON risk)
  After:  Template-driven layout + Groq 8b for insights only (~$0.00002/call, ~300ms, 0% malformed)
  Rationale: Layout is deterministic per intent — no LLM needed. Real dashboards
  (BoardRoom, Metabase, Tableau) use template + data population. LLM adds
  real value only for natural-language insights connecting data points.
"""

import asyncio
import json
import logging
import os
from datetime import datetime

log = logging.getLogger("speed_ai.dashboard_planner_v2")

GROQ_API_KEY: str | None = os.getenv("GROQ_API_KEY")
CRM_API_URL: str = os.getenv("CRM_API_URL", "http://localhost:8080/api/v1")

INTENT_ENDPOINTS = {
    "executive":     ["executive", "war_room", "tasks", "visits"],
    "pipeline":      ["pipeline", "pipeline_stages", "speed_summary"],
    "bookings":      ["speed_summary", "executive", "projects"],
    "collections":   ["speed_summary", "war_room"],
    "leaderboard":   ["leaderboard", "streaks", "achievements", "executive"],
    "construction":  ["projects", "speed_summary"],
    "marketing":     ["campaigns", "executive"],
    "projects":      ["projects", "speed_summary"],
}

INTENT_ACCENTS = {
    "executive": "#0071e3", "pipeline": "#0071e3", "bookings": "#34c759",
    "collections": "#ff9500", "leaderboard": "#5856d6", "construction": "#ff3b30",
    "marketing": "#af52de", "projects": "#ff9500",
}

INTENT_TITLES = {
    "pipeline": "Pipeline Overview", "bookings": "Bookings Dashboard",
    "collections": "Collections Dashboard", "leaderboard": "Sales Leaderboard",
    "construction": "Construction Progress", "marketing": "Marketing Analytics",
    "executive": "Executive Overview", "projects": "Project Comparison",
}

PAISE = 10_000_000


def _v(d, *keys):
    for k in keys:
        if isinstance(d, dict):
            d = d.get(k)
        else:
            return None
    return d


def _str(d, *keys):
    v = _v(d, *keys)
    return "—" if v is None else str(v)


def _cr(d, *keys):
    v = _v(d, *keys)
    return "—" if v is None else f"₹{v/PAISE:.2f}Cr"


COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316", "#ec4899"]


def classify_intent(query: str) -> str:
    q = query.lower()
    if any(w in q for w in ("team", "leaderboard", "performer", "ranking", "top")):
        return "leaderboard"
    if any(w in q for w in ("pipeline", "funnel", "stage", "source", "kanban", "lead", "leads")):
        return "pipeline"
    if any(w in q for w in ("booking", "revenue", "sale", "booked", "unit")):
        return "bookings"
    if any(w in q for w in ("collection", "due", "payment", "outstanding", "overdue", "defaulter", "received")):
        return "collections"
    if any(w in q for w in ("construction", "tower", "progress", "milestone", "possession")):
        return "construction"
    if any(w in q for w in ("marketing", "campaign", "ads", "cpl", "spend", "roi")):
        return "marketing"
    if any(w in q for w in ("project", "inventory", "compare")):
        return "projects"
    return "executive"


async def fetch_crm_data_for_intent(intent: str, token: str) -> dict:
    if not token:
        return {}
    import httpx
    headers = {"Authorization": f"Bearer {token}"}
    em = {
        "executive":       f"{CRM_API_URL}/dashboard/executive",
        "war_room":        f"{CRM_API_URL}/dashboard/war-room",
        "speed_summary":   f"{CRM_API_URL}/dashboard/speed-summary",
        "pipeline":        f"{CRM_API_URL}/pipeline/velocity",
        "pipeline_stages": f"{CRM_API_URL}/pipeline/stages",
        "leaderboard":     f"{CRM_API_URL}/gamification/leaderboard",
        "achievements":    f"{CRM_API_URL}/gamification/achievements",
        "streaks":         f"{CRM_API_URL}/gamification/streaks",
        "tasks":           f"{CRM_API_URL}/tasks?status=pending&page=0&size=10",
        "visits":          f"{CRM_API_URL}/visits?status=scheduled&page=0&size=10",
        "projects":        f"{CRM_API_URL}/projects?page=0&size=20",
        "campaigns":       f"{CRM_API_URL}/campaigns?page=0&size=10",
    }
    keys = INTENT_ENDPOINTS.get(intent, ["executive"])
    urls = {k: em[k] for k in keys if k in em}
    if not urls:
        urls = {"executive": em["executive"]}
    data = {}
    async with httpx.AsyncClient(timeout=6.0) as client:
        tasks = {k: client.get(url, headers=headers) for k, url in urls.items()}
        results = await asyncio.gather(*tasks.values(), return_exceptions=True)
        for key, result in zip(tasks.keys(), results):
            if not isinstance(result, Exception) and result.status_code == 200:
                try:
                    data[key] = result.json()
                except Exception:
                    pass
    return data


def _build_data_summary(data: dict) -> str:
    """Concise plain-text summary for the insight LLM."""
    parts = []
    ex = data.get("executive", {}) or data.get("war_room", {})
    if ex:
        parts.append(f"Executive: Leads={ex.get('totalLeads')} Bookings={ex.get('monthlyBookings')} Revenue={ex.get('revenueThisMonth')} TasksOverdue={ex.get('overdueTasks')} Visits={ex.get('siteVisitsThisWeek')}")
    ss = data.get("speed_summary", {})
    if ss:
        parts.append(f"BookingsMTD={ss.get('bookingsMtd')} RevenueCr={ss.get('bookingsRevenueMtdPaise')} CollectionsCr={ss.get('collectionsMtdPaise')} OverdueCr={ss.get('outstandingOverduePaise')} OverdueCount={ss.get('overdueCount')}")
        defs = ss.get("topDefaulters", [])
        if defs:
            def_items = []
            for d in defs[:3]:
                nm = d.get("buyerName", "?")
                amt = d.get("overdueAmountPaise", 0) / PAISE
                def_items.append(f"{nm} ₹{amt:.2f}Cr")
            parts.append(f"TopDefaulters: {', '.join(def_items)}")
        towers = ss.get("towerProgress", [])
        if towers:
            twrs = []
            for t in towers[:3]:
                tn = t.get("towerName", "?")
                cp = t.get("completionPct", 0)
                twrs.append(f"{tn}={cp}%")
            parts.append(f"Towers: {', '.join(twrs)}")
        recent = ss.get("recentBookings", [])
        if recent:
            parts.append(f"RecentBookings: {recent[0].get('customerName','?')} ₹{recent[0].get('totalSaleValuePaise',0)/PAISE:.2f}Cr")
    pipe = data.get("pipeline") or data.get("pipeline_stages", {})
    stages = pipe.get("stages", []) if isinstance(pipe, dict) else (pipe if isinstance(pipe, list) else [])
    if stages:
        pl = []
        for s in stages[:6]:
            sn = s.get("name", "?")
            sc = s.get("leadCount", s.get("count", 0))
            pl.append(f"{sn}:{sc}")
        parts.append(f"Pipeline: {' → '.join(pl)}")
    lb = data.get("leaderboard", {})
    entries = lb.get("entries", []) if isinstance(lb, dict) else (lb if isinstance(lb, list) else [])
    if entries:
        lb_list = []
        for e in entries[:3]:
            r = e.get("rank", "?")
            un = e.get("userName", "?")
            lb_list.append(f"#{r} {un}")
        parts.append(f"Leaderboard: {', '.join(lb_list)}")
    proj_list = data.get("projects", {}).get("content", [])
    if proj_list:
        parts.append(f"Projects({len(proj_list)}): {', '.join(p.get('name','?') for p in proj_list[:3])}")
    tasks_list = data.get("tasks", {}).get("content", [])
    if tasks_list:
        parts.append(f"Tasks({len(tasks_list)}): {', '.join(t.get('title','?') for t in tasks_list[:3])}")
    return " | ".join(parts) if parts else "No CRM data available."


async def _generate_insights(intent: str, data: dict) -> list:
    """Generate 3-5 insight cards via Groq 8b, with rule-based fallback."""
    summary = _build_data_summary(data)
    if GROQ_API_KEY and GROQ_API_KEY != "your_groq_api_key_here":
        import httpx
        prompt = f"CRM data: {summary}\n\nGenerate 3-5 concise insights as JSON array. Each: {{\"severity\":\"action\"|\"warning\"|\"positive\"|\"neutral\", \"summary\":\"1 sentence with real numbers\"}}"
        try:
            async with httpx.AsyncClient(timeout=8.0) as c:
                r = await c.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
                    json={
                        "model": "llama-3.1-8b-instant",
                        "messages": [
                            {"role": "system", "content": "You are a CRM analytics assistant. Return ONLY valid JSON array of insights."},
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 400,
                    },
                )
                if r.status_code == 200:
                    text = r.json()["choices"][0]["message"]["content"]
                    insights = json.loads(text)
                    if isinstance(insights, list):
                        return [{"type": "insight", **i} for i in insights if i.get("summary")][:5]
        except Exception as e:
            log.warning("[Insights] Groq failed: %s", e)
    return _fallback_insights(intent)


def _fallback_insights(intent: str) -> list:
    fb = {
        "executive": [
            {"type": "insight", "severity": "neutral", "summary": "Track daily KPIs — leads, bookings, and visits — to stay ahead of targets."},
            {"type": "insight", "severity": "action", "summary": "Review overdue tasks and pending site visits to keep the pipeline moving."},
        ],
        "pipeline": [
            {"type": "insight", "severity": "neutral", "summary": "Monitor conversion rates at each pipeline stage to identify bottlenecks."},
            {"type": "insight", "severity": "action", "summary": "Focus on moving hot and qualified leads to booking. Every stalled lead costs revenue."},
        ],
        "bookings": [
            {"type": "insight", "severity": "positive", "summary": "New bookings drive revenue. Track monthly trends against targets."},
            {"type": "insight", "severity": "neutral", "summary": "Review unregistered units and recent bookings for upsell opportunities."},
        ],
        "collections": [
            {"type": "insight", "severity": "action", "summary": "Overdue accounts directly impact cash flow. Prioritize collection follow-ups."},
            {"type": "insight", "severity": "warning", "summary": "Track outstanding vs collected to identify collection efficiency gaps."},
        ],
        "leaderboard": [
            {"type": "insight", "severity": "positive", "summary": "Celebrate top performers and share winning strategies with the team."},
            {"type": "insight", "severity": "neutral", "summary": "Identify coaching opportunities for team members below target."},
        ],
        "construction": [
            {"type": "insight", "severity": "neutral", "summary": "Track tower-wise completion to flag delayed milestones early."},
            {"type": "insight", "severity": "action", "summary": "Review delayed towers and reallocate resources to critical path items."},
        ],
        "marketing": [
            {"type": "insight", "severity": "neutral", "summary": "Compare campaign spend vs leads generated to optimize ad budget."},
            {"type": "insight", "severity": "action", "summary": "Double down on channels with the lowest CPL and highest conversion."},
        ],
        "projects": [
            {"type": "insight", "severity": "neutral", "summary": "Track project inventory levels to plan pricing and launch strategies."},
            {"type": "insight", "severity": "action", "summary": "Review projects with low availability for potential price optimization."},
        ],
    }
    return fb.get(intent, [
        {"type": "insight", "severity": "neutral", "summary": "Dashboard loaded. Connect CRM backend for AI-powered insights from live data."},
    ])


def _build_plan(intent: str, query: str, data: dict, accent: str) -> dict:
    today = datetime.now().strftime("%B %d, %Y")
    title = INTENT_TITLES.get(intent, "Executive Overview")
    ex = data.get("executive", {}) or data.get("war_room", {})
    ss = data.get("speed_summary", {})
    pipe_raw = data.get("pipeline") or data.get("pipeline_stages", {})
    stages = pipe_raw.get("stages", pipe_raw if isinstance(pipe_raw, list) else [])
    stages = [s for s in stages if isinstance(s, dict)] if isinstance(stages, list) else []
    proj_list = data.get("projects", {}).get("content", [])
    tasks_list = data.get("tasks", {}).get("content", [])
    visits_list = data.get("visits", {}).get("content", [])
    campaigns_list = data.get("campaigns", {}).get("content", [])
    lb_raw = data.get("leaderboard", {})
    lb_entries = lb_raw.get("entries", lb_raw if isinstance(lb_raw, list) else [])
    lb_entries = [e for e in lb_entries if isinstance(e, dict)] if isinstance(lb_entries, list) else []

    sections = []

    if intent == "executive":
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Total Leads", "value": _str(ex, "totalLeads"), "trend": "neutral", "nav_path": "/leads"},
                {"type": "stat", "title": "Bookings MTD", "value": _str(ex, "monthlyBookings"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Revenue MTD", "value": _cr(ex, "revenueThisMonth"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Tasks Overdue", "value": _str(ex, "overdueTasks"), "trend": "neutral", "nav_path": "/tasks"},
                {"type": "stat", "title": "Site Visits", "value": _str(ex, "siteVisitsThisWeek"), "trend": "neutral", "nav_path": "/visits"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Monthly Performance", "data": {
                    "labels": ["Leads", "Bookings", "Visits", "Tasks Due"],
                    "values": [ex.get("totalLeads", 0), ex.get("monthlyBookings", 0), ex.get("siteVisitsThisWeek", 0), ex.get("overdueTasks", 0)],
                    "formatter": "number",
                }, "nav_path": "/dashboard"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Pending Tasks",
                 "data": {"columns": [{"key": "title", "label": "Task"}, {"key": "due", "label": "Due"}],
                          "rows": [{"title": t.get("title", ""), "due": (t.get("dueBy") or "")[:10]} for t in tasks_list[:5]]},
                 "nav_path": "/tasks"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "pipeline":
        total = sum(s.get("leadCount") or s.get("count", 0) for s in stages)
        hot = sum(s.get("leadCount") or s.get("count", 0) for s in stages
                   if any(kw in (s.get("name") or s.get("stage", "")).lower() for kw in ("hot", "qualified", "negotiation", "site_visit")))
        funnel_stages = []
        for s in stages[:8]:
            cnt = s.get("leadCount") or s.get("count", 0)
            if cnt:
                funnel_stages.append({"name": s.get("name") or s.get("stage", "?"), "count": cnt, "color": COLORS[len(funnel_stages) % len(COLORS)]})
        if funnel_stages:
            max_cnt = max(s["count"] for s in funnel_stages) or 1
            for s in funnel_stages:
                s["conversion_pct"] = round(s["count"] / max_cnt * 100)
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Pipeline Leads", "value": str(total) if total else "—", "trend": "neutral", "nav_path": "/pipeline"},
                {"type": "stat", "title": "Hot / Qualified", "value": str(hot) if hot else "—", "trend": "neutral", "nav_path": "/pipeline"},
                {"type": "stat", "title": "Bookings MTD", "value": _str(ss, "bookingsMtd"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Conversion Rate", "value": f"{round(hot / total * 100)}%" if total and hot else "—", "trend": "neutral", "nav_path": "/pipeline"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "funnel", "title": "Pipeline Funnel", "data": {"stages": funnel_stages}, "nav_path": "/pipeline"} if funnel_stages else
                {"type": "bar", "title": "Pipeline", "data": {"labels": ["Total"], "values": [total or 0], "formatter": "number"}, "nav_path": "/pipeline"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Stage Breakdown",
                 "data": {"columns": [{"key": "name", "label": "Stage"}, {"key": "count", "label": "Leads"}, {"key": "pct", "label": "Conversion"}],
                          "rows": [{"name": s["name"], "count": s["count"], "pct": f"{s['conversion_pct']}%"} for s in funnel_stages]},
                 "nav_path": "/pipeline"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "bookings":
        rbk = ss.get("recentBookings", [])
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Total Bookings", "value": _str(ss, "bookingsTotal"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Bookings MTD", "value": _str(ss, "bookingsMtd"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Revenue MTD", "value": _cr(ss, "bookingsRevenueMtdPaise"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Avg Ticket", "value": _str(ss, "bookingsTotal") if not _v(ss, "bookingsRevenueMtdPaise") else "—", "trend": "neutral", "nav_path": "/bookings"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Revenue Overview", "data": {
                    "labels": ["MTD Bookings", "MTD Revenue"],
                    "values": [ss.get("bookingsMtd", 0), (ss.get("bookingsRevenueMtdPaise", 0) or 0) // PAISE],
                    "formatter": "number" if ss.get("bookingsMtd") else "currency",
                }, "nav_path": "/bookings"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Recent Bookings",
                 "data": {"columns": [{"key": "customer", "label": "Customer"}, {"key": "project", "label": "Project"}, {"key": "value", "label": "Value"}, {"key": "status", "label": "Status"}],
                          "rows": [{"customer": b.get("customerName", ""), "project": b.get("projectName", ""), "value": _cr(b, "totalSaleValuePaise") if _v(b, "totalSaleValuePaise") else "—", "status": b.get("status", "")} for b in rbk[:5]]},
                 "nav_path": "/bookings"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "collections":
        defs = ss.get("topDefaulters", [])
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "MTD Collection", "value": _cr(ss, "collectionsMtdPaise"), "trend": "neutral", "nav_path": "/collections"},
                {"type": "stat", "title": "Outstanding", "value": _cr(ss, "outstandingOverduePaise"), "trend": "neutral", "nav_path": "/collections"},
                {"type": "stat", "title": "Overdue Accounts", "value": _str(ss, "overdueCount"), "trend": "neutral", "nav_path": "/collections"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Collection Overview", "data": {
                    "labels": ["Collected MTD", "Outstanding"],
                    "values": [(_v(ss, "collectionsMtdPaise") or 0) // PAISE, (_v(ss, "outstandingOverduePaise") or 0) // PAISE],
                    "formatter": "currency",
                }, "nav_path": "/collections"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Top Defaulters",
                 "data": {"columns": [{"key": "name", "label": "Name"}, {"key": "amount", "label": "Overdue"}, {"key": "days", "label": "Days"}],
                          "rows": [{"name": d.get("buyerName", ""), "amount": _cr(d, "overdueAmountPaise") if _v(d, "overdueAmountPaise") else "—", "days": str(d.get("daysSinceOverdue", ""))} for d in defs[:5]]},
                 "nav_path": "/collections"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "leaderboard":
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Team Members", "value": str(len(lb_entries)) if lb_entries else "—", "trend": "neutral", "nav_path": "/leaderboard"},
                {"type": "stat", "title": "MTD Bookings", "value": _str(ex, "monthlyBookings"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Top Performer", "value": lb_entries[0].get("userName", "—") if lb_entries else "—", "trend": "up" if lb_entries else "neutral", "nav_path": "/leaderboard"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Team Performance",
                 "data": {"labels": [e.get("userName", f"#{e.get('rank','?')}") for e in lb_entries[:8]],
                          "values": [e.get("bookings", 0) or e.get("score", 0) for e in lb_entries[:8]],
                          "formatter": "number"},
                 "nav_path": "/leaderboard"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Rankings",
                 "data": {"columns": [{"key": "rank", "label": "#"}, {"key": "name", "label": "Name"}, {"key": "metric", "label": "Bookings"}, {"key": "score", "label": "Score"}],
                          "rows": [{"rank": str(e.get("rank", i + 1)), "name": e.get("userName", "?"), "metric": str(e.get("bookings", 0)), "score": str(e.get("score", 0))} for i, e in enumerate(lb_entries[:10])]},
                 "nav_path": "/leaderboard"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "construction":
        towers = ss.get("towerProgress", [])
        total_towers = len(towers)
        avg_completion = sum(t.get("completionPct", 0) for t in towers) / total_towers if total_towers else 0
        delayed = sum(1 for t in towers if t.get("delayedMilestones", 0) > 0)
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Towers", "value": str(total_towers) if total_towers else "—", "trend": "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "Avg Completion", "value": f"{avg_completion:.0f}%" if avg_completion else "—", "trend": "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "Delayed", "value": str(delayed) if delayed else "0", "trend": "down" if delayed else "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "On Track", "value": str(total_towers - delayed) if total_towers else "—", "trend": "up" if total_towers - delayed > delayed else "neutral", "nav_path": "/projects"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Tower Progress",
                 "data": {"labels": [t.get("towerName", f"T{i+1}") for i, t in enumerate(towers[:8])] if towers else ["No data"],
                          "values": [t.get("completionPct", 0) for t in towers[:8]] if towers else [0],
                          "formatter": "percentage"},
                 "nav_path": "/projects"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Tower Details",
                 "data": {"columns": [{"key": "name", "label": "Tower"}, {"key": "pct", "label": "Completion"}, {"key": "milestones", "label": "Milestones"}],
                          "rows": [{"name": t.get("towerName", ""), "pct": f"{t.get('completionPct', 0)}%", "milestones": f"{t.get('delayedMilestones', 0)}/{t.get('totalMilestones', 0)} delayed" if t.get('totalMilestones') else "—"} for t in towers[:8]]},
                 "nav_path": "/projects"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "marketing":
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Campaigns", "value": str(len(campaigns_list)) if campaigns_list else "—", "trend": "neutral", "nav_path": "/campaigns"},
                {"type": "stat", "title": "Total Leads", "value": _str(ex, "totalLeads"), "trend": "neutral", "nav_path": "/leads"},
                {"type": "stat", "title": "Active Campaigns", "value": str(sum(1 for c in campaigns_list if c.get("status", "").lower() == "active")) if campaigns_list else "—", "trend": "neutral", "nav_path": "/campaigns"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Campaign Performance",
                 "data": {"labels": [c.get("name", f"C{i+1}") for i, c in enumerate(campaigns_list[:6])] if campaigns_list else ["No data"],
                          "values": [c.get("budget", 0) or c.get("spend", 0) for c in campaigns_list[:6]] if campaigns_list else [0],
                          "formatter": "currency"},
                 "nav_path": "/campaigns"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Campaigns",
                 "data": {"columns": [{"key": "name", "label": "Name"}, {"key": "status", "label": "Status"}, {"key": "budget", "label": "Budget"}],
                          "rows": [{"name": c.get("name", ""), "status": c.get("status", ""), "budget": _cr(c, "budget") if _v(c, "budget") else "—"} for c in campaigns_list[:8]]},
                 "nav_path": "/campaigns"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    elif intent == "projects":
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Total Projects", "value": str(len(proj_list)) if proj_list else "—", "trend": "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "Active", "value": str(sum(1 for p in proj_list if p.get("status", "").lower() == "active")) if proj_list else "—", "trend": "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "Completed", "value": str(sum(1 for p in proj_list if p.get("status", "").lower() in ("completed", "finished"))) if proj_list else "—", "trend": "neutral", "nav_path": "/projects"},
                {"type": "stat", "title": "Units Available", "value": _str(ss, "bookingsTotal"), "trend": "neutral", "nav_path": "/projects"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Project Status",
                 "data": {"labels": [p.get("name", f"P{i+1}") for i, p in enumerate(proj_list[:8])] if proj_list else ["No data"],
                          "values": [p.get("totalUnits", 0) or p.get("bookedUnits", 0) or i + 1 for i, p in enumerate(proj_list[:8])] if proj_list else [0],
                          "formatter": "number"},
                 "nav_path": "/projects"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Projects",
                 "data": {"columns": [{"key": "name", "label": "Name"}, {"key": "status", "label": "Status"}],
                          "rows": [{"name": p.get("name", ""), "status": p.get("status", "")} for p in proj_list[:10]]},
                 "nav_path": "/projects"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    else:
        sections = [
            {"label": "Key Metrics", "layout": "kpi-row", "widgets": [
                {"type": "stat", "title": "Total Leads", "value": _str(ex, "totalLeads"), "trend": "neutral", "nav_path": "/leads"},
                {"type": "stat", "title": "Bookings MTD", "value": _str(ex, "monthlyBookings"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Revenue MTD", "value": _cr(ex, "revenueThisMonth"), "trend": "neutral", "nav_path": "/bookings"},
                {"type": "stat", "title": "Tasks Overdue", "value": _str(ex, "overdueTasks"), "trend": "neutral", "nav_path": "/tasks"},
            ]},
            {"label": "Analysis", "layout": "chart-row", "widgets": [
                {"type": "bar", "title": "Performance", "data": {"labels": ["Leads", "Bookings"], "values": [ex.get("totalLeads", 0), ex.get("monthlyBookings", 0)], "formatter": "number"}, "nav_path": "/dashboard"},
            ]},
            {"label": "Details", "layout": "full-width", "widgets": [
                {"type": "table", "title": "Recent Activity",
                 "data": {"columns": [{"key": "name", "label": "Name"}, {"key": "action", "label": "Action"}], "rows": []},
                 "nav_path": "/leads"},
            ]},
            {"label": "Insights", "layout": "insights", "widgets": []},
        ]

    return {
        "title": title,
        "subtitle": f"{today} — {query}",
        "accent": accent,
        "version": 2,
        "voice_summary": "Your dashboard is ready.",
        "sections": sections,
    }


def _make_voice_summary(insights: list) -> str:
    if insights:
        top = insights[0].get("summary", "")
        return f"Your dashboard is ready. Here's the top insight: {top[:120]}"
    return "Your dashboard is ready. Explore the charts and data below."


async def generate_dashboard_plan_v2(query: str, token: str) -> dict:
    intent = classify_intent(query)
    crm_data = await fetch_crm_data_for_intent(intent, token)
    accent = INTENT_ACCENTS.get(intent, "#0071e3")
    plan = _build_plan(intent, query, crm_data, accent)
    insights = await _generate_insights(intent, crm_data)
    plan["sections"][-1]["widgets"] = insights
    plan["voice_summary"] = _make_voice_summary(insights)
    return plan
