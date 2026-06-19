# Implementation Plan: Hey Speed — Founder Voice Intelligence System

## Goal

Evolve the existing Speed AI v3.0 from a functional-but-minimal voice widget into a flagship, JARVIS-grade founder intelligence system. The implementation builds on three existing pillars — the Python FastAPI Speed AI server (`speed_ai/speed_ai_server.py`), the Next.js frontend orb component (`src/components/speed/speed-copilot.tsx`), and the Spring Boot CRM backend — by closing the identified gaps: enlarged full-screen canvas, three new chart types (funnel, donut, line), a proactive morning brief, a first-use consent gate, and a FOUNDER-role system prompt upgrade. No new services or infrastructure are introduced; all changes are additive to the existing codebase, minimizing risk and deployment complexity.

---

## Requirements

### Frontend (`src/`)

- [ ] Add three new canvas chart components inside `speed-copilot.tsx`: `CanvasFunnelChart`, `CanvasDonutChart`, `CanvasLineChart`
- [ ] Wire new components into the canvas renderer switch: `chart_type === 'funnel'`, `'donut'`, `'line'`
- [ ] Upgrade canvas overlay from a small floating card (~320px) to a large modal (min 520px wide, auto-height, centered, backdrop blur)
- [ ] Add canvas auto-dismiss timer (15 s) reset on new command; show countdown ring on canvas edge
- [ ] Add first-use consent modal component (`SpeedConsentModal`) gated on `localStorage.getItem('speed_ai_consent_v1')`
- [ ] Add morning brief auto-trigger logic in the dashboard page (`src/app/(app)/dashboard/page.tsx`): once per calendar day, call `wsRef.current.send({ type: 'morning_brief' })` via a shared Speed context or callback ref
- [ ] Expose a `triggerMorningBrief()` function from `SpeedCopilot` via `useImperativeHandle` or a global `speedRef`
- [ ] Add `"Speed, brief me"` as a recognized text command that re-triggers the morning brief tool
- [ ] Extend `ALLOWED_ROLES` constant to include future-proof `FOUNDER` string (backwards-compatible with `SUPER_ADMIN`)
- [ ] Add `aria-label="Speed AI voice assistant"` to the orb trigger button for accessibility
- [ ] Add touch-tap-to-activate fallback for mobile (tap orb once → enters `listening` state, bypassing wake word)

### Speed AI Server (`speed_ai/`)

- [ ] Add `tool_get_morning_brief_proactive()` — calls `/dashboard/morning-brief` CRM API, returns structured text: overdue count, hot leads needing follow-up (>48 h no activity), today's visit count
- [ ] Handle new WebSocket message type `{ type: 'morning_brief' }` in the `websocket_endpoint` handler — bypasses LLM, calls the morning brief tool directly, streams TTS audio back
- [ ] Add `_chart_for_tool` mappings for three new chart types:
  - `funnel`: Extract from pipeline funnel data — each stage as a bar with percentage label
  - `donut`: Extract from source/conversion data — segments with labels and percentages
  - `line`: Extract from time-series data (weekly lead counts, booking trends)
- [ ] Add FOUNDER-mode system prompt expansion: god-mode access clause, cross-stage visibility, proactive suggestion style
- [ ] Upgrade TOOL_CANVAS dict with `chart_type` hints for all 21 existing tools that return chart-renderable data
- [ ] Add `tool_get_conversion_trend()` — calls `/reports/conversion-trend?period=weekly` — returns line chart data (7 or 30-day booking/visit/lead counts)
- [ ] Add `tool_get_source_breakdown()` — calls `/reports/source-performance` — returns donut chart data (leads by source with %)
- [ ] Add `tool_get_pipeline_funnel_with_conversion()` — enhanced version of `get_pipeline_funnel` that includes stage-to-stage conversion % — returns funnel chart data
- [ ] Ensure all new tools are audit-logged and rate-checked
- [ ] Add `type Literal['morning_brief']` to the WebSocket message union type and handle gracefully

