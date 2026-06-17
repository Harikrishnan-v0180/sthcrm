# About Speed AI

## What it is

**Speed AI** is a fully local, zero-cost voice executive assistant built into STH-CRM. It gives the founder and sales head hands-free, voice-driven access to the company's live CRM data and the full intelligence of a large language model — without any audio or query data leaving the founder's machine.

Think of it as Jarvis from Iron Man, but grounded in your real pipeline numbers, your real team's activity, and your real follow-up tasks.

Built and maintained by **The Bot Company** as part of the STH-CRM platform.

---

## What problem it solves

A founder of a large real estate company has the same problem as every senior executive: information is locked inside dashboards they have to open, log into, and navigate to find. During a board call, a site visit, or a quick hallway conversation, pulling up the CRM to check pipeline numbers is friction.

Speed removes that friction:

- **In a meeting**: "Hey Speed, what's our pipeline this week?" — spoken aloud, answered in 2 seconds, no hands needed
- **Before a team standup**: "Hey Speed, how many overdue tasks does the team have?" — spoken, answered, meeting starts
- **Navigating**: "Hey Speed, open the war room" — browser navigates automatically
- **General AI**: Any question that needs reasoning, math, or knowledge — answered like a full AI assistant

---

## Who uses it

| Role | Access | Why |
|---|---|---|
| **Sales Head** | ✅ Full access | Primary persona — runs the floor, needs quick numbers while walking around |
| **Super Admin** | ✅ Full access | Operational oversight and testing |
| All other roles | ❌ Not shown | Speed is an executive tool — not for field reps or tele-callers |

Speed is intentionally restricted. It has access to the full CRM via JWT — giving it to a tele-caller would be a data over-exposure risk.

---

## How it works (one paragraph)

Speed runs as a small Python sidecar server on the founder's local machine. It continuously listens for a wake word ("Hey Speed" or "Hey Jarvis") at essentially zero CPU cost. When triggered, it records the voice command, transcribes it locally using `faster-whisper` (no audio ever sent to a cloud STT service), passes the text to a local LLM running via Ollama with the full CRM tool set, executes any necessary CRM API calls using the founder's own JWT, and sends the synthesised response back to the browser. The browser speaks the response aloud using the built-in Web Speech API. Total end-to-end latency on Apple Silicon: ~1.5 seconds.

---

## Current state (as of 2026-06-17)

| Component | Status |
|---|---|
| Wake word (`hey_jarvis`) | Live — works immediately |
| Custom `hey_speed` model | Training assets ready; requires one ~30-min recording session |
| STT (`faster-whisper small.en`) | Live — fully local |
| LLM (`qwen2.5:3b` via Ollama) | Live — fully local |
| TTS (Web Speech API) | Live — browser native, zero cost |
| CRM tools (8 tools) | Live — all call real STH-CRM backend endpoints |
| UI (floating orb in app shell) | Live — visible to SALES_HEAD + SUPER_ADMIN only |

---

## What Speed AI deliberately does NOT do

- **No cloud STT**: Audio never leaves the machine. No Whisper API, no Deepgram, no Google Speech.
- **No cloud LLM by default**: qwen2.5:3b runs fully locally. No OpenAI, no Anthropic for the voice loop.
- **No cloud TTS**: `window.speechSynthesis` is the OS/browser's built-in engine. No ElevenLabs, no Polly.
- **No write operations**: Speed can read CRM data and navigate the UI. It cannot create leads, move stages, or modify any data. Read-only access is intentional — a misheard voice command should never mutate production data.
- **No multi-user mode**: Speed is a single-founder sidecar. It uses whichever JWT was sent by the most recent browser connection. Multi-tenant or multi-user support is out of scope.
- **No mobile**: The sidecar requires a desktop microphone and a locally running Ollama instance. It is not compatible with the Flutter mobile app.

---

## Where to go next

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — system diagram, component breakdown, security model
- **[SETUP.md](./SETUP.md)** — step-by-step installation and first-run guide
- **[TOOLS.md](./TOOLS.md)** — all 8 CRM tools, what they call, how to add more
- **[CONVENTIONS.md](./CONVENTIONS.md)** — how to extend Speed AI (new tools, system prompt rules, frontend patterns)
