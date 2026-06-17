"""
Speed AI — AWS Zero-Cost Production Server (v2.0.0)

A purely WebSocket-driven FastAPI backend.
No local microphone dependencies. No local LLM dependencies.
Uses Groq for blazing fast reasoning, and edge-tts for audio streaming.
"""

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager

import edge_tts
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from openai import AsyncOpenAI

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger("speed_ai")

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
CRM_API_URL: str = os.getenv("CRM_API_URL", "http://localhost:8080/api/v1")
GROQ_API_KEY: str | None = os.getenv("GROQ_API_KEY")
LLM_BASE_URL: str = os.getenv("LOCAL_LLM_URL", "http://localhost:11434/v1")
LLM_API_KEY: str = GROQ_API_KEY if GROQ_API_KEY and GROQ_API_KEY != "your_groq_api_key_here" else "local"
LOCAL_LLM_MODEL: str = os.getenv("LOCAL_LLM_MODEL", "qwen2.5:3b")
SPEED_PORT: int = int(os.getenv("SPEED_PORT", "8000"))
ALLOWED_ORIGIN: str = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")

# ---------------------------------------------------------------------------
# Global State
# ---------------------------------------------------------------------------
_ws_lock: asyncio.Lock
_active_websockets: set[WebSocket] = set()
_jwt_store: dict[WebSocket, str] = {}
llm: AsyncOpenAI

@asynccontextmanager
async def lifespan(app: FastAPI):
    global _ws_lock, llm
    _ws_lock = asyncio.Lock()
    
    llm = AsyncOpenAI(api_key=LLM_API_KEY, base_url=LLM_BASE_URL)
    log.info("Speed AI ready — LLM: %s @ %s", LOCAL_LLM_MODEL, LLM_BASE_URL)
    yield
    log.info("Speed AI Server shutting down.")

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[ALLOWED_ORIGIN, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# CRM tool implementations
# ---------------------------------------------------------------------------
async def _crm_get(path: str, token: str) -> dict:
    async with httpx.AsyncClient(timeout=10.0) as client:
        r = await client.get(
            f"{CRM_API_URL}{path}",
            headers={"Authorization": f"Bearer {token}"},
        )
        r.raise_for_status()
        return r.json()

def _first_jwt() -> str | None:
    return next(iter(_jwt_store.values()), None)

async def tool_get_daily_brief() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _crm_get("/dashboard/executive", token))
    except Exception as e: return json.dumps({"error": str(e)})

async def tool_get_pipeline_funnel() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _crm_get("/pipeline/kanban", token))
    except Exception as e: return json.dumps({"error": str(e)})

async def tool_get_team_performance() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _crm_get("/dashboard/manager", token))
    except Exception as e: return json.dumps({"error": str(e)})

async def tool_search_leads(query: str) -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try: return json.dumps(await _crm_get(f"/leads?q={query}&size=5", token))
    except Exception as e: return json.dumps({"error": str(e)})

async def tool_get_overdue_tasks() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    try:
        count_data = await _crm_get("/tasks/overdue-count", token)
        task_data = await _crm_get("/tasks?status=overdue&size=10", token)
        return json.dumps({"overdue_count": count_data, "tasks": task_data})
    except Exception as e: return json.dumps({"error": str(e)})

async def tool_get_visits_today() -> str:
    token = _first_jwt()
    if not token: return json.dumps({"error": "not authenticated"})
    from datetime import date
    today = date.today().isoformat()
    try: return json.dumps(await _crm_get(f"/site-visits?dateFrom={today}&dateTo={today}&size=20", token))
    except Exception as e: return json.dumps({"error": str(e)})

TOOL_REGISTRY = {
    "get_daily_brief": tool_get_daily_brief,
    "get_pipeline_funnel": tool_get_pipeline_funnel,
    "get_team_performance": tool_get_team_performance,
    "search_leads": tool_search_leads,
    "get_overdue_tasks": tool_get_overdue_tasks,
    "get_visits_today": tool_get_visits_today,
}

CRM_TOOLS = [
    {"type": "function", "function": {"name": "get_daily_brief", "description": "Get executive daily summary of leads, visits, bookings."}},
    {"type": "function", "function": {"name": "get_pipeline_funnel", "description": "Get kanban count of leads per stage."}},
    {"type": "function", "function": {"name": "get_team_performance", "description": "Get manager dashboard with team KPIs."}},
    {"type": "function", "function": {"name": "search_leads", "parameters": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}}},
    {"type": "function", "function": {"name": "get_overdue_tasks", "description": "Get overdue follow-up tasks."}},
    {"type": "function", "function": {"name": "get_visits_today", "description": "Get site visits scheduled for today."}},
]

def _strip_markdown(text: str) -> str:
    """Remove markdown from LLM output — safety net before text reaches TTS."""
    import re
    text = re.sub(r'^#{1,6}\s+', '', text, flags=re.MULTILINE)
    text = re.sub(r'\*{1,3}([^*\n]+)\*{1,3}', r'\1', text)
    text = re.sub(r'^[ \t]*[-*•]\s+', '', text, flags=re.MULTILINE)
    text = re.sub(r'^\s*\d+\.\s+', '', text, flags=re.MULTILINE)
    text = re.sub(r'\n+', ' ', text).strip()
    parts = re.split(r'(?<=[.!?])\s+', text)
    return ' '.join(parts[:2]).strip()