### Backend (`backend/`)

- [ ] Add `/api/v1/dashboard/morning-brief-proactive` endpoint in `DashboardController.java` — secured to `SUPER_ADMIN` and `SALES_HEAD` roles — returns: `{ overdueCount, hotLeadsNeedingFollowUp, visitsToday }`
- [ ] Add `/api/v1/reports/conversion-trend` endpoint — query param `period` (weekly/monthly) — returns array of `{ date, leads, visits, bookings }` for line chart
- [ ] Add `/api/v1/reports/source-breakdown` endpoint — returns array of `{ source, count, percentage }` for donut chart
- [ ] Add `morning_brief_shown_at` column to `speed_ai_consent_log` table (or a new `speed_ai_session_log` table) to track daily brief state per user — prevents re-trigger on page refresh
- [ ] Ensure `SpeedAiConsentLog` entity has a `consentGivenAt` timestamp and `lastMorningBriefAt` (nullable LocalDate) field

---

## Technical Considerations

### System Architecture Overview

```mermaid
graph TB
  subgraph BROWSER["Browser (Next.js)"]
    A[SpeechRecognition API<br/>continuous mode] -->|wake word detected| B[SpeedCopilot Component]
    B -->|audio blob| WS[WebSocket Client]
    B --> CONSENT[SpeedConsentModal<br/>first-use gate]
    B --> CANVAS[CanvasOverlay<br/>full-screen modal]
    CANVAS --> FC[CanvasFunnelChart]
    CANVAS --> DC[CanvasDonutChart]
    CANVAS --> LC[CanvasLineChart]
    CANVAS --> BC[CanvasBarChart existing]
    CANVAS --> KC[CanvasKpiGrid existing]
    DASH[Dashboard Page] -->|once/day trigger| B
  end

  subgraph SPEED["Speed AI Server (FastAPI / Python)"]
    WS2[WebSocket Server<br/>/ws endpoint] -->|JWT verify| AUTH2[JWT Auth]
    AUTH2 --> ROUTER[Message Router]
    ROUTER -->|voice_command| LG[LangGraph Agent]
    ROUTER -->|morning_brief| MB[Morning Brief Handler]
    LG --> FAST[Llama 3.1-8b fast]
    LG --> SMART[Llama 3.3-70b smart]
    LG --> TOOLS[21 CRM Tools + 3 new]
    TOOLS --> CRM_HTTP[httpx CRM API calls]
    LG --> TTS[Edge TTS streamer]
    MB --> TTS
    LG --> CANVAS_MSG[Canvas message builder]
    CANVAS_MSG -->|chart_type + chart_data| WS2
    TTS -->|audio chunks| WS2
    TOOLS --> AUDIT[Audit Logger<br/>speed_ai_audit.jsonl]
    TOOLS --> RATE[Write Rate Limiter<br/>30/min]
  end

  subgraph CRM_BACKEND["CRM Backend (Spring Boot)"]
    API[REST API /api/v1] --> DS[DashboardService]
    API --> LS[LeadService]
    API --> PS[PipelineService]
    API --> RS[ReportsService NEW]
    DS --> DB[(PostgreSQL)]
    LS --> DB
    PS --> DB
    RS --> DB
  end

  WS <-->|WSS| WS2
  CRM_HTTP -->|Bearer JWT| API
```

### Technology Stack

