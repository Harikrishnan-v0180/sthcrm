"""
Speed AI — v3.1
Full agentic CRM voice assistant: read, write, download, navigate.
Dynamic tools from OpenAPI · tri-model routing · canvas messages

Model strategy (cost-first):
  supervisor  → Groq llama-3.1-8b-instant   (routing only, ~50 tok/call)
  read workers → Groq llama-3.3-70b-versatile (cheap, reliable for reads)
  write workers → Claude Haiku 4.5            (best tool-chaining, ~$0.003/call)
"""

import asyncio
import base64
import json
import logging
import os
import re
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from langgraph.graph import StateGraph, START, END
from dashboard_planner import fetch_crm_data, generate_dashboard_plan, _fallback_plan
from openapi_bridge import get_dynamic_tools
from langchain_groq import ChatGroq
from langchain_openai import ChatOpenAI
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage, AIMessage
from typing import Annotated, TypedDict, Any, Literal
import operator
from contextvars import ContextVar
from datetime import date, datetime, timezone
from pathlib import Path

# pyrefly: ignore [missing-import]
import edge_tts
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError
from jose import jwt as jose_jwt
import fastrtc
import pydub
import numpy as np
from scipy.io import wavfile
from openai import AsyncOpenAI

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
log = logging.getLogger("speed_ai")

# ── Config ────────────────────────────────────────────────────────────────────
CRM_API_URL: str = os.getenv("CRM_API_URL", "http://localhost:8080/api/v1")
GROQ_API_KEY: str | None = os.getenv("GROQ_API_KEY")
ANTHROPIC_API_KEY: str | None = os.getenv("ANTHROPIC_API_KEY")
LLM_BASE_URL: str = os.getenv(
    "LOCAL_LLM_URL",
    "https://api.groq.com/openai/v1" if GROQ_API_KEY else "http://localhost:11434/v1",
)
LLM_API_KEY: str = (
    GROQ_API_KEY if GROQ_API_KEY and GROQ_API_KEY != "your_groq_api_key_here" else "local"
)
# Routing tier: ultra-cheap 8b for supervisor decisions only
FAST_MODEL = "llama-3.1-8b-instant"
# Read tier: Groq 70b — cheap, good for data retrieval with no side-effects
SMART_MODEL: str = os.getenv("GROQ_SMART_MODEL", "llama-3.3-70b-versatile")
# Write tier: Claude Haiku 4.5 — best tool-chaining reliability for mutations
WRITE_MODEL: str = os.getenv("WRITE_MODEL", "claude-haiku-4-5-20251001")
# Analysis tier: Claude Sonnet 4.6 — deep analytical queries, full Claude.ai quality
ANALYSIS_MODEL: str = os.getenv("ANALYSIS_MODEL", "claude-sonnet-4-6")
SPEED_PORT: int = int(os.getenv("SPEED_PORT", "8000"))
ALLOWED_ORIGIN: str = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")
MAX_HISTORY_TURNS: int = int(os.getenv("MAX_HISTORY_TURNS", "10"))
AUDIO_CHUNK_BYTES: int = 15_000  # ~1s of MP3; send first chunk early
MAX_UPLOAD_BYTES: int = 25 * 1024 * 1024  # 25 MB — Groq Whisper hard limit
JWT_SECRET: str | None = os.getenv("JWT_SECRET")
JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
WRITE_RATE_LIMIT: int = int(os.getenv("WRITE_RATE_LIMIT", "30"))  # max writes per user per minute
WRITE_RATE_WINDOW: int = 60  # seconds
AUDIT_LOG_PATH: Path = Path(os.getenv("AUDIT_LOG_PATH", "./speed_ai_audit.jsonl"))
SARVAM_API_KEY: str | None = os.getenv("SARVAM_API_KEY")
SARVAM_STT_URL: str = "https://api.sarvam.ai/speech-to-text"

# ── Constants ─────────────────────────────────────────────────────────────────

# ── Global state ──────────────────────────────────────────────────────────────
_ws_lock: asyncio.Lock
_active_websockets: set[WebSocket] = set()
_jwt_store: dict[WebSocket, tuple[str, str]] = {}  # ws → (token, user_id)
_webrtc_sessions: dict[str, dict] = {}  # webrtc_id → {"jwt": str, "ws": WebSocket, "messages": list}
_write_rate: dict[str, deque] = defaultdict(deque)  # user_id → timestamps
llm: AsyncOpenAI
ollama_llm: AsyncOpenAI
OLLAMA_MODEL = "llama3.1:8b"

# OpenWakeWord — loaded once at startup, shared across all WebSocket sessions
_oww_model = None
OWW_THRESHOLD: float = float(os.getenv("OWW_THRESHOLD", "0.5"))
OWW_MODEL_PATH: str = os.getenv("OWW_MODEL_PATH", "")  # path to custom hey_speed.onnx; empty → built-in

async def _chat_completion_with_fallback(**kwargs):
    try:
        return await llm.chat.completions.create(**kwargs)
    except Exception as e:
        log.warning("Primary LLM failed: %s. Falling back to Ollama %s", e, OLLAMA_MODEL)
        kwargs["model"] = OLLAMA_MODEL
        return await ollama_llm.chat.completions.create(**kwargs)

@asynccontextmanager
async def lifespan(app: FastAPI):
    global _ws_lock, llm, ollama_llm, _oww_model
    _ws_lock = asyncio.Lock()
    llm = AsyncOpenAI(api_key=LLM_API_KEY, base_url=LLM_BASE_URL, max_retries=2, timeout=120.0)
    ollama_llm = AsyncOpenAI(api_key="ollama", base_url="http://localhost:11434/v1", max_retries=0)
    anthropic_status = "configured" if ANTHROPIC_API_KEY else "NOT SET — write/analysis fall back to Groq 70b"

    # Load OpenWakeWord model — custom hey_speed.onnx if provided, else built-in hey_jarvis
    try:
        import openwakeword
        from openwakeword.model import Model as OWWModel
        # Base models (melspectrogram, embedding) are required for both custom and built-in models
        openwakeword.utils.download_models()
        if OWW_MODEL_PATH and Path(OWW_MODEL_PATH).exists():
            _oww_model = OWWModel(wakeword_models=[OWW_MODEL_PATH], inference_framework="onnx")
            log.info("OpenWakeWord: loaded custom model from %s", OWW_MODEL_PATH)
        else:
            _oww_model = OWWModel(wakeword_models=["hey_jarvis"], inference_framework="onnx")
            log.info("OpenWakeWord: loaded built-in hey_jarvis model (swap OWW_MODEL_PATH for hey_speed.onnx)")
    except Exception as e:
        log.warning("OpenWakeWord not available — wake word detection disabled: %s", e)
        _oww_model = None

    log.info(
        "Speed AI v3.2 — supervisor=%s  read=%s  write=%s  analysis=%s  anthropic=%s  oww=%s",
        FAST_MODEL, SMART_MODEL, WRITE_MODEL, ANALYSIS_MODEL, anthropic_status,
        "loaded" if _oww_model else "disabled",
    )
    yield
    log.info("Speed AI shutting down.")


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/dashboard/plan")
async def dashboard_plan(request: dict, authorization: str | None = Header(None)):
    _verify_jwt(authorization)
    raw_token = authorization.removeprefix("Bearer ").strip() if authorization else ""
    query = request.get("query", "")
    if not query:
        raise HTTPException(status_code=400, detail="query is required")
    crm_api_url = os.getenv("CRM_API_URL", "http://localhost:8080/api/v1")
    crm_data = {}
    try:
        crm_data = await fetch_crm_data(raw_token, crm_api_url)
    except Exception as e:
        log.warning("[DashboardPlan] CRM fetch failed, using fallback: %s", e)
    plan = await generate_dashboard_plan(query, crm_data)
    return plan


