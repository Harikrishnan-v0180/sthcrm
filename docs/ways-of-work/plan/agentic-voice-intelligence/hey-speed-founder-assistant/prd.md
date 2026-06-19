# PRD: Hey Speed — Founder Voice Intelligence System

## 1. Feature Name

**Hey Speed** — Autonomous Agentic Voice Assistant for Real Estate Founders

---

## 2. Epic

**Epic:** Agentic Voice Intelligence — Making STH CRM the world's first voice-native, autonomous real estate CRM for founders.

**Parent Context:**

- Current Speed AI: `speed_ai/speed_ai_server.py` (v3.0 — FastAPI, LangGraph, Groq/Whisper, Edge TTS, WebSocket)
- Current Frontend: `src/components/speed/speed-copilot.tsx` (orb UI, wake word detection, canvas overlay)
- Backend CRM: Spring Boot at `backend/src/main/java/in/thebotcompany/sthcrm/`

---

## 3. Goal

### Problem

Real estate founders run multi-crore businesses but are constantly pulled into operational details — checking how many leads are in the pipeline, which executive is underperforming, how many site visits happened today. Every minute they spend opening dashboards, running reports, or asking their team for updates is a minute away from deals, strategy, and growth. The CRM is a tool they're told to use; it should be a tool that _serves_ them.

### Solution

Upgrade the existing Speed AI from a reactive voice widget into a **always-on, proactive, Siri-grade voice intelligence system** exclusive to the Founder role. The founder can say **"Hey Speed"** from anywhere in the CRM — it wakes up, understands natural language, takes actions across the CRM autonomously, speaks back in a natural human voice, and renders rich visual canvases (charts, tables, funnels, heatmaps, leaderboards) on a full-screen overlay — all hands-free, just like Iron Man's JARVIS.

### Impact

- **USP differentiation**: No other real estate CRM in India has a voice-native founder intelligence layer.
- **Time saved**: Founders recover 30–45 min/day otherwise spent pulling reports and chasing updates.
- **Decision velocity**: Real-time voice answers remove the lag between question and insight.
- **Demo wow factor**: "Hey Speed, how many hot leads do we have?" in a sales demo closes enterprise deals.

---

## 4. User Personas

### Primary: The Founder / Super Admin

- Role mapped to `SUPER_ADMIN` in the system.
- Runs 1–5 real estate projects simultaneously; manages 10–50 person sales teams.
- Always in meetings, site visits, or on calls — cannot afford to type or click.
- Asks high-level questions: revenue pipeline, team performance, conversion rates, hot leads.
- Wants to take quick actions: reassign a lead, create a task, mark a visit — all by voice.
- Is not technical; expects zero learning curve. Must feel like Siri or JARVIS, not a chatbot.

### Secondary: Sales Head (SALES_HEAD)

- Manages multiple team leads and their executives.
- Uses Speed for team performance queries, overdue task alerts, and pipeline health checks.

---

## 5. User Stories

### Wake & Listen

- As a founder, I want to say **"Hey Speed"** or **"Okay Speed"** and have the assistant wake up immediately, so I never need to touch the screen.
- As a founder, I want Speed to go back to sleep automatically after responding, so it doesn't drain battery or listen permanently.
- As a founder, I want a clear visual cue (animated orb) showing Speed's state — sleeping, listening, thinking, speaking — so I always know what it's doing.

### Data Queries (Read)

- As a founder, I want to ask _"How many leads are in the pipeline today?"_ and hear an answer with a visual funnel on screen, so I get both voice and visual confirmation.
- As a founder, I want to ask _"Who are my top 3 performers this month?"_ and see a leaderboard canvas, so I can recognize and motivate my team.
- As a founder, I want to ask _"What's my conversion rate from visit to booking this quarter?"_ and get a trend chart with a spoken summary.
- As a founder, I want to ask _"Show me all hot leads that haven't been followed up in 3 days"_ and see a list on canvas with each lead's name, stage, and executive.
- As a founder, I want to ask _"What happened in the war room today?"_ and get a spoken summary of KPIs with the war room visual.

### Actions (Write)

