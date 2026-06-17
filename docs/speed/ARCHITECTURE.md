# Speed AI — Architecture

## System diagram

```
┌─────────────────────────────────────────────────────────────┐
│ Founder's Machine (MacBook / Desktop)                        │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Browser (Chrome / Safari)                            │   │
│  │                                                      │   │
│  │  Next.js STH-CRM app                                │   │
│  │   └── SpeedCopilot component                        │   │
│  │         ├── Status orb (bottom-right)               │   │
│  │         ├── Response panel                          │   │
│  │         ├── window.speechSynthesis (TTS — free)     │   │
│  │         └── WebSocket ──────────────┐               │   │
│  └─────────────────────────────────────┼───────────────┘   │
│                                         │ ws://127.0.0.1:8000/ws
│  ┌──────────────────────────────────────┼───────────────┐   │
│  │ speed_ai_server.py (FastAPI)         │               │   │
│  │                                      │               │   │
│  │  ┌─────────────┐   ┌─────────────┐  │               │   │
│  │  │ openwakeword│   │faster-whisper│  │               │   │
│  │  │ (always-on, │   │ small.en     │  │               │   │
│  │  │ ~0% CPU)    │   │ (local CPU)  │  │               │   │
│  │  └──────┬──────┘   └──────┬──────┘  │               │   │
│  │         │ wake word        │ text    │               │   │
│  │         └──────────┬───────┘         │               │   │
│  │                    ▼                  │               │   │
│  │  ┌──────────────────────────────┐    │               │   │
│  │  │ Ollama  (qwen2.5:3b)         │    │               │   │
│  │  │ + CRM tool definitions       │    │               │   │
│  │  └──────────────┬───────────────┘    │               │   │
│  │                 │ tool calls          │               │   │
│  │                 ▼                     │               │   │
│  │  ┌──────────────────────────────┐    │               │   │
│  │  │ CRM API client (httpx)       │    │               │   │
│  │  │ uses JWT forwarded from      │    │               │   │
│  │  │ browser on WS connect        │    │               │   │
│  │  └──────────────────────────────┘    │               │   │
│  │                   │                  │               │   │
│  └───────────────────┼──────────────────┘               │   │
│                      │ HTTPS                             │   │
└──────────────────────┼──────────────────────────────────┘   │
                       ▼                                        
          STH-CRM Spring Boot backend                          
          (app.sritirumalahousing.co.in/api/v1)                
```

---

## Components

| Component | What it is | Where it runs |
|---|---|---|
| **SpeedCopilot** | React component — WebSocket client, status orb, response panel, Web Speech TTS | Browser (Next.js) |
| **speed_ai_server.py** | FastAPI sidecar — wake word, STT, LLM orchestration, CRM tool calls | Local machine (Python 3.11+) |
| **openwakeword** | ONNX wake word detection — always-on background listener | Local machine |
| **faster-whisper** | Local STT — transcribes recorded audio to text | Local machine (CPU) |
| **Ollama / qwen2.5:3b** | Local LLM — reasoning + tool calling | Local machine (Metal GPU on Apple Silicon) |
| **Web Speech API** | Browser-native TTS — speaks Speed's responses aloud | Browser (OS voice engine) |

---

## Request lifecycle — "Hey Speed, how many overdue tasks?"

```
1.  openwakeword listens continuously on the mic at 16kHz.
    ~0% CPU at idle. No audio is sent anywhere.

2.  "Hey Speed" is heard → confidence score > 0.5 → wake word fires.
    Python broadcasts { type: "status", status: "listening" } via WebSocket.
    Browser orb turns blue.

3.  Python starts recording audio until 1.5s of silence.
    Broadcasts { type: "status", status: "thinking" } when recording ends.

4.  faster-whisper (small.en, local CPU) transcribes audio → text.
    "how many overdue tasks do I have"
    Broadcasts { type: "transcript", text: "..." } to browser.

5.  qwen2.5:3b (Ollama, local) receives text + CRM tool definitions.
    Decides to call: get_overdue_tasks()

6.  Python's tool executor calls:
      GET https://app.sritirumalahousing.co.in/api/v1/tasks?status=overdue&size=10
    using the JWT stored from the browser's WebSocket connect handshake.

7.  CRM backend validates JWT, returns JSON list of overdue tasks.

8.  qwen2.5:3b receives the JSON, synthesises a spoken response:
    "You have 7 overdue follow-up tasks. The oldest is a callback for Ramesh Kumar,
    now 3 days past due."

9.  Python broadcasts:
      { type: "ai_response", text: "You have 7 overdue..." }

10. Browser receives the message:
    - Renders text in the response panel.
    - window.speechSynthesis.speak(utterance) → OS speaks the text aloud.
    - Status orb turns green while speaking, then gray when done.

Total time on Apple Silicon M2: ~1.4 seconds.
```

