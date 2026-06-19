# Speed AI — v2.0

Speed is the voice-first AI copilot for Sri Tirumala Housing's CRM. Say "Hey Speed" and ask anything about your pipeline, team, leads, tasks, or site visits — Speed speaks back a concise answer and opens the relevant CRM page automatically.

---

## Architecture

```
Browser mic (Web Speech API)
    ↓  wake word detected → "Hey Speed"
    ↓  command captured  → "show me the pipeline"
WebSocket → FastAPI server (speed_ai_server.py)
    ↓  Groq LLM (llama-3.3-70b-versatile) — tool call
    ↓  CRM backend API  (Spring Boot / localhost:8080)
    ↓  edge-tts (Microsoft Neerja Neural, en-IN)
WebSocket ← base64 MP3 audio
Browser plays audio + navigates to CRM page
```

| Layer           | Technology                              |
| --------------- | --------------------------------------- |
| Wake word + STT | Browser Web Speech API (Chrome)         |
| LLM             | Groq `llama-3.3-70b-versatile`          |
| TTS             | Microsoft edge-tts `en-IN-NeerjaNeural` |
| Server          | FastAPI + uvicorn (Python)              |
| Transport       | WebSocket (`ws://127.0.0.1:8000/ws`)    |

---

## What Speed Can Do Right Now

### Voice Commands → CRM Data

| What you say                                   | Tool called            | CRM page opened |
| ---------------------------------------------- | ---------------------- | --------------- |
| "Hey Speed, daily brief" / "what's my summary" | `get_daily_brief`      | `/dashboard`    |
| "show me the pipeline" / "funnel numbers"      | `get_pipeline_funnel`  | `/pipeline`     |
| "how's the team doing" / "team performance"    | `get_team_performance` | `/leaderboard`  |
| "find lead [name/phone]" / "search for Ravi"   | `search_leads`         | `/leads`        |
| "any overdue tasks" / "pending follow-ups"     | `get_overdue_tasks`    | `/tasks`        |
| "site visits today" / "who's visiting today"   | `get_visits_today`     | `/site-visits`  |

### General Questions (no tool needed)

Speed answers directly without opening any page:

- "What day is it?"
- "Remind me what the negotiation stage means"
- Any non-CRM question

### What Speed Does NOT Do (yet)

- Cannot create or update leads by voice
- Cannot move a lead to a different stage by voice
- Cannot send messages or emails
- Cannot read individual lead details (only aggregates/counts)
- Does not work in Safari or Firefox (Web Speech API is Chrome-only)

---

## Setup

### Prerequisites

- Python 3.11+
- A Groq API key (free tier: https://console.groq.com)
- CRM backend running on `http://localhost:8080`
- Chrome browser (Web Speech API required)

### Install

```bash
cd speed_ai
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Configure

Copy `.env.example` to `.env` and set:

```env
GROQ_API_KEY=gsk_your_actual_key_here
CRM_API_URL=http://localhost:8080/api/v1
LOCAL_LLM_URL=https://api.groq.com/openai/v1
LOCAL_LLM_MODEL=llama-3.3-70b-versatile
SPEED_PORT=8000
ALLOWED_ORIGIN=http://localhost:3000
```

### Run

```bash
python speed_ai_server.py
```

Server starts at `ws://127.0.0.1:8000/ws`.

---

## How to Use

1. Open the CRM in Chrome
2. Log in as `SALES_HEAD` or `SUPER_ADMIN`
3. Say **"Hey Speed"** — the orb appears at the bottom of the screen
4. Ask your question — e.g. _"how many leads are in negotiation?"_
5. Speed speaks the answer and opens the relevant CRM page

**Wake words:** "Hey Speed", "OK Speed", "Hi Speed"

---

## Access Control

Speed is only visible and active for users with role `SALES_HEAD` or `SUPER_ADMIN`. Other roles see nothing.

---

## Files

| File                 | Purpose                                    |
| -------------------- | ------------------------------------------ |
| `speed_ai_server.py` | FastAPI WebSocket server — LLM, tools, TTS |
| `requirements.txt`   | Python dependencies                        |
| `.env`               | Runtime config (gitignored)                |
| `.env.example`       | Config template                            |
| `VISION.md`          | Product direction and roadmap              |