- As a founder, I want to say _"Assign Rajesh's hot leads to Priya"_ and have Speed do it, so I don't need to open the leads screen.
- As a founder, I want to say _"Create a follow-up task for the Sharma family lead, due tomorrow"_ and have Speed create it, so leads never fall through the cracks.
- As a founder, I want to say _"Move the Kumar lead to site visit stage"_ and have Speed move it with a confirmation canvas, so pipeline stays updated hands-free.
- As a founder, I want to say _"Add a note to the Mehta lead: very interested in 3BHK, price sensitive"_ and have it saved, so context is preserved.

### Proactive Intelligence

- As a founder, when I open the CRM, I want Speed to proactively say _"Good morning, you have 3 overdue tasks and 2 hot leads with no follow-up in 48 hours"_ so I start every day informed.
- As a founder, I want Speed to alert me when a key metric crosses a threshold (e.g., conversion rate drops below 20%), even if I didn't ask.

### Canvas & Visuals

- As a founder, I want answers to be shown as large, clear visual canvases (charts, tables, funnels) that I can glance at from across a room, so information is instantly digestible.
- As a founder, I want the canvas to auto-dismiss after I've seen it and Speed has spoken, so it doesn't clutter the screen.
- As a founder, I want to say _"Download the leads report"_ and have Speed trigger the CSV download with a spoken confirmation.

### Navigation

- As a founder, I want to say _"Take me to the pipeline"_ and have Speed navigate the app, so I don't hunt for menu items.
- As a founder, I want to say _"Open Priya's performance"_ and have Speed navigate to the right screen.

---

## 6. Requirements

### Functional Requirements

#### Wake Word & Always-On Listening

- [ ] The system MUST detect wake phrases: `"hey speed"`, `"okay speed"`, `"ok speed"`, `"hi speed"` — all case-insensitive.
- [ ] Wake word detection MUST work continuously while the CRM tab is active (browser SpeechRecognition API with continuous mode).
- [ ] After wake word is detected, Speed enters `listening` state and records the voice command.
- [ ] Speed MUST auto-return to `asleep` state after: (a) the user's command is processed and response delivered, or (b) 6 seconds of silence in `listening` state.
- [ ] A visual consent modal MUST be shown to the founder on first use, disclosing always-on microphone access, before any listening starts. Consent is stored in `SpeedAiConsentLog`.

#### Speech-to-Text (STT)

- [ ] The existing Groq Whisper (`whisper-large-v3-turbo`) integration in `speed_ai_server.py` MUST handle all voice commands sent from the browser.
- [ ] STT MUST support both English and Hindi (Indian accent-optimized).
- [ ] STT latency MUST be < 1.5 seconds for a 5-second audio clip.

#### LLM / Agent Brain

- [ ] Use dual-model routing: `llama-3.1-8b-instant` (fast, for simple queries) and `llama-3.3-70b-versatile` (smart, for complex multi-step tasks).
- [ ] The LangGraph agent in `speed_ai_server.py` MUST select and call the correct CRM tool(s) from the 21 available tools.
- [ ] The agent MUST support multi-tool chaining (e.g., search lead → then create task on that lead).
- [ ] All tool calls that write data MUST be rate-limited (30 writes/user/minute) and audit-logged to `speed_ai_audit.jsonl`.
- [ ] The system MUST expose a FOUNDER-role system prompt with full god-mode access to all CRM data (no tenant scoping restrictions for SUPER_ADMIN).

#### Text-to-Speech (TTS)

- [ ] Speed MUST respond with natural-sounding voice using Edge TTS (`edge_tts`, already integrated).
- [ ] Audio MUST stream in chunks so the first words play within 800ms of LLM response start.
- [ ] Speed's voice MUST be `en-IN` accent, warm and professional (not robotic).
- [ ] Speed MUST strip markdown from LLM output before TTS so responses sound natural.
- [ ] TTS MUST be limited to 2 spoken sentences max per response (concise answers).

#### Canvas (Visual Display)