SYSTEM_PROMPT = """You are Speed, an AI voice assistant for the founder of Sri Tirumala Housing.

TOOLS:
- For business data (pipeline, leads, tasks, visits, team) → call the relevant CRM tool first.
- General questions → answer directly, no tool needed.
- After fetching data, the CRM page opens automatically so the founder sees the full details.

DATA ACCURACY:
- Use ONLY numbers from the tool result. Never invent data.
- Zero means zero. Empty array means none. Say exactly what the data shows.

OUTPUT FORMAT — CRITICAL RULES (you are a TTS voice, not a chat UI):
1. Speak the actual answer with the real numbers. Never say "I've pulled it up" — that is useless.
2. Maximum TWO short sentences. One is better.
3. NO markdown — no asterisks, bullets, headers, hyphens, or numbered lists.
4. Never enumerate individual names. Summarise the total and ONE key insight.
5. Never start with filler: no "Sure", "Certainly", "Based on the data", "Here is".

GOOD: "You have 18 active leads this month, with 6 currently in negotiation."
GOOD: "Your team made 43 calls this week at a 31 percent connection rate."
GOOD: "You have one task due today and no site visits scheduled."
BAD: "I've pulled up your pipeline." (no actual data)
BAD: "- Negotiation: 6 leads\\n- Booked: 4 leads" (markdown in a voice response)
BAD: "Based on the provided tool response..." (filler)"""

# ---------------------------------------------------------------------------
# WebSocket API
# ---------------------------------------------------------------------------
async def broadcast_ws(payload: dict) -> None:
    async with _ws_lock:
        dead = set()
        for ws in _active_websockets:
            try: await ws.send_json(payload)
            except Exception: dead.add(ws)
        _active_websockets -= dead
        for ws in dead: _jwt_store.pop(ws, None)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    async with _ws_lock:
        _active_websockets.add(websocket)
    
    # Store chat history locally for this session
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    
    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except Exception:
                continue
                
            if msg.get("type") == "auth":
                _jwt_store[websocket] = msg.get("token", "")
                log.info("Client authenticated via WS")
                continue
                
            if msg.get("type") == "voice_command":
                user_text = msg.get("text", "").strip()
                if not user_text:
                    continue
                
                log.info(f"Received command: {user_text}")
                
                # Signal frontend we are thinking
                await websocket.send_json({"type": "status", "status": "thinking"})
                
                messages.append({"role": "user", "content": user_text})
                
                try:
                    resp = await llm.chat.completions.create(
                        model=LOCAL_LLM_MODEL,
                        messages=messages,
                        tools=CRM_TOOLS,
                        temperature=0.2,
                    )
                    llm_msg = resp.choices[0].message
                    messages.append(llm_msg)
                    
                    assistant_text = llm_msg.content or ""
                    
                    # Tool Execution
                    if llm_msg.tool_calls:
                        for tc in llm_msg.tool_calls:
                            fn_name = tc.function.name
                            fn_args = json.loads(tc.function.arguments or "{}") or {}
                            
                            log.info(f"Executing tool: {fn_name}")
                            fn = TOOL_REGISTRY.get(fn_name)
                            if fn:
                                result = await fn(**fn_args)
                                
                                # Send Canvas Widget command to frontend
                                await websocket.send_json({
                                    "type": "show_widget",
                                    "widget": fn_name,
                                    "data": json.loads(result)
                                })
                            else:
                                result = json.dumps({"error": "tool not found"})
                                
                            messages.append({
                                "tool_call_id": tc.id,
                                "role": "tool",
                                "name": fn_name,
                                "content": result,
                            })
                            
                        # Get final spoken summary
                        final_resp = await llm.chat.completions.create(
                            model=LOCAL_LLM_MODEL,
                            messages=messages,
                            temperature=0.2,
                        )
                        assistant_text = final_resp.choices[0].message.content.strip()
                        messages.append({"role": "assistant", "content": assistant_text})

                    # Strip any markdown before TTS
                    assistant_text = _strip_markdown(assistant_text)
                    log.info("Speaking: %s", assistant_text)

                    # Generate TTS
                    await websocket.send_json({"type": "status", "status": "speaking"})
                    await websocket.send_json({"type": "ai_response", "text": assistant_text})
                    
                    communicate = edge_tts.Communicate(assistant_text, "en-IN-NeerjaNeural", rate="+5%")
                    mp3_bytes = b""
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            mp3_bytes += chunk["data"]
                            
                    import base64
                    b64_audio = base64.b64encode(mp3_bytes).decode("utf-8")
                    await websocket.send_json({"type": "audio", "data": b64_audio})
                    await websocket.send_json({"type": "status", "status": "asleep"})
                    
                except Exception as e:
                    log.error(f"LLM/TTS Error: {e}", exc_info=True)
                    await websocket.send_json({"type": "status", "status": "asleep"})
                    
    except WebSocketDisconnect:
        async with _ws_lock:
            if websocket in _active_websockets:
                _active_websockets.remove(websocket)
            _jwt_store.pop(websocket, None)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=SPEED_PORT)