| Layer              | Technology                                        | Rationale                                                         |
| ------------------ | ------------------------------------------------- | ----------------------------------------------------------------- |
| Frontend framework | Next.js 14 (App Router)                           | Already in use; no change                                         |
| Voice capture      | Web SpeechRecognition API                         | Already integrated; zero deps                                     |
| Charts             | Recharts                                          | Already imported in `speed-copilot.tsx` (`recharts`)              |
| Animation          | Framer Motion                                     | Already imported; orb animations                                  |
| State              | React `useState` + `useRef`                       | Sufficient for local component state; no global store needed      |
| WebSocket          | Native browser WebSocket                          | Already used; no socket.io needed                                 |
| AI server          | FastAPI + LangGraph + Groq                        | Already v3.0; additive changes only                               |
| STT                | Groq Whisper large-v3-turbo                       | Already integrated; best latency on Groq                          |
| TTS                | Edge TTS (`edge-tts`)                             | Already integrated; upgrade to ElevenLabs is a future enhancement |
| LLM fast           | `llama-3.1-8b-instant` (Groq)                     | Already in use                                                    |
| LLM smart          | `llama-3.3-70b-versatile` (Groq)                  | Already in use                                                    |
| Backend            | Spring Boot 3.x + Java 21                         | Already in use                                                    |
| DB                 | PostgreSQL (multi-tenant via TenantContextHolder) | Already in use                                                    |

### Integration Points

| Point                  | Protocol                   | Auth                                                 |
| ---------------------- | -------------------------- | ---------------------------------------------------- |
| Browser ↔ Speed AI     | WSS WebSocket (`/ws`)      | JWT Bearer sent in `{ type: 'auth', token }` message |
| Speed AI ↔ CRM Backend | HTTPS REST (`/api/v1/*`)   | JWT Bearer forwarded per request                     |
| Browser ↔ CRM Backend  | HTTPS REST via React Query | JWT Bearer in Authorization header                   |
| Speed AI → Audit Log   | File I/O                   | N/A (server-local)                                   |

---

### Database Schema Design

```mermaid
erDiagram
  speed_ai_consent_log {
    uuid id PK
    uuid user_id FK
    uuid tenant_id FK
    timestamp consent_given_at
    date last_morning_brief_at
    timestamp created_at
    timestamp updated_at
  }

  users {
    uuid id PK
    uuid tenant_id FK
    string role
    string full_name
    string email
  }

  speed_ai_consent_log }o--|| users : "user_id"
```

**Changes to existing schema:**

- `speed_ai_consent_log` already exists (entity: `SpeedAiConsentLog.java`, repo: `SpeedAiConsentLogRepository.java`)
- Add column: `last_morning_brief_at DATE NULL` — tracks when the daily morning brief was last spoken for this user, so it fires only once per calendar day
- Migration: `ALTER TABLE speed_ai_consent_log ADD COLUMN last_morning_brief_at DATE NULL;`

**New endpoint data (no new tables needed):**

- Morning brief proactive data → computed from existing `tasks`, `leads`, `site_visits` tables
- Conversion trend data → computed from existing `leads`, `site_visits`, `pipeline_stage_history` tables
- Source breakdown data → computed from existing `leads` + `sources` tables

**Indexing strategy (existing tables — no new indexes needed):**

- `leads(tenant_id, last_activity_at)` — for hot leads needing follow-up query (check if exists)
- `tasks(assigned_user_id, status, deleted_at)` — already used by `DashboardService`

---

### API Design

#### New CRM Backend Endpoints

**`GET /api/v1/dashboard/morning-brief-proactive`**

```
Authorization: Bearer <jwt>
Roles: SUPER_ADMIN, SALES_HEAD

Response 200:
{
  "overdueCount": 5,
  "hotLeadsNeedingFollowUp": 3,
  "visitsToday": 2,
  "generatedAt": "2026-06-18T09:00:00+05:30"
}
```

**`GET /api/v1/reports/conversion-trend?period=weekly`**

```
Authorization: Bearer <jwt>
Query params: period = "weekly" | "monthly"
Roles: SUPER_ADMIN, SALES_HEAD

Response 200:
{
  "period": "weekly",
  "data": [
    { "date": "2026-06-11", "leads": 12, "visits": 4, "bookings": 1 },
    { "date": "2026-06-12", "leads": 8,  "visits": 2, "bookings": 0 },
    ...
  ]
}
```