- [ ] The canvas overlay in `speed-copilot.tsx` MUST support 5 chart types already built: `bars`, `kpi`, `team`, `leaderboard`, `list`.
- [ ] ADD 3 new canvas types:
  - `funnel`: Visualizes pipeline stage conversion (leads at each stage as a funnel).
  - `donut`: Visualizes lead source distribution or conversion breakdown.
  - `line`: Visualizes time-series trends (weekly/monthly lead counts, calls, bookings).
- [ ] The canvas overlay MUST enlarge to a significantly larger size (min 480px wide, or full-screen modal option) for better readability.
- [ ] Canvas MUST auto-dismiss after 15 seconds or when a new command begins.
- [ ] Canvas title, subtitle, chart, and CTA link MUST all be driven by the server-side `TOOL_CANVAS` mapping.

#### Proactive Morning Brief

- [ ] On first dashboard page load each day, Speed MUST automatically speak a 2-sentence morning brief covering: overdue tasks count, hot leads needing follow-up, and today's scheduled visits.
- [ ] This MUST be triggered only once per day per session, not on every page load.
- [ ] Founder can say _"Speed, brief me"_ at any time to re-trigger the morning brief.

#### Role & Access Control

- [ ] Speed AI MUST be accessible ONLY to `SUPER_ADMIN` and `SALES_HEAD` roles.
- [ ] The frontend gate in `speed-copilot.tsx` (`ALLOWED_ROLES`) MUST enforce this — the Speed orb/button is invisible to lower roles.
- [ ] JWT from the CRM is passed via WebSocket auth message (`{ type: 'auth', token }`) and validated server-side.

#### Navigation

- [ ] Speed MUST navigate the Next.js app using `useRouter().push()` when a canvas `href` is provided.
- [ ] Navigation MUST work for all existing CRM routes: `/dashboard`, `/pipeline`, `/leads`, `/tasks`, `/visits`, `/leaderboard`, `/war-room`, `/reports`.

### Non-Functional Requirements

- **Latency**: End-to-end latency from wake word → first spoken word MUST be < 3 seconds for simple queries.
- **Reliability**: Speed AI server MUST reconnect WebSocket automatically if connection drops (existing `ws.onclose` retry logic).
- **Security**: JWT MUST be verified server-side on every WebSocket message. Never expose raw CRM data in canvas payloads without auth check.
- **Privacy**: Microphone is ONLY active when the CRM tab is focused. Consent modal is shown before first activation.
- **Accessibility**: Speed orb button MUST have `aria-label` for screen reader support.
- **Browser Support**: Chrome (primary), Edge, Safari (partial — no continuous SpeechRecognition).
- **Mobile**: Touch-to-activate fallback for mobile browsers where continuous SpeechRecognition is unavailable.

---

## 7. Acceptance Criteria

### AC-1: Wake Word Activation

- **Given** the founder is on any CRM page with the tab focused
- **When** they say "Hey Speed" or "Okay Speed"
- **Then** the orb animates from `asleep` → `listening` within 500ms, and the microphone begins recording.

### AC-2: Voice Command Processing

- **Given** Speed is in `listening` state
- **When** the founder says "How many leads are in the pipeline?"
- **Then** Speed: (a) transcribes via Whisper, (b) calls `get_pipeline_funnel` tool, (c) renders a funnel/bars canvas, (d) speaks a 2-sentence summary, all within 3 seconds of command end.

### AC-3: Write Action with Confirmation

- **Given** the founder says "Assign the Kumar lead to Priya"
- **When** Speed processes the command
- **Then** Speed: (a) searches for Kumar lead, (b) finds Priya's user ID, (c) calls `assign_lead` tool, (d) shows a confirmation canvas, (e) says "Done, I've assigned the Kumar lead to Priya."

### AC-4: Canvas Visual Renders Correctly

- **Given** a tool returns chart data
- **When** the server sends a `canvas` WebSocket message
- **Then** the canvas overlay appears above the orb with the correct chart type, title, and data within 200ms.

### AC-5: Auto-Sleep

- **Given** Speed is in `listening` state
- **When** no voice input is detected for 6 seconds
- **Then** Speed auto-returns to `asleep` state and the orb stops animating.

### AC-6: Role Gate