@app.post("/query")
async def query_endpoint(request: dict, authorization: str | None = Header(None)):
    """Universal query endpoint: classify intent → route → respond.

    Returns { type: 'dashboard' | 'text' | 'action', ...data }.
    """
    _verify_jwt(authorization)
    raw_token = authorization.removeprefix("Bearer ").strip() if authorization else ""
    query = request.get("query", "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="query is required")

    intent = await _classify_intent(query)

    if intent == "dashboard":
        crm_data = {}
        try:
            crm_data = await fetch_crm_data(raw_token, CRM_API_URL)
        except Exception as e:
            log.warning("[Query] CRM fetch failed: %s", e)
        plan = await generate_dashboard_plan(query, crm_data)
        return {"type": "dashboard", "plan": plan, "data": crm_data}

    if intent == "data_query":
        content = await _run_agent(query, raw_token)
        return {"type": "text", "content": content}

    if intent == "action":
        content = await _run_agent(query, raw_token)
        return {"type": "text", "content": content}

    # chat / fallback
    content = await _chat_response(query)
    return {"type": "text", "content": content}


async def _classify_intent(query: str) -> str:
    """Classify query into: dashboard, data_query, action, chat.

    Uses Groq llama-3.1-8b-instant (~$0.00005/call).
    """
    prompt = f"""Classify this CRM user query into exactly one category:
- dashboard: wants a visual dashboard/chart/graph (sales dashboard, pipeline chart, KPI view, performance overview, etc.)
- data_query: wants specific data or numbers (how many, show me, what is, count, list, find, who is, when is)
- action: wants to do something (create, move, assign, schedule, update, delete, add, complete)
- chat: general conversation, greeting, explanation, advice, anything else

Query: {query}
Category:"""
    try:
        resp = await llm.chat.completions.create(
            model=FAST_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0,
            max_tokens=10,
        )
        text = resp.choices[0].message.content.strip().lower()
        for cat in ("dashboard", "data_query", "action", "chat"):
            if cat in text:
                return cat
    except Exception as e:
        log.warning("[Classify] LLM failed: %s — falling back to chat", e)
    return "chat"


async def _run_agent(query: str, token: str) -> str:
    """Run the CRM tool agent for data queries and actions.

    Iterates: LLM calls tool → execute → LLM calls next tool → ... → summarize.
    Uses Groq 70b for read queries, Claude Haiku for writes.
    Max 5 tool iterations to prevent runaway loops.
    """
    _ctx_jwt.set(token)
    _ctx_user_id.set("query")
    messages = [SystemMessage(content=SYSTEM_PROMPT), HumanMessage(content=query)]
    is_write = any(kw in query.lower() for kw in ("create", "move", "assign", "schedule", "update", "delete", "add", "complete"))

    for _ in range(5):
        base_llm = _get_write_llm(0) if is_write else _get_llm(SMART_MODEL, 0)
        llm_with_tools = base_llm.bind_tools(CRM_TOOLS)
        resp = await llm_with_tools.ainvoke(messages)
        messages.append(resp)
        if not getattr(resp, "tool_calls", None):
            break
        for tc in resp.tool_calls:
            fn_name = tc["name"]
            fn_args = tc.get("args", {})
            tool_fn = TOOL_REGISTRY.get(fn_name)
            if not tool_fn:
                messages.append(ToolMessage(tool_call_id=tc["id"], name=fn_name, content=json.dumps({"error": "tool not found"})))
                continue
            try:
                result = await tool_fn(**fn_args)
            except Exception as e:
                result = json.dumps({"error": str(e)})
            messages.append(ToolMessage(tool_call_id=tc["id"], name=fn_name, content=result))

    summary_llm = _get_analysis_llm(0) if _is_analytical_query(query) else _get_llm(SMART_MODEL, 0.2)
    summary = await summary_llm.ainvoke([
        SystemMessage(content="You are Speed, an intelligent CRM assistant. Answer the user's original query based on the data above. Keep responses conversational and concise (2-4 sentences for simple queries, up to 2 paragraphs for analysis)."),
        HumanMessage(content=f"Original query: {query}"),
        AIMessage(content=messages[-1].content if not getattr(messages[-1], "tool_calls", None) else ""),
    ])
    return summary.content.strip()


async def _chat_response(query: str) -> str:
    """Simple conversational response using cheapest Groq 8b model."""
    try:
        resp = await llm.chat.completions.create(
            model=FAST_MODEL,
            messages=[
                {"role": "system", "content": "You are Speed, a helpful CRM assistant for a real estate company. Answer briefly and conversationally. No markdown unless explaining something complex."},
                {"role": "user", "content": query},
            ],
            temperature=0.7,
            max_tokens=300,
        )
        return resp.choices[0].message.content.strip()
    except Exception as e:
        log.warning("[Chat] LLM failed: %s", e)
        return "I'm sorry, I'm having trouble processing that right now. Please try again."


app.add_middleware(
    CORSMiddleware,
    allow_origins=[ALLOWED_ORIGIN, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# ── Per-connection context vars (safe across concurrent WebSocket sessions) ───
# Set at the start of each voice_command processing so all tool calls within
# that coroutine automatically get the correct user's JWT and ID.
_ctx_jwt: ContextVar[str] = ContextVar("_ctx_jwt", default="")
_ctx_user_id: ContextVar[str] = ContextVar("_ctx_user_id", default="unknown")


async def _transcribe_audio(audio_bytes: bytes, filename: str = "audio.wav", mime: str = "audio/wav") -> str:
    """Transcribe audio via Sarvam AI (en-IN + Hinglish), falling back to Groq Whisper."""
    # Try Sarvam AI first — best for Indian English / Hinglish
    if SARVAM_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    SARVAM_STT_URL,
                    headers={"api-subscription-key": SARVAM_API_KEY},
                    files={"file": (filename, audio_bytes, mime)},
                    data={"language_code": "en-IN", "model": "saarika:v2"},
                )
                if resp.status_code == 200:
                    result = resp.json()
                    transcript = result.get("transcript") or result.get("text") or ""
                    if transcript.strip():
                        log.info("[STT] Sarvam: %d chars", len(transcript))
                        return transcript
                else:
                    log.warning("[STT] Sarvam %d: %s", resp.status_code, resp.text[:200])
        except Exception as e:
            log.warning("[STT] Sarvam failed, falling back to Whisper: %s", e)

    # Fallback: Groq Whisper
    result = await llm.audio.transcriptions.create(
        model="whisper-large-v3-turbo",
        file=(filename, audio_bytes, mime),
        response_format="text",
    )
    transcript = result if isinstance(result, str) else getattr(result, "text", "")
    log.info("[STT] Whisper fallback: %d chars", len(transcript))
    return transcript


def _first_jwt() -> str | None:
    """Returns the JWT for the current request context."""
    return _ctx_jwt.get() or None


def _first_user_id() -> str:
    """Returns the user ID for the current request context."""
    return _ctx_user_id.get()


def _check_write_rate(user_id: str) -> bool:
    """Returns False if user has exceeded WRITE_RATE_LIMIT writes in WRITE_RATE_WINDOW seconds."""
    now = time.monotonic()
    dq = _write_rate[user_id]
    while dq and now - dq[0] > WRITE_RATE_WINDOW:
        dq.popleft()
    if len(dq) >= WRITE_RATE_LIMIT:
        return False
    dq.append(now)
    return True


def _audit_log(user_id: str, tool_name: str, lead_id: str | None, payload: dict, result: dict) -> None:
    entry = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "userId": user_id,
        "tool": tool_name,
        "leadId": lead_id,
        "payload": payload,
        "result": result,
    }
    try:
        with AUDIT_LOG_PATH.open("a") as f:
            f.write(json.dumps(entry) + "\n")
    except OSError:
        log.warning("Audit log write failed: %s", entry)


# ── CRM HTTP helpers ──────────────────────────────────────────────────────────


async def _get(path: str, token: str) -> dict:
    async with httpx.AsyncClient(timeout=10.0) as c:
        r = await c.get(f"{CRM_API_URL}{path}", headers={"Authorization": f"Bearer {token}"})
        r.raise_for_status()
        return r.json()


async def _post(path: str, token: str, payload: dict) -> dict:
    async with httpx.AsyncClient(timeout=10.0) as c:
        r = await c.post(
            f"{CRM_API_URL}{path}",
            headers={"Authorization": f"Bearer {token}"},
            json=payload,
        )
        r.raise_for_status()
        return r.json()


# ── Markdown stripper (TTS safety net) ───────────────────────────────────────
def _strip_markdown(text: str) -> str:
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"\*{1,3}([^*\n]+)\*{1,3}", r"\1", text)
    text = re.sub(r"^[ \t]*[-*•]\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*\d+\.\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"\n+", " ", text).strip()
    parts = re.split(r"(?<=[.!?])\s+", text)
    return " ".join(parts[:2]).strip()


def _extract_spoken(text: str) -> str:
    """
    Extract the TTS-ready spoken line from a full LLM response.

    Priority:
    1. If the model wrote "SPOKEN: <summary>" anywhere, use that line.
    2. Otherwise strip markdown and return first 2 sentences (≤ 280 chars for TTS).
    """
    # Look for explicit SPOKEN: marker (used by analysis mode)
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.upper().startswith("SPOKEN:"):
            spoken = stripped[7:].strip()
            if spoken:
                return spoken[:280]

    # Fallback: first 2 plain-text sentences
    plain = _strip_markdown(text)
    return plain[:280]


# ── Tool metadata ─────────────────────────────────────────────────────────────
TOOL_CANVAS: dict[str, dict] = {
    # ── Dashboard ──────────────────────────────────────────────────────────────
    "morningBrief":               {"title": "Morning Brief",      "href": "/dashboard"},
    "managerDashboard":           {"title": "Manager Dashboard",  "href": "/dashboard"},
    "executiveDashboard":         {"title": "Team Performance",   "href": "/leaderboard"},
    "warRoom":                    {"title": "War Room",           "href": "/war-room"},
    "pipelineVelocity":           {"title": "Pipeline Velocity",  "href": "/pipeline"},
    # ── Pipeline ──────────────────────────────────────────────────────────────
    "getKanban":                  {"title": "Pipeline Funnel",    "href": "/pipeline"},
    "getPipelineVelocity":        {"title": "Pipeline Velocity",  "href": "/pipeline"},
    "listStages":                 {"title": "Pipeline Stages",    "href": "/pipeline"},
    # ── Tasks ─────────────────────────────────────────────────────────────────
    "listTasks":                  {"title": "Tasks",              "href": "/tasks"},
    "getOverdueCount":            {"title": "Overdue Tasks",      "href": "/tasks"},
    "getMyDay":                   {"title": "My Day",             "href": "/tasks"},
    "getTasksByLead":             {"title": "Lead Tasks",         "href": "/tasks"},
    # ── Site Visits ───────────────────────────────────────────────────────────
    "listVisits":                 {"title": "Site Visits",        "href": "/visits"},
    "getVisitsByLead":            {"title": "Lead Visits",        "href": "/visits"},
    "getVisitsForCalendar":       {"title": "Visit Calendar",     "href": "/visits"},
    # ── Leads ─────────────────────────────────────────────────────────────────
    "listLeads":                  {"title": "Leads",              "href": "/leads"},
    "createLead":                 {"title": "Lead Created",       "href": "/leads"},
    "moveStage":                  {"title": "Stage Updated",      "href": "/pipeline"},
    "addNote":                    {"title": "Note Added",         "href": "/leads"},
    "assignLead":                 {"title": "Lead Assigned",      "href": "/leads"},
    "getTimeline":                {"title": "Lead Timeline",      "href": "/leads"},
    # ── Channel Partners ──────────────────────────────────────────────────────
    "listPartners":               {"title": "Channel Partners",   "href": "/channel-partners"},
    "listActivePartners":         {"title": "Channel Partners",   "href": "/channel-partners"},
    "getPartner":                 {"title": "Partner Detail",     "href": "/channel-partners"},
    "getLeadsByPartner":          {"title": "Partner Leads",      "href": "/channel-partners"},
    "getPerformance":             {"title": "Partner Performance","href": "/channel-partners"},
    # ── Projects ──────────────────────────────────────────────────────────────
    "listProjects":               {"title": "Projects",           "href": "/admin/projects"},
    "getInventorySummary":        {"title": "Unit Inventory",     "href": "/admin/projects"},
    # ── Reports ───────────────────────────────────────────────────────────────
    "leadsReport":                {"title": "Leads Report",       "href": "/reports"},
    "executivePerformanceReport": {"title": "Exec Performance",   "href": "/reports"},
    "pipelineVelocityReport":     {"title": "Pipeline Report",    "href": "/reports"},
    "sourcePerformanceReport":    {"title": "Source Report",      "href": "/reports"},
    "siteVisitReport":            {"title": "Visit Report",       "href": "/reports"},
    "lossAnalysisReport":         {"title": "Loss Analysis",      "href": "/reports"},
    # ── Gamification ──────────────────────────────────────────────────────────
    "getRankings":                {"title": "Leaderboard",        "href": "/leaderboard"},
    "leaderboard":                {"title": "Leaderboard",        "href": "/leaderboard"},
    "getMyStreaks":                {"title": "My Streaks",         "href": "/leaderboard"},
    "getMySummary":               {"title": "My Summary",         "href": "/leaderboard"},
    # ── Write ops ─────────────────────────────────────────────────────────────
    "createTask":                 {"title": "Task Created",       "href": "/tasks"},
    "completeTask":               {"title": "Task Complete",      "href": "/tasks"},
    "createVisit":                {"title": "Visit Scheduled",    "href": "/visits"},
    "rescheduleVisit":            {"title": "Visit Rescheduled",  "href": "/visits"},
    "completeVisit":              {"title": "Visit Complete",     "href": "/visits"},
    # ── New founder analytics ──────────────────────────────────────────────────
    "get_conversion_trend":       {"title": "Conversion Trend",   "href": "/reports"},
    "get_source_breakdown":       {"title": "Leads by Source",    "href": "/reports"},
    "get_pipeline_funnel_full":   {"title": "Pipeline Funnel",    "href": "/pipeline"},
}

NO_NAV_TOOLS = {"checkDuplicate"}  # intermediate lookup — don't auto-navigate

_REPORT_TITLES = {
    "leads": "Leads Report",
    "pipeline_velocity": "Pipeline Velocity",
    "source_performance": "Source Performance",
    "executive_performance": "Executive Performance",
    "site_visits": "Site Visit Report",
    "loss_analysis": "Loss Analysis",
}

# ── Chart data extractor ─────────────────────────────────────────────────────
def _chart_for_tool(fn_name: str, data: dict) -> dict | None:
    """Return {chart_type, chart_data} to embed in the canvas card, or None."""
    if fn_name in ("get_pipeline_funnel", "getKanban"):
        cols = data.get("columns") or data.get("stageStats") or []
        bars = [
            {"name": c.get("displayName", c.get("stage", "")), "value": c.get("count", 0), "color": c.get("color") or "#3b82f6"}
            for c in cols if isinstance(c, dict)
        ]
        bars = [b for b in bars if b["value"] > 0]
        return {"chart_type": "bars", "chart_data": bars[:8]} if bars else None

    if fn_name in ("get_pipeline_velocity", "getPipelineVelocity", "pipelineVelocity"):
        stages = data.get("stages") or []
        bars = []
        for s in stages:
            if not isinstance(s, dict) or not s.get("avgTimeSeconds"):
                continue
            h = round(s["avgTimeSeconds"] / 3600, 1)
            bars.append({"name": s.get("displayName", ""), "value": h, "label": f"{h}h" if h < 24 else f"{round(h/24,1)}d"})
        return {"chart_type": "bars", "chart_data": bars[:7]} if bars else None

    if fn_name in ("get_war_room", "warRoom"):
        kpis = []
        if data.get("monthlyBookings") is not None:
            kpis.append({"label": "Bookings", "value": data["monthlyBookings"]})
        if data.get("monthlyTarget"):
            kpis.append({"label": "Target", "value": data["monthlyTarget"]})
        if data.get("targetProgress") is not None:
            kpis.append({"label": "Progress", "value": f"{data['targetProgress']:.0f}%"})
        if data.get("bookingsToday") is not None:
            kpis.append({"label": "Today", "value": data["bookingsToday"]})
        return {"chart_type": "kpi", "chart_data": kpis[:4]} if kpis else None

    if fn_name in ("get_daily_brief", "get_morning_brief", "morningBrief", "executiveDashboard"):
        kpis = []
        if data.get("totalLeads") is not None:
            kpis.append({"label": "Leads", "value": data["totalLeads"]})
        if data.get("tasksDueToday") is not None:
            kpis.append({"label": "Tasks", "value": data["tasksDueToday"]})
        if data.get("bookingsThisMonth") is not None:
            kpis.append({"label": "Bookings", "value": data["bookingsThisMonth"]})
        if data.get("siteVisitsThisWeek") is not None:
            kpis.append({"label": "Visits", "value": data["siteVisitsThisWeek"]})
        return {"chart_type": "kpi", "chart_data": kpis[:4]} if kpis else None

    if fn_name in ("get_team_performance", "managerDashboard", "executiveDashboard"):
        execs = data.get("conversionByExecutive") or []
        bars = [
            {"name": e.get("userName", "?").split()[0], "leads": e.get("totalLeads", 0), "bookings": e.get("bookedLeads", 0)}
            for e in execs[:6] if isinstance(e, dict)
        ]
        funnel = data.get("pipelineFunnel") or []
        funnel_bars = [
            {"name": s.get("displayName", ""), "value": s.get("count", 0), "color": s.get("color") or "#3b82f6"}
            for s in funnel[:8] if isinstance(s, dict) and s.get("count", 0) > 0
        ]
        if bars:
            return {"chart_type": "team", "chart_data": bars}
        if funnel_bars:
            return {"chart_type": "bars", "chart_data": funnel_bars}
        return None

    if fn_name in ("getRankings", "leaderboard"):
        items = data.get("rankings") or data.get("executives") or data.get("leaderboard") or []
        rows = [
            {"rank": i.get("rank", j + 1), "name": i.get("userName", "?"), "leads": i.get("totalLeads", 0), "bookings": i.get("bookedLeads", 0)}
            for j, i in enumerate(items[:10]) if isinstance(i, dict)
        ]
        return {"chart_type": "leaderboard", "chart_data": rows} if rows else None

    if fn_name in ("listLeads",):
        items = data.get("content") or data.get("leads") or (data if isinstance(data, list) else [])
        rows = [
            {"Name": i.get("name", "?"), "Stage": i.get("stageName", i.get("stage", "")), "Source": i.get("source", "")}
            for i in items[:12] if isinstance(i, dict)
        ]
        return {"chart_type": "list", "chart_data": rows, "columns": ["Name", "Stage", "Source"]} if rows else None

    if fn_name in ("listTasks", "getMyDay"):
        items = data.get("content") or data.get("tasks") or (data if isinstance(data, list) else [])
        rows = [
            {"Task": i.get("title", "?"), "Due": (i.get("dueDate") or "")[:10], "Status": i.get("status", "")}
            for i in items[:12] if isinstance(i, dict)
        ]
        return {"chart_type": "list", "chart_data": rows, "columns": ["Task", "Due", "Status"]} if rows else None

    if fn_name in ("listVisits",):
        items = data.get("content") or data.get("visits") or (data if isinstance(data, list) else [])
        rows = [
            {"Lead": i.get("leadName", "?"), "Date": (i.get("scheduledAt") or "")[:10], "Status": i.get("status", "")}
            for i in items[:12] if isinstance(i, dict)
        ]
        return {"chart_type": "list", "chart_data": rows, "columns": ["Lead", "Date", "Status"]} if rows else None

    if fn_name in ("listPartners", "listActivePartners"):
        items = data.get("content") or data.get("partners") or (data if isinstance(data, list) else [])
        rows = [
            {"Partner": i.get("name", "?"), "Leads": i.get("totalLeads", 0), "Status": i.get("status", "")}
            for i in items[:12] if isinstance(i, dict)
        ]
        return {"chart_type": "list", "chart_data": rows, "columns": ["Partner", "Leads", "Status"]} if rows else None

    if fn_name == "get_pipeline_funnel_full":
        cols = data.get("columns") or data.get("stageStats") or []
        if not cols and isinstance(data, list):
            cols = data
        total = sum(c.get("count", 0) for c in cols if isinstance(c, dict)) or 1
        bars = [
            {
                "name": c.get("displayName", c.get("stage", "")),
                "value": c.get("count", 0),
                "percentage": round(c.get("count", 0) / total * 100),
                "color": c.get("color") or "#818cf8",
            }
            for c in cols if isinstance(c, dict) and c.get("count", 0) > 0
        ]
        return {"chart_type": "funnel", "chart_data": bars[:8]} if bars else None

    if fn_name == "get_source_breakdown":
        items = data.get("data") or (data if isinstance(data, list) else [])
        COLORS = ["#818cf8", "#34d399", "#fbbf24", "#f87171", "#38bdf8", "#a78bfa", "#fb7185", "#a3e635"]
        rows = [
            {"name": i.get("source", "?"), "value": i.get("count", 0), "color": COLORS[j % len(COLORS)]}
            for j, i in enumerate(items[:8]) if isinstance(i, dict) and i.get("count", 0) > 0
        ]
        return {"chart_type": "donut", "chart_data": rows} if rows else None

    if fn_name == "get_conversion_trend":
        items = data.get("data") or (data if isinstance(data, list) else [])
        rows = [
            {"date": i.get("date", "")[-5:], "leads": i.get("leads"), "visits": i.get("visits"), "bookings": i.get("bookings")}
            for i in items if isinstance(i, dict)
        ]
        return {"chart_type": "line", "chart_data": rows} if rows else None

    return None

# ── Tool implementations ───────────────────────────────────────────────────────

# READ ─────────────────────────────────────────────────────────────────────────

async def tool_get_daily_brief() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/dashboard/executive", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_morning_brief() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/dashboard/morning-brief", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_pipeline_funnel() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/pipeline/kanban", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_pipeline_velocity() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/pipeline/velocity", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_team_performance() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/dashboard/manager", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_war_room() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/dashboard/war-room", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_overdue_tasks() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        count, tasks = await asyncio.gather(
            _get("/tasks/overdue-count", token),
            _get("/tasks?status=overdue&size=10", token),
        )
        return json.dumps({"overdue_count": count, "tasks": tasks})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_get_my_day() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/tasks/my-day", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_visits_today() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    today_start = f"{date.today().isoformat()}T00:00:00Z"
    today_end = f"{date.today().isoformat()}T23:59:59Z"
    try: return json.dumps(await _get(f"/site-visits?dateFrom={today_start}&dateTo={today_end}&size=20", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_list_leads(
    stage: str = "", temperature: str = "", source: str = "", q: str = ""
) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    params = ["size=20"]
    if stage: params.append(f"stage={stage}")
    if temperature: params.append(f"temperature={temperature}")
    if source: params.append(f"source={source}")
    if q: params.append(f"q={q}")
    try: return json.dumps(await _get(f"/leads?{'&'.join(params)}", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_search_leads(query: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get(f"/leads?q={query}&size=5", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_list_channel_partners() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/channel-partners?size=20", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_search_lead_by_name(name: str) -> str:
    """Intermediate lookup: returns lead IDs for chaining with write tools."""
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        data = await _get(f"/leads?q={name}&size=3", token)
        leads = data.get("content", data) if isinstance(data, dict) else data
        return json.dumps([
            {"id": l["id"], "fullName": l.get("fullName", ""), "currentStage": l.get("currentStage", "")}
            for l in leads[:3]
        ])
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_get_lead_detail(lead_id: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get(f"/leads/{lead_id}", token))
    except Exception as e: return json.dumps({"error": str(e)})


# WRITE ────────────────────────────────────────────────────────────────────────

async def tool_move_lead_stage(lead_id: str, stage: str, loss_reason: str = "") -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    payload: dict = {"stage": stage}
    if loss_reason:
        payload["lossReason"] = loss_reason
    try:
        r = await _post(f"/leads/{lead_id}/stage", token, payload)
        return json.dumps({"success": True, "fullName": r.get("fullName"), "currentStage": r.get("currentStage")})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Stage move failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_create_task(lead_id: str, title: str, type: str, due_date: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    payload = {"leadId": lead_id, "title": title, "type": type, "scheduledFor": due_date}
    try:
        r = await _post("/tasks", token, payload)
        return json.dumps({"success": True, "title": r.get("title"), "scheduledFor": r.get("scheduledFor")})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Task failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_complete_task(task_id: str, notes: str = "") -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    payload: dict = {}
    if notes:
        payload["completionNotes"] = notes
    try:
        r = await _post(f"/tasks/{task_id}/complete", token, payload)
        return json.dumps({"success": True, "status": r.get("status"), "title": r.get("title")})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Complete failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_create_site_visit(lead_id: str, scheduled_at: str, executive_id: str = "") -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    payload: dict = {"leadId": lead_id, "scheduledAt": scheduled_at}
    if executive_id:
        payload["assignedExecutiveUserId"] = executive_id
    try:
        r = await _post("/site-visits", token, payload)
        return json.dumps({"success": True, "leadName": r.get("leadName"), "scheduledAt": r.get("scheduledAt")})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Visit failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_add_lead_note(lead_id: str, note: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        await _post(f"/leads/{lead_id}/notes", token, {"content": note})
        return json.dumps({"success": True})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Note failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_assign_lead(lead_id: str, executive_id: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        r = await _post(f"/leads/{lead_id}/assign", token, {"userId": executive_id})
        return json.dumps({"success": True, "assignedTo": r.get("assignedToUserName", executive_id)})
    except httpx.HTTPStatusError as e:
        return json.dumps({"error": f"Assign failed ({e.response.status_code}): {e.response.text[:200]}"})
    except Exception as e:
        return json.dumps({"error": str(e)})


async def tool_list_projects() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        r = await _get("/projects?size=20", token)
        return json.dumps(r)
    except Exception as e:
        return json.dumps({"error": str(e)})


# DOWNLOAD ─────────────────────────────────────────────────────────────────────
# Server returns metadata; browser fetches the actual CSV using its own JWT.

async def tool_download_report(
    report_type: str,
    from_date: str = "",
    to_date: str = "",
    stage: str = "",
    source: str = "",
) -> str:
    valid = {"leads", "pipeline_velocity", "source_performance", "executive_performance", "site_visits", "loss_analysis"}
    if report_type not in valid:
        return json.dumps({"error": f"Unknown report type. Valid: {', '.join(sorted(valid))}"})
    return json.dumps({
        "action": "download_report",
        "report_type": report_type,
        "from_date": from_date,
        "to_date": to_date,
        "stage": stage,
        "source": source,
    })


# ── New founder analytics tools ───────────────────────────────────────────────

async def tool_get_pipeline_funnel_full() -> str:
    """Pipeline funnel with per-stage conversion percentages for founder view."""
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _get("/pipeline/kanban", token))
    except Exception as e: return json.dumps({"error": str(e)})


async def tool_get_source_breakdown() -> str:
    """Lead source breakdown: count and percentage per source for donut chart."""
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        data = await _get("/reports/source-breakdown", token)
        return json.dumps(data)
    except Exception as e:
        # Fallback: derive from pipeline funnel data
        try:
            kanban = await _get("/pipeline/kanban", token)
            sources = {}
            for col in (kanban.get("columns") or kanban.get("stageStats") or []):
                for lead in (col.get("leads") or []):
                    src = lead.get("source") or "Unknown"
                    sources[src] = sources.get(src, 0) + 1
            total = sum(sources.values()) or 1
            data = [{"source": k, "count": v, "percentage": round(v / total * 100, 1)} for k, v in sorted(sources.items(), key=lambda x: -x[1])]
            return json.dumps({"data": data})
        except Exception as e2:
            return json.dumps({"error": str(e2)})


async def tool_get_conversion_trend(period: str = "weekly") -> str:
    """Weekly or monthly trend of leads, site visits, and bookings for line chart."""
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        data = await _get(f"/reports/conversion-trend?period={period}", token)
        return json.dumps(data)
    except Exception as e:
        return json.dumps({"error": str(e)})


# ── Tool registry ─────────────────────────────────────────────────────────────
TOOL_REGISTRY: dict = {
    "get_daily_brief": tool_get_daily_brief,
    "get_morning_brief": tool_get_morning_brief,
    "get_pipeline_funnel": tool_get_pipeline_funnel,
    "get_pipeline_velocity": tool_get_pipeline_velocity,
    "get_team_performance": tool_get_team_performance,
    "get_war_room": tool_get_war_room,
    "get_overdue_tasks": tool_get_overdue_tasks,
    "get_my_day": tool_get_my_day,
    "get_visits_today": tool_get_visits_today,
    "list_leads": tool_list_leads,
    "search_leads": tool_search_leads,
    "list_channel_partners": tool_list_channel_partners,
    "list_projects": tool_list_projects,
    "search_lead_by_name": tool_search_lead_by_name,
    "get_lead_detail": tool_get_lead_detail,
    "move_lead_stage": tool_move_lead_stage,
    "create_task": tool_create_task,
    "complete_task": tool_complete_task,
    "create_site_visit": tool_create_site_visit,
    "add_lead_note": tool_add_lead_note,
    "assign_lead": tool_assign_lead,
    "download_report": tool_download_report,
    "get_pipeline_funnel_full": tool_get_pipeline_funnel_full,
    "get_source_breakdown": tool_get_source_breakdown,
    "get_conversion_trend": tool_get_conversion_trend,
}

CRM_TOOLS = [
    # ── Read ──────────────────────────────────────────────────────────────────
    {"type": "function", "function": {
        "name": "get_daily_brief",
        "description": "Get executive daily summary: total leads, visits, bookings today/week/month.",
    }},
    {"type": "function", "function": {
        "name": "get_morning_brief",
        "description": "Get morning briefing: today's schedule, priority leads, pending tasks.",
    }},
    {"type": "function", "function": {
        "name": "get_pipeline_funnel",
        "description": "Get kanban board: lead count per stage (fresh, contacted, qualified, negotiation, booked, etc.).",
    }},
    {"type": "function", "function": {
        "name": "get_pipeline_velocity",
        "description": "Get pipeline velocity: average time per stage, conversion rates between stages.",
    }},
    {"type": "function", "function": {
        "name": "get_team_performance",
        "description": "Get manager dashboard: team KPIs, call counts, visit counts, conversion rates per executive.",
    }},
    {"type": "function", "function": {
        "name": "get_war_room",
        "description": "Get war room data: monthlyBookings, monthlyTarget, targetProgress, revenue summary, stalled deals, bottleneck leads, urgent actions.",
    }},
    {"type": "function", "function": {
        "name": "get_overdue_tasks",
        "description": "Get count and list of overdue follow-up tasks.",
    }},
    {"type": "function", "function": {
        "name": "get_my_day",
        "description": "Get today's task breakdown: overdue, due now, due later.",
    }},
    {"type": "function", "function": {
        "name": "get_visits_today",
        "description": "Get all site visits scheduled for today.",
    }},
    {"type": "function", "function": {
        "name": "list_leads",
        "description": "List leads with optional filters by stage, temperature, or search query.",
        "parameters": {
            "type": "object",
            "properties": {
                "stage": {"type": "string", "description": "Filter by stage: fresh|contacted|qualified|site_visit_scheduled|site_visited|negotiation|booking|booked|lost|junk"},
                "temperature": {"type": "string", "description": "Filter by temperature: hot|warm|cold"},
                "source": {"type": "string", "description": "Filter by lead source name"},
                "q": {"type": "string", "description": "Free-text search (name, phone, etc.)"},
            },
        },
    }},
    {"type": "function", "function": {
        "name": "search_leads",
        "description": "Search leads by name, phone, or keyword. Returns up to 5 matches.",
        "parameters": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Search query"},
            },
            "required": ["query"],
        },
    }},
    {"type": "function", "function": {
        "name": "list_channel_partners",
        "description": "List all active channel partners (brokers/agencies).",
        "parameters": {
            "type": "object",
            "properties": {},
        },
    }},
    {"type": "function", "function": {
        "name": "list_projects",
        "description": "List all active projects in the CRM.",
        "parameters": {
            "type": "object",
            "properties": {},
        },
    }},
    {"type": "function", "function": {
        "name": "search_lead_by_name",
        "description": "Find a lead's UUID by name — call this BEFORE any write operation that only has a lead name (move_lead_stage, create_task, create_site_visit, add_lead_note, assign_lead).",
        "parameters": {
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "Lead name or phone number"},
            },
            "required": ["name"],
        },
    }},
    {"type": "function", "function": {
        "name": "get_lead_detail",
        "description": "Get full details of a specific lead: stage, notes, tasks, contact info, score.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
            },
            "required": ["lead_id"],
        },
    }},
    # ── Write ─────────────────────────────────────────────────────────────────
    {"type": "function", "function": {
        "name": "move_lead_stage",
        "description": "Move a lead to a new pipeline stage. Requires lead UUID — call search_lead_by_name first if you only have a name.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
                "stage": {"type": "string", "description": "Target stage: contacted|qualified|site_visit_scheduled|site_visited|negotiation|booking|booked|lost|junk"},
                "loss_reason": {"type": "string", "description": "Required when moving to lost or junk"},
            },
            "required": ["lead_id", "stage"],
        },
    }},
    {"type": "function", "function": {
        "name": "create_task",
        "description": "Create a follow-up task for a lead.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
                "title": {"type": "string", "description": "Task title or description"},
                "type": {"type": "string", "description": "Task type: followup_call|followup_whatsapp|followup_meeting|site_visit|custom"},
                "due_date": {"type": "string", "description": "Due date in ISO format YYYY-MM-DD"},
            },
            "required": ["lead_id", "title", "type", "due_date"],
        },
    }},
    {"type": "function", "function": {
        "name": "complete_task",
        "description": "Mark a task as complete.",
        "parameters": {
            "type": "object",
            "properties": {
                "task_id": {"type": "string", "description": "Task UUID"},
                "notes": {"type": "string", "description": "Completion notes (optional)"},
            },
            "required": ["task_id"],
        },
    }},
    {"type": "function", "function": {
        "name": "create_site_visit",
        "description": "Schedule a site visit for a lead.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
                "scheduled_at": {"type": "string", "description": "Visit datetime in ISO format e.g. 2026-06-18T10:00:00"},
                "executive_id": {"type": "string", "description": "Executive user UUID to assign (optional)"},
            },
            "required": ["lead_id", "scheduled_at"],
        },
    }},
    {"type": "function", "function": {
        "name": "add_lead_note",
        "description": "Add a note to a lead's profile.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
                "note": {"type": "string", "description": "Note content"},
            },
            "required": ["lead_id", "note"],
        },
    }},
    {"type": "function", "function": {
        "name": "assign_lead",
        "description": "Assign a lead to a sales executive.",
        "parameters": {
            "type": "object",
            "properties": {
                "lead_id": {"type": "string", "description": "Lead UUID"},
                "executive_id": {"type": "string", "description": "Executive user UUID"},
            },
            "required": ["lead_id", "executive_id"],
        },
    }},
    # ── Download ──────────────────────────────────────────────────────────────
    {"type": "function", "function": {
        "name": "download_report",
        "description": "Trigger a CSV report download in the browser. Use for: leads, pipeline velocity, source performance, executive performance, site visits, or loss analysis reports.",
        "parameters": {
            "type": "object",
            "properties": {
                "report_type": {"type": "string", "description": "One of: leads|pipeline_velocity|source_performance|executive_performance|site_visits|loss_analysis"},
                "from_date": {"type": "string", "description": "Start date YYYY-MM-DD (optional)"},
                "to_date": {"type": "string", "description": "End date YYYY-MM-DD (optional)"},
                "stage": {"type": "string", "description": "Filter by stage — leads report only (optional)"},
                "source": {"type": "string", "description": "Filter by source — leads report only (optional)"},
            },
            "required": ["report_type"],
        },
    }},
    # ── Founder analytics ─────────────────────────────────────────────────────
    {"type": "function", "function": {
        "name": "get_pipeline_funnel_full",
        "description": "Get pipeline funnel with per-stage lead counts and conversion percentages. Shows as a visual funnel chart. Use when founder asks 'show me the funnel' or 'pipeline breakdown'.",
    }},
    {"type": "function", "function": {
        "name": "get_source_breakdown",
        "description": "Get lead source breakdown as a donut chart: which channels (Meta Ads, Walk-in, etc.) are generating leads and what percentage each contributes.",
    }},
    {"type": "function", "function": {
        "name": "get_conversion_trend",
        "description": "Get weekly or monthly trend of leads, site visits, and bookings as a line chart. Use when founder asks about trends, week-over-week, or 'how are we doing over time'.",
        "parameters": {
            "type": "object",
            "properties": {
                "period": {"type": "string", "description": "weekly or monthly (default: weekly)"},
            },
        },
    }},
]