---

## Why each component was chosen

| | Why |
|---|---|
| **openwakeword** | MIT-licensed, runs fully on-device, ONNX runtime, supports custom model training. Alternative (Porcupine) requires a commercial licence. |
| **faster-whisper** | CTranslate2-quantised Whisper — 2-4× faster than original Whisper on CPU with `int8` quantisation. Fully local. No data leaves the machine. |
| **qwen2.5:3b via Ollama** | Best-in-class function calling at the 3B parameter tier. Runs at ~1-2 tok/s on Apple Silicon via Metal GPU. Ollama's OpenAI-compatible endpoint means zero client-side changes if we ever want to swap models. |
| **Web Speech API for TTS** | Built into every modern browser. Zero latency, zero cost, no round-trip. Alternative (pyttsx3) only works on the sidecar machine's speakers — breaks if the browser and sidecar are on different machines. |
| **FastAPI sidecar** | Async-first Python framework. The WebSocket + background audio loop runs cleanly with asyncio. The `/health` endpoint lets the React app detect availability. |
| **JWT forwarding** | Speed reuses the founder's existing authenticated session. No separate service account, no second login, no credentials stored in the sidecar. The JWT expires normally — the browser refreshes it and forwards the new one. |

---

## Audio pipeline (thread model)

```
asyncio event loop (main thread)
    │
    ├── FastAPI request handlers (WebSocket /ws, GET /health)
    │
    └── _ai_loop() coroutine
          │
          ├── asyncio.to_thread(_wait_for_wake_word)   ← thread pool
          │     └── sounddevice InputStream
          │           └── openwakeword.predict()
          │
          ├── asyncio.to_thread(_record_until_silence) ← thread pool
          │     └── sounddevice InputStream (VAD)
          │
          └── asyncio.to_thread(whisper.transcribe)    ← thread pool

Thread → event loop communication:
  broadcast_from_thread(payload)
    → asyncio.run_coroutine_threadsafe(broadcast_ws(payload), _event_loop)
```

This pattern keeps the event loop non-blocking. Audio operations are inherently blocking (they wait for real-time audio) — moving them into `asyncio.to_thread` lets the WebSocket remain responsive during recording.

---

## Security model

| Concern | How it's handled |
|---|---|
| **Sidecar network exposure** | Binds to `127.0.0.1` only — not accessible from LAN or internet |
| **CORS** | `ALLOWED_ORIGIN` env var — defaults to `http://localhost:3000`, set to prod URL in production |
| **WebSocket auth** | 10-second timeout for auth handshake. Connection closed with code 4001 if no valid `{ type: "auth", token }` message arrives |
| **JWT storage** | In-memory only (`_jwt_store` dict). Never written to disk. Cleared on disconnect. |
| **CRM write operations** | Speed has no write tools. All 8 tools are read-only GET calls. A misheard command cannot mutate data. |
| **Audio privacy** | All audio is processed locally. Nothing leaves the machine. The CRM API calls carry text only (no voice data). |
| **Token expiry** | If a CRM API call returns 401 (expired JWT), the error is surfaced as a spoken response. The browser's existing TanStack Query auth interceptor will refresh the token automatically, and the next WS message updates the sidecar's stored token. |

---

## Latency budget (Apple Silicon M2)

| Step | Typical time |
|---|---|
| Wake word detection | < 50ms after utterance ends |
| Audio recording | User-controlled (ends 1.5s after last word) |
| faster-whisper `small.en` transcription | 200–400ms |
| Ollama `qwen2.5:3b` (short response, no tools) | 500–900ms |
| Ollama `qwen2.5:3b` (tool call + second pass) | 1.2–2.0s |
| CRM API round-trip | 80–150ms |
| Web Speech API first word | ~50ms |
| **Total (no tools)** | **~1.0–1.5s** |
| **Total (with CRM tool)** | **~1.5–2.5s** |

On Intel Mac (CPU-only Ollama): add 4–10× to LLM times. `qwen2.5:3b` on Intel is ~3–8s. See SETUP.md for mitigation options.