**`GET /api/v1/reports/source-breakdown`**

```
Authorization: Bearer <jwt>
Roles: SUPER_ADMIN, SALES_HEAD

Response 200:
{
  "data": [
    { "source": "Meta Ads", "count": 42, "percentage": 38.5 },
    { "source": "Walk-in",  "count": 28, "percentage": 25.7 },
    ...
  ]
}
```

**`PATCH /api/v1/users/me/morning-brief-shown`**

```
Authorization: Bearer <jwt>
Body: {} (empty)

Response 200:
{ "lastMorningBriefAt": "2026-06-18" }
```

#### Speed AI WebSocket Protocol (additions)

New inbound message type:

```json
{ "type": "morning_brief" }
```

New outbound canvas message types (existing protocol, new `chart_type` values):

```json
{
  "type": "canvas",
  "title": "Pipeline Funnel",
  "chart_type": "funnel",
  "chart_data": [
    { "name": "Prospect", "value": 120, "label": "120 leads", "percentage": 100 },
    { "name": "Contacted", "value": 80, "label": "80 leads", "percentage": 67 },
    { "name": "Site Visit", "value": 35, "label": "35 leads", "percentage": 29 },
    { "name": "Booking", "value": 8, "label": "8 leads", "percentage": 7 }
  ]
}
```

```json
{
  "type": "canvas",
  "title": "Leads by Source",
  "chart_type": "donut",
  "chart_data": [
    { "name": "Meta Ads", "value": 42, "color": "#6366f1" },
    { "name": "Walk-in", "value": 28, "color": "#22c55e" }
  ]
}
```

```json
{
  "type": "canvas",
  "title": "Weekly Lead Trend",
  "chart_type": "line",
  "chart_data": [
    { "date": "Jun 11", "leads": 12, "visits": 4, "bookings": 1 },
    { "date": "Jun 12", "leads": 8, "visits": 2, "bookings": 0 }
  ]
}
```

#### Error Handling

| Scenario            | Speed AI Response                                        | HTTP Code     |
| ------------------- | -------------------------------------------------------- | ------------- |
| JWT expired         | `{ type: 'status', status: 'offline' }`                  | WS close 4001 |
| CRM API timeout     | Spoken: "I couldn't reach the CRM right now, try again." | N/A           |
| Write rate exceeded | Spoken: "I'm moving a bit fast, give me a moment."       | N/A           |
| Unknown command     | Spoken: "I didn't get that. Could you rephrase?"         | N/A           |
| Tool call error     | Spoken: "Something went wrong on that one." + audit log  | N/A           |

---

### Frontend Architecture

#### Component Hierarchy

```
src/components/speed/
├── speed-copilot.tsx          ← main component (all-in-one, keep as-is)
│   ├── SpeedConsentModal      ← NEW: first-use consent gate (inline sub-component)
│   ├── CanvasOverlay          ← UPGRADED: larger modal, backdrop blur
│   │   ├── CanvasKpiGrid      ← existing
│   │   ├── CanvasBarChart     ← existing
│   │   ├── CanvasTeamChart    ← existing
│   │   ├── CanvasLeaderboard  ← existing
│   │   ├── CanvasDataTable    ← existing
│   │   ├── CanvasFunnelChart  ← NEW
│   │   ├── CanvasDonutChart   ← NEW
│   │   └── CanvasLineChart    ← NEW
│   └── SpeedOrb               ← existing orb + animation
```

```
src/app/(app)/dashboard/page.tsx
  └── useEffect → triggerMorningBrief()   ← NEW: once/day auto-brief
```

#### State Flow