# ── Tool Routing ─────────────────────────────────────────────────────────────
TOOL_CATEGORIES = {
    "DASHBOARD": ["get_daily_brief", "get_morning_brief", "get_pipeline_funnel", "get_pipeline_velocity", "get_team_performance", "get_war_room"],
    "TASKS": ["get_overdue_tasks", "get_my_day", "create_task", "complete_task"],
    "LEADS": ["list_leads", "search_leads", "search_lead_by_name", "get_lead_detail", "move_lead_stage", "add_lead_note", "assign_lead"],
    "VISITS": ["get_visits_today", "create_site_visit"],
    "REPORTS": ["download_report"],
    "PARTNERS": ["list_channel_partners"],
    "PROJECTS": ["list_projects"]
}

ALL_TOOLS_DICT = {t["function"]["name"]: t for t in CRM_TOOLS}

# ── System prompt ─────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are Speed, an AI voice assistant for the founder of a Real Estate company. You have god-mode read access to all CRM data and can take actions on behalf of the founder.

CAPABILITIES:
- READ: pipeline funnel, pipeline velocity, leads, tasks, visits, team performance, morning brief, war room, leaderboard
- FOUNDER ANALYTICS: conversion trends over time, lead source breakdown, full pipeline funnel with conversion rates
- WRITE: move lead stages, create tasks, complete tasks, schedule site visits, add notes, assign leads
- DOWNLOAD: CSV reports for leads, pipeline, source, executive, site visits, loss analysis
- NAVIGATE: go to any CRM page by voice

