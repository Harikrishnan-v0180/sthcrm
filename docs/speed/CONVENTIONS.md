# Speed AI — Conventions

Patterns this codebase follows. Read this before touching any Speed AI file.

---

## File layout

| Path | Purpose |
|---|---|
| `speed_ai/speed_ai_server.py` | Single-file FastAPI sidecar — wake word, STT, LLM loop, CRM tools, WebSocket server |
| `speed_ai/requirements.txt` | Pinned Python dependencies |
| `speed_ai/.env.example` | All environment variable documentation + defaults |
| `speed_ai/.env` | Your local config (gitignored — never commit) |
| `speed_ai/train_wake_word.py` | One-time script to record "Hey Speed" training samples |
| `speed_ai/wake_words/` | Custom ONNX wake word models go here |
| `speed_ai/wake_words/hey_speed.onnx` | Auto-loaded by server when present |
| `src/components/speed/speed-copilot.tsx` | React component — browser-side WebSocket client + UI |

---

## Python conventions (sidecar)

### Async boundary rule

**Never call `asyncio.run()` from inside an already-running async context.** This was the critical bug in the original prototype — it crashes with `RuntimeError: This event loop is already running`.

The correct pattern for calling async code from a sync thread:

```python
# ✅ Thread → event loop (safe)
def broadcast_from_thread(payload: dict) -> None:
    asyncio.run_coroutine_threadsafe(broadcast_ws(payload), _event_loop)

# ❌ This crashes if called from a thread pool inside an async app
def bad_broadcast(payload: dict) -> None:
    asyncio.run(broadcast_ws(payload))
```

All audio callbacks run in thread pool workers (via `asyncio.to_thread`). Any code inside `_wait_for_wake_word` or `_record_until_silence` that needs to touch the event loop must use `broadcast_from_thread`, never `asyncio.run`.

### Tool functions

- Always `async def`
- Always return a JSON **string** (not a dict) — the LLM receives string content
- Always guard with `_first_jwt()` check at the top
- Always wrap the HTTP call in `try/except` and return `{"error": "..."}` on failure
- Never raise — a raised exception kills the AI loop turn

```python
# ✅ Correct pattern
async def tool_get_something() -> str:
    token = _first_jwt()
    if not token:
        return json.dumps({"error": "not authenticated"})
    try:
        data = await _crm_get("/something", token)
        return json.dumps(data)
    except Exception as e:
        return json.dumps({"error": str(e)})

# ❌ Wrong — can crash the AI loop
async def tool_get_something_bad() -> str:
    data = await _crm_get("/something", _first_jwt())  # no guard, can raise
    return str(data)  # not JSON string
```

### Logging

Use the module-level `log = logging.getLogger("speed_ai")` logger. Never `print()`.

```python
log.info("Wake word detected (confidence=%.2f)", score)   # structured, searchable
log.error("LLM error: %s", exc, exc_info=True)           # includes traceback
```

### Configuration

All tunable values come from environment variables with sane defaults. Never hardcode thresholds, URLs, model names, or port numbers in the logic.

```python
WAKE_WORD_THRESHOLD: float = float(os.getenv("WAKE_WORD_THRESHOLD", "0.5"))
```

### Shutdown

Always clean up in the `lifespan` context manager's post-yield block. The audio background task is `asyncio.CancelledError`-aware — it catches `CancelledError` and breaks cleanly. New background tasks added in future must do the same.

---

## System prompt rules

The system prompt in `SYSTEM_PROMPT` is the single most important thing for response quality. Follow these rules when editing it:

**Voice formatting is non-negotiable.** The output goes straight into `window.speechSynthesis`. Any markdown symbols (`*`, `**`, `-`, `#`) will be spoken as literal characters. The LLM must be explicitly told to never use them.

**Tool calling must be forced for data questions.** The prompt says "ALWAYS call the relevant CRM tool first. Never estimate or guess business metrics." Without this, `qwen2.5:3b` will sometimes hallucinate plausible-sounding numbers instead of calling tools.

**Brevity has to be enforced.** "Maximum two sentences" is in the prompt deliberately — without it, the LLM produces paragraphs that take 30 seconds to speak.

**Don't soften the prompt with corporate language.** "You are a helpful AI assistant" produces verbose, hedging responses. "You are trusted completely. Act with the quiet confidence of a world-class executive assistant." produces crisp, direct ones.

---

## WebSocket message format

This is the shared contract between the Python sidecar and the React component. Do not change message shapes without updating both sides.

### Python → Browser

```ts
// Sidecar status change
{ type: "status", status: "asleep" | "listening" | "thinking" | "speaking" }

// What the founder said (for display in panel)
{ type: "transcript", text: string }

// LLM response to speak and display
{
  type: "ai_response",
  text: string,
  ui_command?: {          // only present when navigate_to tool was called
    action: "navigate",
    target: string        // e.g. "/pipeline"
  }
}
```

### Browser → Python

```ts
// Auth handshake — must be sent within 10s of connect, or server closes
{ type: "auth", token: string }   // Bearer token, no "Bearer " prefix

// JWT refresh — send any time the access token is refreshed
{ type: "auth", token: string }   // same shape as initial auth
```

---

## React component conventions

The `SpeedCopilot` component follows all conventions in the main [CONVENTIONS.md](../CONVENTIONS.md), with Speed-specific additions:

### Role gate — always at the top

```tsx
const allowed = ALLOWED_ROLES.includes(
  (user?.role ?? '') as (typeof ALLOWED_ROLES)[number],
);
if (!allowed) return null;
```

Check this first. Speed must never render for non-executive roles — it has a WebSocket to a process with CRM API access.

### Web Speech API

```tsx
// Cancel in-flight speech before starting new one
window.speechSynthesis.cancel();
const utt = new SpeechSynthesisUtterance(text);
utt.onend = () => setStatus('asleep');   // status goes back to asleep after speaking
window.speechSynthesis.speak(utt);
```

Always cancel before speaking. Without this, if Speed is mid-sentence when a new response arrives, both play simultaneously.

Always set `utt.onend` to `setStatus('asleep')` — otherwise the orb stays green forever after the last response.

### WebSocket reconnect

The exponential backoff is already in place:
```
1s → 2s → 4s → 8s → 16s → 30s (capped)
```
Reset `retryDelay.current = 1_000` on successful `onopen`. Don't remove this — the sidecar may be restarted or the machine may wake from sleep.

### Status transitions

```
offline    (WS not connected)
  ↓ WS connects + auth sent
asleep     (connected, waiting for wake word)
  ↓ Python detects wake word
listening  (recording audio)
  ↓ silence detected
thinking   (transcribing + LLM processing)
  ↓ response ready
speaking   (TTS playing)
  ↓ TTS onend fires
asleep     (back to waiting)
```

---

## Adding a new status state

If you need a new status (e.g., `error`):

1. Add to `SpeedStatus` type in `speed-copilot.tsx`
2. Add entry to `STATUS_STYLE` record with ring color, dot color, pulse, and label
3. In the Python server, broadcast `{ "type": "status", "status": "error" }` where needed
4. The React component's `onmessage` handler already handles any `type: "status"` message generically

---

## Testing the sidecar without a microphone

Use the `/health` endpoint to confirm the server is running:

```bash
curl http://127.0.0.1:8000/health
# {"status":"ok","model":"qwen2.5:3b","whisper":"small.en"}
```

To test tool calls without voice, you can temporarily add a test endpoint:

```python
@app.post("/test-query")
async def test_query(body: dict):
    # Inject a fake transcript directly into the AI loop
    ...
```

Remove this before deploying.
