# Speed AI v3.0 — Setup Guide

Works on **macOS, Linux, and Windows**. No extra hardware required — wake word and STT run entirely in the browser via Chrome's Web Speech API.

---

## Prerequisites

| Requirement   | Notes                                                                       |
| ------------- | --------------------------------------------------------------------------- |
| Python 3.10+  | `python3 --version` to check                                                |
| Node.js 18+   | For the Next.js frontend                                                    |
| Google Chrome | **Required** — Web Speech API is Chrome-only. Firefox/Safari not supported. |
| Groq API key  | Free at https://console.groq.com — no credit card needed                    |

---

## Step 1 — Get a Groq API key

1. Go to https://console.groq.com
2. Sign up (free)
3. Create an API key
4. Copy it — you'll need it in Step 3

Groq's free tier is sufficient for production use. Speed AI uses:

- `llama-3.1-8b-instant` — fast navigation commands (~200ms)
- `llama-3.3-70b-versatile` — CRM data queries and writes (~800ms)
- `whisper-large-v3` — MOM audio transcription

---

## Step 2 — Python virtual environment

### macOS / Linux

```bash
cd /path/to/sth-crm-web/speed_ai

python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

### Windows (PowerShell)

```powershell
cd C:\path\to\sth-crm-web\speed_ai

python -m venv .venv
.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

> If PowerShell blocks script execution:
> `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`

---

## Step 3 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and set the required values:

```bash
# Required — your Groq API key
GROQ_API_KEY=gsk_your_key_here

# Required — your running Spring Boot backend
CRM_API_URL=http://localhost:8080/api/v1

# Required for production — shared JWT secret with Spring Boot
# Leave empty in dev (server will warn but still work)
JWT_SECRET=

# Match your Next.js dev server origin
ALLOWED_ORIGIN=http://localhost:3000
```

Everything else in `.env.example` has working defaults.

---

## Step 4 — Configure the Next.js frontend

```bash
cd /path/to/sth-crm-web
cp .env.example .env.local
```

Open `.env.local`:

```bash
# Your Spring Boot backend URL
NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1

# Speed AI WebSocket (must match SPEED_PORT in speed_ai/.env)
NEXT_PUBLIC_SPEED_AI_WS_URL=ws://127.0.0.1:8000/ws

# Customer portal service token (get from Spring Boot admin)
# Leave empty if portal not needed yet
CRM_SERVICE_TOKEN=
```

---

## Step 5 — Run everything (3 terminals)

**Terminal 1 — Spring Boot backend**

```bash
# In your Spring Boot project
./mvnw spring-boot:run
# Verify: http://localhost:8080/swagger-ui/index.html
```

**Terminal 2 — Speed AI server**

```bash
cd /path/to/sth-crm-web/speed_ai
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1
python speed_ai_server.py
```

Expected output:

```
INFO  speed_ai: Speed AI v3.0 — fast=llama-3.1-8b-instant  smart=llama-3.3-70b-versatile  @https://api.groq.com/openai/v1
INFO  uvicorn: Application startup complete.
INFO  uvicorn: Uvicorn running on http://0.0.0.0:8000
```

**Terminal 3 — Next.js frontend**

```bash
cd /path/to/sth-crm-web
npm install
npm run dev
# Open: http://localhost:3000
```

---

## Step 6 — Grant microphone permission

Speed AI uses Chrome's Web Speech API for wake word detection and STT.

1. Open `http://localhost:3000` in **Chrome**
2. Log in as `SALES_HEAD` or `SUPER_ADMIN`
3. Chrome will prompt for microphone access when Speed AI first activates — click **Allow**
4. The disclosure modal will appear on first use — click **Got it, continue**

> **macOS only:** Also grant mic permission to Chrome in:
> `System Settings → Privacy & Security → Microphone → enable Chrome`

---

## Step 7 — Test it

Say **"Hey Speed"** — the orb at the bottom-center of the screen turns blue (LISTENING).

### Quick test commands