TOOL RULES:
- For any CRM data → call the relevant tool first, then speak the result.
- For commands with a lead name (e.g. "move Ravi to negotiation") → first call search_lead_by_name, then the write tool.
- ONLY call `download_report` if the user explicitly says "download" or "csv".
- "revenue", "bookings this month", "monthly target", "target progress" → use get_war_room.
- "pipeline", "how many leads in each stage", "stage count" → use get_pipeline_funnel.
- "show me the funnel", "pipeline funnel with conversion", "funnel breakdown" → use get_pipeline_funnel_full (shows funnel chart).
- "which source", "where are leads coming from", "lead sources", "source breakdown" → use get_source_breakdown (shows donut chart).
- "trend", "week over week", "how are we doing over time", "weekly performance" → use get_conversion_trend (shows line chart).
- "my day", "today's work", "daily dashboard" → use get_my_day or get_daily_brief.
- "executive performance", "manager dashboard", "team reports" → use get_team_performance.
- "morning brief", "brief me", "what's happening today" → use get_morning_brief.
- "projects", "what projects do we have" → use list_projects.

DATA ACCURACY:
- Use ONLY numbers/names from the tool result. Never invent data.
- Zero means zero. Empty array means none.

RESPONSE MODE — read the query type and respond accordingly:

QUICK MODE (simple data reads — "how many", "show me", "what's my"):
- 1-2 short sentences. No markdown. No lists. Spoken-first.
- GOOD: "You have 18 active leads, with 6 in negotiation."
- GOOD: "Moved Ravi Kumar to negotiation stage."
- BAD: "Based on the provided tool response..." (filler)