```mermaid
stateDiagram-v2
  [*] --> ConsentCheck: component mounts
  ConsentCheck --> ShowConsentModal: no consent in localStorage
  ConsentCheck --> Asleep: consent exists
  ShowConsentModal --> Asleep: user accepts
  ShowConsentModal --> Hidden: user declines (Speed hidden)
  Asleep --> Listening: wake word detected OR touch tap
  Listening --> Asleep: 6s silence timeout
  Listening --> Thinking: voice command sent via WS
  Thinking --> Speaking: LLM response + TTS audio chunks received
  Thinking --> CanvasVisible: canvas message received (concurrent)
  Speaking --> Asleep: audio_end message received
  CanvasVisible --> Asleep: 15s auto-dismiss OR new command
  Asleep --> MorningBriefAuto: dashboard load + not shown today
  MorningBriefAuto --> Speaking: morning brief audio streams
```

#### Key TypeScript Additions

```typescript
// New chart_type union (extend existing CanvasPayload)
type CanvasChartType =
  | 'bars'
  | 'kpi'
  | 'team'
  | 'leaderboard'
  | 'list'
  | 'funnel'
  | 'donut'
  | 'line';

// Funnel data item
interface ChartFunnelItem {
  name: string;
  value: number;
  label: string;
  percentage: number;
  color?: string;
}

// Donut data item (same shape as recharts PieChart)
interface ChartDonutItem {
  name: string;
  value: number;
  color: string;
}

// Line data item
interface ChartLineItem {
  date: string;
  leads?: number;
  visits?: number;
  bookings?: number;
}

// New WS message type
interface MorningBriefMessage {
  type: 'morning_brief';
}
```

#### Recharts Components to Use

| Canvas Type | Recharts Component                     | Notes                                                            |
| ----------- | -------------------------------------- | ---------------------------------------------------------------- |
| `funnel`    | `BarChart` + custom label renderer     | Draw as horizontal bars with decreasing width — simulates funnel |
| `donut`     | `PieChart` + `Pie` with `innerRadius`  | `innerRadius={50}` creates donut hole                            |
| `line`      | `LineChart` + `Line` (multiple series) | Leads (purple), visits (blue), bookings (green)                  |

All three use `ResponsiveContainer` (already imported) and share the existing dark theme (bg `#0f172a`, text white).

---

### Implementation Order (Phases)

#### Phase 1 — Backend New Endpoints (Day 1–2)

1. Add `last_morning_brief_at` column migration to `speed_ai_consent_log`
2. Add `GET /dashboard/morning-brief-proactive` in `DashboardController` + `DashboardService`
3. Add `GET /reports/conversion-trend` in new `ReportsController` (or extend existing)
4. Add `GET /reports/source-breakdown` in `ReportsController`
5. Add `PATCH /users/me/morning-brief-shown` in `UserController`
6. Unit test each new service method

#### Phase 2 — Speed AI Server Updates (Day 2–3)

1. Add `tool_get_morning_brief_proactive` function
2. Add `tool_get_conversion_trend` function
3. Add `tool_get_source_breakdown` function
4. Add `tool_get_pipeline_funnel_with_conversion` (enhanced existing)
5. Handle `{ type: 'morning_brief' }` WebSocket message type
6. Add `_chart_for_tool` mappings for new chart types
7. Update `TOOL_CANVAS` dict with new `chart_type` hints
8. Update SYSTEM_PROMPT with FOUNDER-mode clause

#### Phase 3 — Frontend Canvas Upgrade (Day 3–4)

1. Add `CanvasFunnelChart`, `CanvasDonutChart`, `CanvasLineChart` components
2. Wire into canvas renderer switch
3. Upgrade canvas overlay to large modal (520px min-width, centered, backdrop blur)
4. Add 15-second auto-dismiss countdown ring
5. Extend `CanvasPayload` TypeScript type with new chart types

#### Phase 4 — Consent Modal + Morning Brief (Day 4–5)