```
"Hey Speed, what's my daily brief?"
"Hey Speed, show me the pipeline"
"Hey Speed, how many leads are in negotiation?"
"Hey Speed, any overdue tasks?"
"Hey Speed, take me to the war room"
"Hey Speed, move [lead name] to negotiation"
"Hey Speed, download the leads report"
```

### What to expect

| What you say   | What happens                               |
| -------------- | ------------------------------------------ |
| "Hey Speed"    | Orb turns blue (LISTENING)                 |
| Voice command  | Orb turns amber (THINKING ~200-800ms)      |
| Response ready | Orb turns green (SPEAKING), audio plays    |
| Done speaking  | Orb returns to idle, wake word reactivates |

---

## Environment variable reference

### `speed_ai/.env`

| Variable            | Default                         | Description                                                                    |
| ------------------- | ------------------------------- | ------------------------------------------------------------------------------ |
| `GROQ_API_KEY`      | —                               | **Required.** Groq API key                                                     |
| `CRM_API_URL`       | `http://localhost:8080/api/v1`  | Spring Boot backend URL                                                        |
| `JWT_SECRET`        | —                               | Shared HMAC secret for JWT verification. Empty = dev mode (warns, still works) |
| `JWT_ALGORITHM`     | `HS256`                         | JWT signing algorithm                                                          |
| `WRITE_RATE_LIMIT`  | `30`                            | Max write operations per user per 60s                                          |
| `AUDIT_LOG_PATH`    | `/var/log/speed_ai_audit.jsonl` | Write operation audit log                                                      |
| `MAX_HISTORY_TURNS` | `10`                            | Conversation turns kept in memory                                              |
| `SPEED_PORT`        | `8000`                          | Server port                                                                    |
| `ALLOWED_ORIGIN`    | `http://localhost:3000`         | CRM frontend origin (CORS)                                                     |

### `.env.local` (Next.js)

| Variable                      | Description                                   |
| ----------------------------- | --------------------------------------------- |
| `NEXT_PUBLIC_API_URL`         | Spring Boot base URL (browser-visible)        |
| `NEXT_PUBLIC_SPEED_AI_WS_URL` | Speed AI WebSocket URL                        |
| `CRM_SERVICE_TOKEN`           | Portal service account JWT (server-side only) |
| `CRM_API_URL`                 | Spring Boot base URL (server-side proxy)      |

---

## Troubleshooting

### Speed AI orb doesn't appear

- Confirm you're logged in as `SALES_HEAD` or `SUPER_ADMIN` (other roles don't have access)
- Check that `NEXT_PUBLIC_SPEED_AI_WS_URL` points to the running Speed AI server

### Wake word not triggering

- **Must use Chrome** — Web Speech API is not supported in Firefox or Safari
- Check Chrome has microphone permission (`chrome://settings/content/microphone`)
- macOS: grant mic to Chrome in System Settings → Privacy & Security → Microphone

### Speed AI server: "groq api key not set"

- Set `GROQ_API_KEY` in `speed_ai/.env`

### Speed AI server: "JWT_SECRET not set — skipping signature verification"

- Expected in dev. Set `JWT_SECRET` in `speed_ai/.env` to match Spring Boot's JWT secret for production.

### WebSocket connection refused

- Confirm Speed AI server is running on port 8000: `curl http://127.0.0.1:8000/docs`
- Confirm `NEXT_PUBLIC_SPEED_AI_WS_URL=ws://127.0.0.1:8000/ws` in `.env.local`

### MOM page: "Could not reach Speed AI server"

- Speed AI server must be running for MOM to work
- Check `NEXT_PUBLIC_SPEED_AI_WS_URL` — MOM derives its HTTP URL from this value

### Customer portal returns 503

- Set `CRM_SERVICE_TOKEN` in `.env.local`
- This requires the `PORTAL_SERVICE` role account to be created in Spring Boot first (see `docs/backend/IMPLEMENTATION_PLAN.md` Phase 5)