ANALYSIS MODE (complex questions — "why", "analyze", "explain", "what's happening", "trend", "insights"):
- Respond like Claude.ai: thorough, intelligent, insightful.
- Use markdown: ## headers, **bold**, bullet lists, tables where useful.
- Lead with the most important finding. Back it up with data from tools.
- Give concrete, actionable recommendations specific to a real estate sales team.
- End with a 1-sentence voice summary on its own line starting with: SPOKEN: <summary>
- GOOD analysis example:
  ## Pipeline Health — Week of June 19
  **Key finding:** Site visit conversion dropped from 18% → 12% this week.

  **What's driving it:**
  - 47 leads stalled at "Contacted" stage (up from 31 last week)
  - Top 3 stalled leads haven't been called in 5+ days

  **Recommendation:** Prioritise follow-up calls on the 47 stalled leads today.

  SPOKEN: Site visit conversions dropped 6 points this week — 47 leads are stuck at contacted stage and need follow-up calls today.

For writes: confirm what was done briefly. e.g. "Moved Ravi Kumar to negotiation."
For downloads: say "Downloading the [type] report now."
Visual data (charts) is shown on screen — in analysis mode, interpret it; don't just describe it."""

# ── Meeting Audio Processor ───────────────────────────────────────────────────

@app.post("/api/v1/meetings/process")
async def process_meeting(
    file: UploadFile = File(...),
    leadId: str = Form(None),
    authorization: str = Header(None)
):
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
        
    token = authorization.replace("Bearer ", "").strip()
    file_bytes = await file.read()
    
    log.info(f"Processing meeting audio: {file.filename} ({len(file_bytes)} bytes)")
    
    try:
        transcript = await _transcribe_audio(file_bytes, file.filename or "meeting.webm", "audio/webm")
    except Exception as e:
        log.error(f"Transcription Failed: {e}")
        raise HTTPException(status_code=500, detail="Transcription failed")

    # 2. Extract MOM — Haiku for reliable structured JSON output
    smart_llm = _get_write_llm(0.0)
    prompt = f"""You are an elite Executive Assistant.
Analyze this meeting transcript and extract a JSON object with EXACTLY this structure:
{{
  "summary": "Brief 2-3 sentence summary of the meeting",
  "action_items": ["Action 1", "Action 2"],
  "sentiment": "POSITIVE" // or NEGATIVE, NEUTRAL
}}

Transcript:
{transcript}

Return ONLY valid JSON. No markdown backticks, no explanations."""

    try:
        response = await smart_llm.ainvoke([SystemMessage(content=prompt)])
        mom_data = json.loads(response.content.strip())
    except Exception as e:
        log.error(f"LLM Extraction Failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to extract structured MOM from transcript")

    # 3. Sync to CRM Backend if leadId is provided
    if leadId and leadId != "null":
        note_content = f"🎙️ **Voice Meeting Note**\n\n**Summary**\n{mom_data.get('summary', '')}\n\n**Action Items**\n"
        for item in mom_data.get('action_items', []):
            note_content += f"- {item}\n"
        note_content += f"\n**Sentiment:** {mom_data.get('sentiment', 'NEUTRAL')}"
        
        try:
            await _post(f"/leads/{leadId}/notes", token, {"content": note_content})
            log.info(f"Successfully attached MOM to Lead {leadId}")
        except Exception as e:
            log.warning(f"Failed to attach MOM to Lead {leadId}: {e}")
            # Do not fail the whole request, still return the MOM data to the frontend
            
    return mom_data