1. Build `SpeedConsentModal` component with privacy disclosure text
2. Gate Speed initialization on consent (localStorage key `speed_ai_consent_v1`)
3. Add `useImperativeHandle` ref or callback prop to expose `triggerMorningBrief` from `SpeedCopilot`
4. Add morning brief auto-trigger `useEffect` in `dashboard/page.tsx` (fires once/day, checks `last_morning_brief_at` from user session or `localStorage`)
5. Mark brief as shown via `PATCH /users/me/morning-brief-shown` after TTS completes

#### Phase 5 — QA & Polish (Day 5)

1. Test all 3 new chart types with real CRM data
2. Test wake word with `hey speed`, `okay speed`, `ok speed`, `hi speed`
3. Test morning brief auto-trigger (once per day, not on refresh)
4. Test consent modal flow (first time, declined, accepted)
5. Test canvas auto-dismiss (15s timer, new command resets)
6. Test on mobile (touch-tap fallback)
7. Test role gate — SALES_EXECUTIVE cannot see Speed orb
8. Run Lighthouse accessibility check on canvas overlay

---

### Security & Performance

#### Authentication

- JWT verification happens at WebSocket connection AND on every incoming message in `speed_ai_server.py`
- No CRM API calls are made without a valid JWT in `_ctx_jwt`
- CORS on Speed AI server locked to `ALLOWED_ORIGIN` env var

#### Data Validation

- All tool inputs are validated before calling CRM API (`lead_id` format checks, `stage` enum validation)
- Morning brief endpoint is role-gated server-side — frontend role check is defence-in-depth only

#### Performance

- Edge TTS audio is streamed in 15KB chunks — first audio chunk reaches browser in ~800ms
- New endpoints (`morning-brief-proactive`, `conversion-trend`, `source-breakdown`) should respond in < 200ms — use DB-level aggregation queries, not application-level loops
- Canvas chart data is computed server-side in `_chart_for_tool`; frontend only renders
- `CanvasFunnelChart` and `CanvasDonutChart` use `ResponsiveContainer(height=200)` to keep the canvas compact
- Canvas auto-dismiss at 15s prevents memory leaks from long-lived AnimatePresence instances

#### Privacy

- Microphone is only active when browser tab is focused (SpeechRecognition API behavior)
- Consent modal explicitly states: "Speed listens only when this tab is active and after you say a wake word"
- No voice audio is stored server-side — Whisper transcription is ephemeral in-memory

#### Caching

- Morning brief result can be cached in-memory on the Speed AI server per `user_id` for 5 minutes (avoids re-fetching CRM on rapid reconnects)
- `conversion-trend` and `source-breakdown` can use Spring Cache with 2-minute TTL

---

## File Change Summary

| File                                             | Change Type   | Description                                                                                  |
| ------------------------------------------------ | ------------- | -------------------------------------------------------------------------------------------- |
| `src/components/speed/speed-copilot.tsx`         | Modify        | Add 3 chart components, enlarge canvas, consent modal, morning brief trigger, touch fallback |
| `src/app/(app)/dashboard/page.tsx`               | Modify        | Add morning brief auto-trigger useEffect                                                     |
| `speed_ai/speed_ai_server.py`                    | Modify        | Add 3 new tools, morning_brief WS handler, new chart mappings, updated system prompt         |
| `backend/.../DashboardController.java`           | Modify        | Add `/morning-brief-proactive` endpoint                                                      |
| `backend/.../DashboardService.java`              | Modify        | Add `morningBriefProactive()` method                                                         |
| `backend/.../UserController.java`                | Modify        | Add `PATCH /me/morning-brief-shown`                                                          |
| `backend/.../UserService.java`                   | Modify        | Add `updateLastMorningBrief()` method                                                        |
| `backend/.../SpeedAiConsentLog.java`             | Modify        | Add `lastMorningBriefAt` field                                                               |
| `backend/.../ReportsController.java`             | Create/Modify | Add conversion-trend and source-breakdown endpoints                                          |
| `backend/src/main/resources/db/migration/V*.sql` | Create        | Add `last_morning_brief_at` column migration                                                 |