- **Given** a user with role `SALES_EXECUTIVE` is logged in
- **When** they view any CRM page
- **Then** the Speed orb/button is NOT rendered anywhere on the page.

### AC-7: Morning Brief

- **Given** it is the founder's first dashboard visit of the day
- **When** the page loads
- **Then** Speed automatically speaks: _"Good morning [Name]. You have [X] overdue tasks and [Y] hot leads needing follow-up. You have [Z] site visits scheduled today."_

### AC-8: Rate Limit

- **Given** the founder sends more than 30 write commands in 60 seconds
- **When** the 31st write is attempted
- **Then** Speed responds: _"I'm moving a bit too fast. Give me a moment before we make more changes."_

### AC-9: STT Accuracy

- **Given** the founder speaks in clear English or Hindi
- **When** the audio is transcribed
- **Then** at least 90% of commands are transcribed correctly in a quiet office environment.

### AC-10: New Canvas Types

- **Given** a tool returns funnel/donut/line data
- **When** the server sends `chart_type: 'funnel'` / `'donut'` / `'line'`
- **Then** the correct chart component renders in the canvas with proper labels and colors.

---

## 8. Out of Scope

The following are explicitly **not** part of this feature and must not be built:

- **Native app / mobile wake word**: True always-on background wake word (like iPhone Siri) requires a native iOS/Android app with Porcupine or CoreML. This feature is web-only.
- **Custom voice cloning / branded voice**: ElevenLabs or custom TTS voice for "Speed's voice" is a future upgrade. Edge TTS is sufficient for v1.
- **Multi-language full support**: Hindi STT is included, but full UI localization in Hindi/regional languages is out of scope.
- **Telephony integration in voice commands**: Speed cannot make/receive phone calls or control the dialpad.
- **WhatsApp / Email sending via voice**: Speed can read communication history but cannot compose/send messages.
- **Cross-tenant analytics**: Speed operates within the founder's own tenant. Multi-org aggregation is out of scope.
- **Offline / PWA mode**: Speed requires an active internet connection. Offline fallback is out of scope.
- **JARVIS hardware integration**: Smart speakers, TV displays, or physical hardware activations are out of scope.
- **Other roles getting Speed access**: Only SUPER_ADMIN and SALES_HEAD. Team leads and executives do not get Speed.
- **AI-generated PRD / document creation**: Speed can answer data questions but cannot generate Word/PDF documents.

---

## 9. Current System Inventory (What Exists)

| Layer                                      | File                                     | Status                                           |
| ------------------------------------------ | ---------------------------------------- | ------------------------------------------------ |
| Speed AI server                            | `speed_ai/speed_ai_server.py`            | ✅ v3.0 — 21 tools, LangGraph, Whisper, Edge TTS |
| Frontend orb + wake word                   | `src/components/speed/speed-copilot.tsx` | ✅ Exists — wake words, orb, canvas overlay      |
| Canvas: bars, kpi, team, leaderboard, list | `speed-copilot.tsx`                      | ✅ Built                                         |
| Canvas: funnel, donut, line                | —                                        | ❌ Missing                                       |
| Full-screen canvas mode                    | —                                        | ❌ Missing (currently small floating card)       |
| FOUNDER role                               | `UserRole.java`                          | ❌ Missing (SUPER_ADMIN is closest)              |
| Proactive morning brief auto-trigger       | —                                        | ❌ Missing                                       |
| Consent modal (first-use)                  | —                                        | ❌ Missing                                       |
| Tool: cross-tenant insights                | —                                        | ❌ Out of scope                                  |
| Premium TTS (ElevenLabs)                   | —                                        | ❌ Out of scope (future)                         |

---

## 10. Context Template

- **Epic:** Agentic Voice Intelligence — `speed_ai/speed_ai_server.py`, `src/components/speed/speed-copilot.tsx`
- **Feature Idea:** Upgrade Speed AI from a reactive voice widget to a proactive, Siri-grade, always-on voice intelligence system for the founder — with full-screen visual canvases, new chart types (funnel, donut, line), proactive morning briefs, and a FOUNDER role gate.
- **Target Users:** SUPER_ADMIN (Founder), SALES_HEAD