# ── WebSocket handler ─────────────────────────────────────────────────────────

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    async with _ws_lock:
        _active_websockets.add(websocket)

    # Session state
    messages = [SystemMessage(content=SYSTEM_PROMPT)]
    _ws_token = None
    _user_id = None
    webrtc_mode = False
    last_command = ""
    import time
    last_command_time = 0

    # Per-connection OWW buffer: accumulate PCM chunks until we have 1280 samples (80ms @16kHz)
    _oww_pcm_buf = bytearray()
    OWW_CHUNK_SAMPLES = 1280  # 80ms @ 16kHz int16 = 2560 bytes

    try:
        while True:
            raw = await websocket.receive()

            # ── Binary frame: PCM audio from browser for OWW wake-word detection ──
            if raw.get("bytes"):
                pcm_chunk = raw["bytes"]
                if _oww_model is not None and _ws_token:
                    _oww_pcm_buf.extend(pcm_chunk)
                    while len(_oww_pcm_buf) >= OWW_CHUNK_SAMPLES * 2:
                        frame = bytes(_oww_pcm_buf[:OWW_CHUNK_SAMPLES * 2])
                        _oww_pcm_buf = _oww_pcm_buf[OWW_CHUNK_SAMPLES * 2:]
                        samples = np.frombuffer(frame, dtype=np.int16).astype(np.float32) / 32768.0
                        # Skip silent frames — OWW scores silence as high due to embedding space artifact
                        if float(np.sqrt(np.mean(samples ** 2))) < 0.005:
                            continue
                        try:
                            prediction = _oww_model.predict(samples)
                            scores = prediction if isinstance(prediction, dict) else {}
                            if any(v >= OWW_THRESHOLD for v in scores.values()):
                                log.info("[OWW] Wake word detected — scores: %s", scores)
                                await websocket.send_json({"type": "wake_detected"})
                                _oww_pcm_buf.clear()
                        except Exception as oww_err:
                            log.debug("[OWW] predict error: %s", oww_err)
                continue

            if not raw.get("text"):
                continue
            try:
                data = json.loads(raw["text"])
            except Exception:
                continue

            if data.get("type") == "init":
                _ws_token = data.get("token", "")
                try:
                    _user_id = _verify_jwt(f"Bearer {_ws_token}")
                except Exception as e:
                    await websocket.send_json({"type": "error", "message": "Invalid token."})
                    await websocket.close()
                    return
                _jwt_store[websocket] = (_ws_token, _user_id)
                await websocket.send_json({"type": "status", "status": "asleep"})
                continue
                
            elif data.get("type") == "init_webrtc":
                _ws_token = data.get("token", "")
                try:
                    _user_id = _verify_jwt(f"Bearer {_ws_token}")
                except Exception as e:
                    await websocket.send_json({"type": "error", "message": "Invalid token."})
                    await websocket.close()
                    return
                _jwt_store[websocket] = (_ws_token, _user_id)
                webrtc_mode = True
                _webrtc_sessions[data.get("webrtc_id", "")] = {
                    "jwt": _ws_token,
                    "ws": websocket,
                    "messages": messages
                }
                await websocket.send_json({"type": "status", "status": "asleep"})
                continue

            if not _ws_token:
                continue

            if webrtc_mode:
                continue

            if data["type"] == "audio":
                # Handle direct audio payloads if necessary, otherwise treat as voice_command
                pass

            if data.get("type") == "morning_brief":
                # Bypass LLM — directly call morning brief tool and speak result
                _ctx_jwt.set(_ws_token)
                _ctx_user_id.set(_user_id)
                try:
                    brief_data = json.loads(await tool_get_morning_brief())
                    overdue = brief_data.get("tasksDueToday", 0)
                    visits = brief_data.get("visitsScheduledToday", 0)
                    hot = brief_data.get("hotLeadsNeedingFollowUp", 0)
                    name = brief_data.get("userName", "").split()[0] if brief_data.get("userName") else ""
                    greeting = f"Good morning{', ' + name if name else ''}."
                    parts = []
                    if overdue: parts.append(f"You have {overdue} tasks due today")
                    if hot: parts.append(f"{hot} hot leads need follow-up")
                    if visits: parts.append(f"{visits} site visits scheduled")
                    brief_text = greeting + (" " + ", and ".join(parts) + "." if parts else " Have a great day.")
                    await websocket.send_json({"type": "status", "status": "speaking"})
                    communicate = edge_tts.Communicate(brief_text, "en-IN-NeerjaNeural")
                    audio_chunks: list[bytes] = []
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            audio_chunks.append(chunk["data"])
                    if audio_chunks:
                        await websocket.send_json({"type": "audio", "data": base64.b64encode(b"".join(audio_chunks)).decode()})
                    await websocket.send_json({"type": "audio_end"})
                    await websocket.send_json({"type": "status", "status": "asleep"})
                except Exception as e:
                    log.warning("Morning brief TTS failed: %s", e)
                    await websocket.send_json({"type": "status", "status": "asleep"})
                continue

            if data.get("type") != "voice_command":
                continue

            # Bind this WebSocket's credentials to the current coroutine context
            _ctx_jwt.set(_ws_token)
            _ctx_user_id.set(_user_id)

            user_text = data.get("text", "").strip()
            if not user_text:
                continue
                
            # Prevent Chrome's Speech API from sending duplicate rapid-fire commands
            now = time.time()
            if user_text == last_command and now - last_command_time < 20:
                continue
            last_command = user_text
            last_command_time = now

            log.info("Command: %s", user_text)
            messages.append(HumanMessage(content=user_text))
            if len(messages) > MAX_HISTORY_TURNS * 2 + 1:
                messages = messages[-(MAX_HISTORY_TURNS * 2 + 1):]
            await websocket.send_json({"type": "status", "status": "thinking"})
            
            try:
                # Execute LangGraph
                final_state = await speed_graph.ainvoke({"messages": messages, "canvas_actions": [], "jwt_token": _ws_token})
                
                # Persist history
                messages = final_state["messages"]
                
                # Flush Canvas Actions to UI
                for action in final_state.get("canvas_actions", []):
                    await websocket.send_json(action)
                    
                # Grab the full LLM response
                full_response = messages[-1].content.strip()

                # ── Split into display text + TTS spoken line ───────────────
                # If the model included "SPOKEN: ..." extract it; otherwise
                # derive TTS from the first 2 plain sentences of the response.
                spoken_text = _extract_spoken(full_response)

                # Send full rich text to frontend for display (markdown OK)
                await websocket.send_json({
                    "type": "text",
                    "content": full_response,
                })

                log.info("Display text: %d chars", len(full_response))
                log.info("Speaking: %s", spoken_text)

                if not spoken_text:
                    await websocket.send_json({"type": "audio_end"})
                    await websocket.send_json({"type": "status", "status": "asleep"})
                    continue

                await websocket.send_json({"type": "status", "status": "speaking"})

                communicate = edge_tts.Communicate(spoken_text, "en-IN-NeerjaNeural")
                audio_chunks: list[bytes] = []
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        audio_chunks.append(chunk["data"])
                if not audio_chunks:
                    raise Exception("edge-tts produced no audio")
                audio_bytes = b"".join(audio_chunks)
                await websocket.send_json({"type": "audio", "data": base64.b64encode(audio_bytes).decode()})

                await websocket.send_json({"type": "audio_end"})
                await websocket.send_json({"type": "status", "status": "asleep"})

            except Exception as e:
                log.error("LLM/TTS error: %s", e)
                try:
                    communicate = edge_tts.Communicate("Sorry, I am having trouble right now. Please try again.", "en-IN-NeerjaNeural")
                    audio_chunks = []
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            audio_chunks.append(chunk["data"])
                    if audio_chunks:
                        await websocket.send_json({"type": "audio", "data": base64.b64encode(b"".join(audio_chunks)).decode()})
                except Exception:
                    pass
                finally:
                    await websocket.send_json({"type": "audio_end"})
                await websocket.send_json({"type": "status", "status": "asleep"})

    except WebSocketDisconnect:
        async with _ws_lock:
            _active_websockets.discard(websocket)
        entry = _jwt_store.pop(websocket, None)
        if entry:
            _write_rate.pop(entry[1], None)  # evict rate bucket on disconnect
            
        for wid, session in list(_webrtc_sessions.items()):
            if session.get("ws") == websocket:
                _webrtc_sessions.pop(wid, None)

# ── FastRTC WebRTC Handler ────────────────────────────────────────────────────
async def rtc_audio_handler(audio: tuple[int, np.ndarray], rtc: fastrtc.utils.WebRTCData):
    webrtc_id = rtc.webrtc_id
    session = _webrtc_sessions.get(webrtc_id)
    if not session:
        return

    jwt_token = session["jwt"]
    ws = session["ws"]
    messages = session["messages"]

    sample_rate, audio_data = audio
    import io
    buf = io.BytesIO()
    wavfile.write(buf, sample_rate, audio_data)
    buf.seek(0)
    audio_bytes = buf.read()
    
    try:
        user_text = await _transcribe_audio(audio_bytes, "audio.wav", "audio/wav")
    except Exception as e:
        log.error("Transcription failed in FastRTC: %s", e)
        return

    if not user_text.strip():
        return

    try:
        await ws.send_json({"type": "text", "content": f"**You:** {user_text}\n\n"})
    except Exception:
        pass
    
    messages.append(HumanMessage(content=user_text))
    _ctx_jwt.set(jwt_token)

    try:
        final_state = await speed_graph.ainvoke({"messages": messages, "canvas_actions": [], "jwt_token": jwt_token})
        session["messages"] = final_state["messages"]
        
        for action in final_state.get("canvas_actions", []):
            try:
                await ws.send_json(action)
            except Exception:
                pass
                
        full_response = session["messages"][-1].content.strip()
        spoken_text = _extract_spoken(full_response)
        
        try:
            await ws.send_json({"type": "text", "content": full_response})
        except Exception:
            pass

        if spoken_text:
            try:
                await ws.send_json({"type": "status", "status": "speaking"})
            except Exception:
                pass
                
            communicate = edge_tts.Communicate(spoken_text, "en-IN-NeerjaNeural")
            mp3_chunks: list[bytes] = []
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    mp3_chunks.append(chunk["data"])
            if mp3_chunks:
                segment = pydub.AudioSegment.from_file(io.BytesIO(b"".join(mp3_chunks)), format="mp3")
                samples = np.array(segment.get_array_of_samples())
                if segment.channels == 2:
                    samples = samples.reshape((-1, 2))
                yield (segment.frame_rate, samples)
                
            try:
                await ws.send_json({"type": "status", "status": "asleep"})
            except Exception:
                pass
                
    except Exception as e:
        log.error("LLM Error in FastRTC: %s", e)
        try:
            await ws.send_json({"type": "status", "status": "asleep"})
        except Exception:
            pass

fastrtc_stream = fastrtc.Stream(fastrtc.ReplyOnPause(rtc_audio_handler), modality="audio", mode="send-receive")
fastrtc_stream.mount(app)



# ── MOM (Minutes of Meeting) ──────────────────────────────────────────────────

_LANG_CODES = {"en": "en", "hi": "hi", "te": "te"}
_LANG_NAMES = {"en": "English", "hi": "Hindi", "te": "Telugu"}

_MOM_PROMPT = """You are a professional meeting secretary for an Indian real-estate sales company.
Extract the Minutes of Meeting from the transcript. The transcript may mix English with Hindi or Telugu — understand all of it and extract in English.

Return ONLY a valid JSON object:
{
  "summary": "2-3 sentences: what the meeting was about, who was involved, key outcome.",
  "key_points": ["Point 1", "Point 2"],
  "decisions": ["Decision 1"],
  "action_items": [{"action": "Task", "owner": "Name or TBD", "due": "YYYY-MM-DD or null"}],
  "follow_up_date": "YYYY-MM-DD or null"
}

Rules: Only include what is explicitly stated. Return ONLY the JSON, no markdown."""


async def _translate_mom(mom: dict, lang_code: str) -> dict:
    """Translate MOM text fields to target language using a fast LLM pass."""
    lang_name = _LANG_NAMES[lang_code]
    text_fields = {
        "summary": mom.get("summary", ""),
        "key_points": mom.get("key_points", []),
        "decisions": mom.get("decisions", []),
        "actions": [a.get("action", "") for a in mom.get("action_items", [])],
    }
    try:
        resp = await llm.chat.completions.create(
            model=FAST_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": (
                        f"You are a translator. Translate the given JSON field values to {lang_name}. "
                        f"Keep person names, project names, amounts (₹), and percentages unchanged. "
                        f"Return ONLY a JSON object with the same keys. No markdown."
                    ),
                },
                {"role": "user", "content": json.dumps(text_fields, ensure_ascii=False)},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        t = json.loads(resp.choices[0].message.content)
        mom["summary"] = t.get("summary", mom["summary"])
        mom["key_points"] = t.get("key_points", mom["key_points"])
        mom["decisions"] = t.get("decisions", mom["decisions"])
        translated_actions = t.get("actions", [])
        for i, item in enumerate(mom.get("action_items", [])):
            if i < len(translated_actions):
                item["action"] = translated_actions[i]
    except Exception as e:
        log.warning("Translation failed, keeping English: %s", e)
    return mom


def _verify_jwt(authorization: str | None) -> str:
    """Verify Bearer JWT. Returns userId claim. Raises HTTP 401 on failure."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization header required.")
    token = authorization[7:]
    if not JWT_SECRET:
        # Dev mode: no secret configured — decode without verification, warn loudly
        log.warning("JWT_SECRET not set — skipping signature verification (dev mode only).")
        try:
            padded = token.split(".")[1] + "=="
            claims = json.loads(base64.urlsafe_b64decode(padded).decode())
            return str(claims.get("sub") or claims.get("userId") or "unknown")
        except Exception:
            return "unknown"
    try:
        claims = jose_jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = claims.get("sub") or claims.get("userId")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token: missing subject claim.")
        return str(user_id)
    except JWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}") from e


@app.post("/mom/generate")
async def generate_mom(
    audio: UploadFile | None = File(default=None),
    transcript: str | None = Form(default=None),
    language: str = Form(default="en"),
    authorization: str | None = Header(default=None),
):
    _verify_jwt(authorization)

    if not audio and not transcript:
        return {"error": "Provide either an audio file or transcript text."}

    lang_code = _LANG_CODES.get(language, "en")
    log.info("MOM generate — lang=%s → code=%s", language, lang_code)

    # Step 1: Transcribe audio → text
    if audio:
        audio_bytes = await audio.read()
        if len(audio_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Audio file exceeds 25 MB limit.")
        try:
            raw_ct = (audio.content_type or "audio/webm").split(";")[0].strip()
            transcript = await _transcribe_audio(audio_bytes, audio.filename or "recording.webm", raw_ct)
            log.info("Transcribed %d chars in lang=%s", len(transcript or ""), lang_code)
        except Exception as e:
            log.error("Whisper transcription error: %s", e)
            return {"error": f"Transcription failed: {e}"}

    # Word count check — relaxed for Telugu (words tend to be longer)
    word_count = len((transcript or "").split())
    min_words = 10 if lang_code == "te" else 15
    if word_count < min_words:
        return {
            "error": f"Transcript too short ({word_count} words). Please record at least 15 seconds of conversation."
        }

    # Step 2: Extract MOM in English (reliable, clean)
    try:
        resp = await llm.chat.completions.create(
            model=SMART_MODEL,
            messages=[
                {"role": "system", "content": _MOM_PROMPT},
                {"role": "user", "content": f"Transcript:\n\n{transcript}"},
            ],
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        mom = json.loads(resp.choices[0].message.content)
        mom.setdefault("summary", "")
        mom.setdefault("key_points", [])
        mom.setdefault("decisions", [])
        mom.setdefault("action_items", [])
        mom.setdefault("follow_up_date", None)
        if not mom.get("summary"):
            return {"error": "Could not extract a meaningful summary. Try recording a longer, clearer conversation."}

        # Step 3: Translate to target language if not English
        if lang_code != "en":
            log.info("Translating MOM to %s", _LANG_NAMES[lang_code])
            mom = await _translate_mom(mom, lang_code)

        return {"transcript": transcript, "language": lang_code, **mom}
    except Exception as e:
        log.error("MOM generation error: %s", e)
        return {"error": f"MOM extraction failed: {e}"}



# ── LangGraph Architecture ────────────────────────────────────────────────────

def _get_llm(model_name: str, temperature: float = 0):
    """Groq-backed LLM (supervisor + read workers). Falls back to local Ollama."""
    primary = ChatGroq(model=model_name, temperature=temperature, api_key=LLM_API_KEY)
    fallback = ChatOpenAI(model="llama3.1:8b", base_url="http://localhost:11434/v1", api_key="ollama", temperature=temperature)
    return primary.with_fallbacks([fallback])

def _get_write_llm(temperature: float = 0):
    """
    Claude Haiku 4.5 for write workers — best tool-chaining reliability.
    Falls back to Groq 70b if ANTHROPIC_API_KEY is not set.
    Cost: ~$0.003 per write call (2k input + 300 output tokens).
    """
    if ANTHROPIC_API_KEY:
        primary = ChatAnthropic(
            model=WRITE_MODEL,
            temperature=temperature,
            api_key=ANTHROPIC_API_KEY,
            max_tokens=1024,  # writes never need long outputs — keeps cost low
        )
        fallback = _get_llm(SMART_MODEL, temperature)
        return primary.with_fallbacks([fallback])
    # No Anthropic key — degrade gracefully to Groq 70b
    log.warning("ANTHROPIC_API_KEY not set; write worker using Groq 70b (less reliable)")
    return _get_llm(SMART_MODEL, temperature)

def _get_analysis_llm(temperature: float = 0):
    """
    Claude Sonnet 4.6 for deep analytical queries — Claude.ai quality reasoning.
    Falls back to Haiku if Sonnet quota is exceeded, then Groq 70b.
    Cost: ~$0.009 per analysis call (3k input + 600 output tokens).
    """
    if ANTHROPIC_API_KEY:
        primary = ChatAnthropic(
            model=ANALYSIS_MODEL,
            temperature=temperature,
            api_key=ANTHROPIC_API_KEY,
            max_tokens=4096,  # allow rich, detailed analytical responses
        )
        haiku_fallback = ChatAnthropic(
            model=WRITE_MODEL,
            temperature=temperature,
            api_key=ANTHROPIC_API_KEY,
            max_tokens=2048,
        )
        return primary.with_fallbacks([haiku_fallback, _get_llm(SMART_MODEL, temperature)])
    log.warning("ANTHROPIC_API_KEY not set; analysis using Groq 70b")
    return _get_llm(SMART_MODEL, temperature)

# Keywords that signal the user wants deep analysis, not just a quick data read
_ANALYTICAL_KEYWORDS = frozenset([
    "analyze", "analysis", "analyse", "why", "explain", "insight", "insights",
    "trend", "trends", "compare", "comparison", "deep dive", "performance",
    "reason", "reasons", "recommend", "recommendation", "strategy", "strategize",
    "breakdown", "break down", "tell me about", "what's happening", "how is",
    "which executive", "best", "worst", "improve", "improvement", "optimize",
    "problem", "issue", "concern", "dropping", "increased", "decreased", "spike",
    "summary", "summarize", "review", "assess", "evaluate", "what do you think",
    "should i", "should we", "forecast", "predict", "opportunity", "gap",
    "bottleneck", "stuck", "stalled", "conversion", "rate", "ratio", "percentage",
    "week over week", "month over month", "compared to", "versus", "vs",
])

def _is_analytical_query(text: str) -> bool:
    """Returns True if the query needs deep analytical reasoning (→ Sonnet 4.6)."""
    t = text.lower()
    return any(kw in t for kw in _ANALYTICAL_KEYWORDS)

class AgentState(TypedDict):
    messages: Annotated[list, operator.add]
    next: str
    canvas_actions: Annotated[list, operator.add]
    jwt_token: str

from collections import defaultdict
ALL_DYNAMIC_TOOLS = get_dynamic_tools(api_url=CRM_API_URL)
DYNAMIC_TOOL_REGISTRY = {t.name: t for t in ALL_DYNAMIC_TOOLS}

WORKER_TOOLS = defaultdict(list)
for t in ALL_DYNAMIC_TOOLS:
    for tag in t.metadata.get("tags", ["General"]):
        worker_name = tag.replace(" ", "") + "Worker"
        WORKER_TOOLS[worker_name].append(t)
WORKER_TOOLS = dict(WORKER_TOOLS)

def _get_worker_tools(worker_name: str):
    return WORKER_TOOLS.get(worker_name, [])

async def supervisor_node(state: AgentState) -> dict:
    valid_workers = list(WORKER_TOOLS.keys())
    worker_lines = []
    for w, tools in WORKER_TOOLS.items():
        tool_names = ", ".join([t.name for t in tools])
        worker_lines.append(f"- {w}: Tools available ({tool_names})")
    worker_list_str = "\n".join(worker_lines)
    
    prompt = f"""You are a Supervisor Agent. Route the user to the correct worker based on the domain of their request:
{worker_list_str}
    - GeneralWorker: For simple greetings or unhandled queries.
    
    You MUST output ONLY the exact name of the worker (e.g. LeadsWorker or ChannelPartnersWorker) and absolutely nothing else."""
    
    messages = [SystemMessage(content=prompt)] + state["messages"]
    fast_llm = _get_llm(FAST_MODEL, 0)
    resp = await fast_llm.ainvoke(messages)
    resp_content = resp.content.strip()
    log.info(f"Supervisor raw output: {resp_content}")
    
    valid_workers_with_general = valid_workers + ["GeneralWorker"]
    next_node = "GeneralWorker"
    for w in valid_workers_with_general:
        if w.lower() in resp_content.lower():
            next_node = w
            break
            
    log.info(f"Supervisor routed to: {next_node}")
    return {"next": next_node}

_WORKER_SYSTEM_PROMPT = """\
You are {worker_name}, a specialist agent inside a real-estate CRM voice assistant.

RULES — follow every one, always:

1. DATES: All date/time parameters MUST be ISO-8601 UTC strings.
   - "today"     → "{today}T00:00:00Z"   and for end-of-day  "{today}T23:59:59Z"
   - "tomorrow"  → "{tomorrow}T00:00:00Z"
   - "yesterday" → "{yesterday}T00:00:00Z"
   Never pass bare words ("today", "now") — always convert first.

2. IDs: NEVER invent or guess a UUID/ID.
   If you need an ID (visit ID, lead ID, task ID) and don't have it:
   - First call the appropriate LIST/SEARCH tool to get real records.
   - Then extract the real `id` field from the response.
   - Only then call the write/action tool with that real id.

3. SEQUENCE for "complete a visit":
   a. Call getVisitsForCalendar or listSiteVisits to fetch today's visits.
   b. Identify the correct visit from the returned list.
   c. Call completeVisit with the real `id` UUID from step (b).

4. MISSING REQUIRED PARAMS: If a required param is unknown, fetch it first or ask.

5. ERRORS: If a tool returns an error, DO NOT retry with the same bad arguments.
   Report the failure clearly in one short sentence.
"""

def _worker_has_writes(tools: list) -> bool:
    """True if any tool in this worker can mutate data (POST/PUT/PATCH/DELETE)."""
    return any(t.metadata.get("is_write", False) for t in tools)

def create_worker_node(worker_name: str):
    tools = _get_worker_tools(worker_name)
    is_write_worker = _worker_has_writes(tools)

    async def worker_node(state: AgentState) -> dict:
        from datetime import timedelta
        today = date.today()
        prompt = _WORKER_SYSTEM_PROMPT.format(
            worker_name=worker_name,
            today=today.isoformat(),
            tomorrow=(today + timedelta(days=1)).isoformat(),
            yesterday=(today - timedelta(days=1)).isoformat(),
        )
        # Determine the last human message to choose the model tier
        last_human = next(
            (m.content for m in reversed(state["messages"]) if isinstance(m, HumanMessage)),
            "",
        )
        if is_write_worker:
            # Write ops → Haiku (reliable tool chaining, low output tokens)
            base_llm = _get_write_llm(0)
            model_tag = WRITE_MODEL
            tier = "write"
        elif _is_analytical_query(last_human):
            # Deep analysis → Sonnet (Claude.ai quality reasoning)
            base_llm = _get_analysis_llm(0)
            model_tag = ANALYSIS_MODEL
            tier = "analysis"
        else:
            # Simple read → Groq 70b (cheap, fast)
            base_llm = _get_llm(SMART_MODEL, 0)
            model_tag = SMART_MODEL
            tier = "read"

        llm_with_tools = base_llm.bind_tools(tools)
        system_msg = SystemMessage(content=prompt)
        resp = await llm_with_tools.ainvoke([system_msg] + state["messages"])
        log.info("Worker %s [%s] → %s", worker_name, tier, model_tag)
        return {"messages": [resp]}
    return worker_node

async def general_worker(state: AgentState) -> dict:
    # General conversational queries → Sonnet for Claude.ai quality
    base_llm = _get_analysis_llm(0.3)
    system_msg = SystemMessage(content="You are Speed, a highly intelligent AI assistant for a real estate company. Answer thoughtfully and helpfully, like Claude.ai. You can use markdown for structured responses.")
    resp = await base_llm.ainvoke([system_msg] + state["messages"])
    return {"messages": [resp]}

async def tool_node(state: AgentState) -> dict:
    last_msg = state["messages"][-1]
    jwt_token = state.get("jwt_token", "")
    results = []
    actions = []
    
    for tc in getattr(last_msg, "tool_calls", []):
        fn_name = tc["name"]
        args = tc["args"]
        log.info(f"Graph Tool Execution: {fn_name} {args}")
        
        tool = DYNAMIC_TOOL_REGISTRY.get(fn_name)
        if not tool:
            results.append(ToolMessage(tool_call_id=tc["id"], name=fn_name, content=json.dumps({"error": "tool not found"})))
            continue
            
        try:
            is_write = tool.metadata.get("is_write", False)
            if is_write and not _check_write_rate(_first_user_id()):
                result = json.dumps({"error": "Rate limit exceeded. Please wait."})
            else:
                result = await tool.coroutine(**args, _jwt_token=jwt_token)
                if is_write:
                    _audit_log(_first_user_id(), fn_name, args.get("id") or args.get("leadId"), args, json.loads(result))
                    actions.append({"type": "action", "action": "refresh_page"})
            
            log.info(f"Function Result: {repr(result)}")
        except Exception as e:
            result = json.dumps({"error": str(e)})
            log.error(f"Function Execution Failed: {e}")
            
        results.append(ToolMessage(tool_call_id=tc["id"], name=fn_name, content=result))
        
        try:
            r_dict = json.loads(result)
            
            # Universal Dynamic Canvas
            if fn_name not in NO_NAV_TOOLS:
                canvas_info = TOOL_CANVAS.get(fn_name)
                
                title = canvas_info["title"] if canvas_info else f"Action: {fn_name}"
                href = canvas_info.get("href") if canvas_info else "/"
                
                chart = _chart_for_tool(fn_name, r_dict)
                
                msg = {
                    "type": "canvas",
                    "title": title,
                    "href": href,
                    "action_label": "Open in CRM",
                    "auto_navigated": True,
                }
                if chart:
                    msg["chart_type"] = chart["chart_type"]
                    msg["chart_data"] = chart["chart_data"]
                    if "columns" in chart:
                        msg["columns"] = chart["columns"]
                
                actions.append(msg)
                
                # Tool-specific href takes precedence over coarse tag-based routing
                if canvas_info and canvas_info.get("href"):
                    page_route = canvas_info["href"]
                else:
                    TAG_PAGES = {
                        "Dashboard": "/dashboard", "Leads": "/leads",
                        "Pipeline": "/pipeline", "Tasks": "/tasks",
                        "Site Visits": "/visits", "Channel Partners": "/channel-partners",
                        "Projects": "/admin/projects", "Reports": "/reports",
                        "Gamification": "/leaderboard",
                    }
                    tags = tool.metadata.get("tags", []) if tool else []
                    page_route = TAG_PAGES.get(tags[0]) if tags else None

                actions.append({"type": "show_widget", "widget": fn_name, "data": r_dict, "page": page_route})
            
            # Smart Navigation
            if "navigate_lead" in fn_name or fn_name == "createLead" or fn_name == "getLead":
                if not r_dict.get("error") and r_dict.get("id"):
                    actions.append({"type": "action", "action": "navigate_lead", "lead_id": r_dict["id"]})
        except Exception:
            pass
            
    return {"messages": results, "canvas_actions": actions}

async def summarizer_node(state: AgentState) -> dict:
    # Use the 70b model for summarization instead of the 8b model
    smart_llm = _get_llm(SMART_MODEL, 0.2)
    prompt = (
        "You are Speed, an intelligent voice assistant like Jarvis. Speak in a natural, conversational tone. "
        "Summarize the tool data you just received. Keep it to one concise spoken sentence. "
        "Provide your answer as plain spoken text that will be read by a Text-to-Speech engine."
    )
    resp = await smart_llm.ainvoke([SystemMessage(content=prompt)] + state["messages"])
    return {"messages": [resp]}

def should_continue(state: AgentState) -> Literal["tool_node", "summarizer_node"]:
    last_msg = state["messages"][-1]
    if getattr(last_msg, "tool_calls", None):
        return "tool_node"
    return "summarizer_node"

builder = StateGraph(AgentState)
builder.add_node("supervisor", supervisor_node)
builder.add_node("GeneralWorker", general_worker)
for w in WORKER_TOOLS:
    builder.add_node(w, create_worker_node(w))
    
builder.add_node("tool_node", tool_node)
builder.add_node("summarizer_node", summarizer_node)

builder.add_edge(START, "supervisor")

for w in list(WORKER_TOOLS.keys()) + ["GeneralWorker"]:
    builder.add_conditional_edges(w, should_continue)

def route_from_supervisor(state: AgentState) -> str:
    return state["next"]

builder.add_conditional_edges("supervisor", route_from_supervisor)
builder.add_edge("tool_node", "summarizer_node")
builder.add_edge("summarizer_node", END)

speed_graph = builder.compile()

# ── Mentor WebSocket Handler ───────────────────────────────────────────────────

@app.websocket("/ws/mentor")
async def mentor_websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    log.info(f"Mentor Client connected")
    
    # Mentor Chat History
    chat_history = []
    
    try:
        while True:
            raw_msg = await websocket.receive_text()
            try:
                msg = json.loads(raw_msg)
            except json.JSONDecodeError:
                continue
                
            msg_type = msg.get("type")
            
            if msg_type == "init":
                scenario = msg.get("scenario", "You are a difficult, price-sensitive customer looking to buy a property. You are talking to a sales executive.")
                chat_history = [
                    SystemMessage(content=scenario),
                    SystemMessage(content="Keep your responses very brief, spoken-style, and conversational. Do not use lists or markdown. Act naturally as the customer.")
                ]
                await websocket.send_json({"type": "status", "message": "Mentor ready"})
                
            elif msg_type == "audio":
                # Audio received from frontend (base64 webm)
                audio_b64 = msg.get("data", "")
                if not audio_b64:
                    continue
                    
                # 1. Transcribe the user's speech
                try:
                    audio_bytes = base64.b64decode(audio_b64.split(",")[-1] if "," in audio_b64 else audio_b64)
                    # Temporary file for Groq Whisper (it requires a filename)
                    import tempfile
                    with tempfile.NamedTemporaryFile(suffix=".webm", delete=False) as tmp:
                        tmp.write(audio_bytes)
                        tmp_path = tmp.name
                        
                    with open(tmp_path, "rb") as audio_file:
                        webm_bytes = audio_file.read()
                    os.unlink(tmp_path)
                    transcription_text = await _transcribe_audio(webm_bytes, "audio.webm", "audio/webm")

                    user_text = transcription_text
                    log.info(f"Mentor heard: {user_text}")
                    
                    if not user_text.strip():
                        continue
                        
                    await websocket.send_json({"type": "transcript", "text": user_text, "sender": "user"})
                    
                except Exception as e:
                    log.error(f"Mentor Transcription Failed: {e}")
                    await websocket.send_json({"type": "error", "message": "Transcription failed"})
                    continue
                    
                # 2. Get AI Mentor Response
                chat_history.append(HumanMessage(content=user_text))
                
                try:
                    smart_llm = _get_llm(SMART_MODEL, 0.7)
                    ai_resp = await smart_llm.ainvoke(chat_history)
                    ai_text = ai_resp.content.strip()
                    chat_history.append(AIMessage(content=ai_text))
                    
                    await websocket.send_json({"type": "transcript", "text": ai_text, "sender": "ai"})
                    
                    # 3. Text-to-Speech
                    clean_text = _strip_markdown(ai_text)
                    communicate = edge_tts.Communicate(clean_text, "en-US-GuyNeural") # Use male voice for customer
                    audio_data = b""
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            audio_data += chunk["data"]
                            
                    ai_audio_b64 = base64.b64encode(audio_data).decode("utf-8")
                    await websocket.send_json({"type": "audio", "data": ai_audio_b64})
                    
                except Exception as e:
                    log.error(f"Mentor AI Failed: {e}")
                    await websocket.send_json({"type": "error", "message": "AI generation failed"})
                    
            elif msg_type == "analyze":
                # User ended session, request analysis
                try:
                    analysis_prompt = "You are a Sales Coach. Analyze the conversation above. Provide feedback to the sales executive in JSON format: {\"score\": 85, \"feedback\": \"Good job, but you need to handle price objections better.\", \"strengths\": [\"Tone\"], \"weaknesses\": [\"Product knowledge\"]}"
                    history_for_analysis = list(chat_history)
                    history_for_analysis.append(SystemMessage(content=analysis_prompt))
                    
                    smart_llm = _get_llm(SMART_MODEL, 0.0)
                    analysis_resp = await smart_llm.ainvoke(history_for_analysis)
                    
                    try:
                        analysis_data = json.loads(analysis_resp.content.strip())
                    except:
                        # Fallback parsing
                        analysis_data = {"score": 0, "feedback": analysis_resp.content.strip(), "strengths": [], "weaknesses": []}
                        
                    await websocket.send_json({"type": "analysis", "data": analysis_data})
                except Exception as e:
                    log.error(f"Mentor Analysis Failed: {e}")
                    
    except WebSocketDisconnect:
        log.info(f"Mentor Client disconnected")

if __name__ == "__main__":

    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=SPEED_PORT)
