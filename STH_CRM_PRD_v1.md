# STH-CRM Product Requirements Document v1

**Product:** Sri Tirumala Housing CRM (STH-CRM)
**Built by:** The Bot Company
**Owner:** Tharun (Sri Tirumala Housing)
**Version:** 1.0
**Status:** In Development

---

## 1. Overview

STH-CRM is an AI-powered sales CRM purpose-built for Indian real estate. It replaces spreadsheet-based lead tracking and manual follow-ups with an intelligent system that guides sales executives through every stage of the buyer journey — from inbound lead capture to booking.

The system spans a web frontend (Next.js), mobile app (Flutter), and Spring Boot backend with Postgres, Redis, and RabbitMQ. AI capabilities are powered by Anthropic Claude (LLM), Deepgram/Whisper (STT), and pgvector (RAG knowledge base).

---

## 2. Target Users

| Role | Responsibilities |
|---|---|
| Super Admin | Full system access, tenant configuration |
| Sales Head | Strategy, team performance, war room view |
| Sales Manager | Team oversight, lead assignment, pipeline review |
| Team Lead | Day-to-day team coordination |
| Sales Executive | Lead management, site visits, bookings |
| Tele Caller | Inbound/outbound call handling |
| CP Manager | Channel partner onboarding and commissions |
| Auditor | Read-only audit log access |

---

## 3. Lead Lifecycle

```
fresh → contacted → qualified → site_visit_scheduled → site_visited → negotiation → booking → booked
                                                                     ↘ lost (requires reason)
                                                                     ↘ junk (requires reason)
```

Stage transitions are validated server-side in `PipelineService.moveStage()` and are not arbitrary.

---

## 4. Core Modules

### 4.1 Lead Management
- Inbound lead capture via webhooks (99acres, MagicBricks, Meta, manual entry)
- Duplicate detection by phone (E.164 normalisation)
- Lead scoring (AI-assisted)
- Bulk CSV import
- Full timeline / audit log per lead

### 4.2 Pipeline & Kanban
- Drag-and-drop Kanban board
- Stage history with timestamps
- Loss reason tracking
- Pipeline velocity metrics

### 4.3 Site Visits
- Scheduling with conflict detection
- Visit notes and outcome tracking

### 4.4 Tasks & My Day
- Follow-up task creation from any lead
- "My Day" view — today's tasks + overdue items
- Manager task assignment

### 4.5 Communications
- **Call logs** — click-to-call via Exotel (mock in dev), recording upload
- **WhatsApp** — message threads, templates, campaigns, broadcasts via AiSensy
- **Email** — sends, templates, open/click/bounce webhook tracking

### 4.6 AI Features

#### AI Sales Mentor (text)
- SSE-streaming conversational mentor
- Tool-use loop (can look up leads, tasks, project details)
- Backed by RAG knowledge base (pgvector + OpenAI embeddings)

#### Voice Transcription & Analysis
- Post-call: audio upload → Deepgram/Whisper STT → Claude analysis
- Async pipeline via RabbitMQ (`transcription.event` → `analysis.event`)
- Extracts: sentiment, objections, next actions, coaching points

#### Knowledge Base (RAG)
- Sales material (brochures, price lists, FAQs) indexed as vector embeddings
- Mentor and call analysis query it at runtime

### 4.7 Channel Partners
- CP onboarding workflow
- Commission structures and payout tracking

### 4.8 Dashboards
- Executive summary (revenue, conversion rates, top performers)
- Manager view (team pipeline, follow-up health)
- Morning brief (AI-generated daily summary)
- War room (live activity feed)

### 4.9 Gamification
- Leaderboard (weekly/monthly)
- Achievements and badges
- Streaks and recognition feed

### 4.10 Workflows (No-code Automation)
- Rule-based triggers (e.g., "if lead idle > 3 days → create follow-up task")
- Actions: assign lead, send WhatsApp, create task, move stage

---

## 5. Technical Constraints

- **Multi-tenancy:** Every entity carries `tenant_id`; Postgres RLS enforces isolation at DB level
- **Money:** Stored as `Long` (integer rupees); displayed as ₹X.X L / ₹X.XX Cr
- **Phones:** Stored E.164; `LeadService.normalizePhone()` normalises all inputs
- **Timestamps:** Stored UTC, displayed IST (Asia/Kolkata)
- **Soft delete:** `deleted_at` (DPDP erasure) and `archived_at` (reversible archiving)
- **Audit:** Every state change written to `audit_log` for RERA 5-year retention
- **IDs:** UUID v4 internally; display IDs are `LEAD-2026-00001` style

---

## 6. Provider Abstraction

All outbound integrations are behind `*_PROVIDER` env vars with mock implementations:

| Variable | Values |
|---|---|
| `TELEPHONY_PROVIDER` | `mock` / `exotel` |
| `WHATSAPP_PROVIDER` | `mock` / `aisensy` |
| `EMAIL_PROVIDER` | `mock` / `ses` / `sendgrid` |
| `AI_LLM_PROVIDER` | `mock` / `anthropic` |
| `AI_STT_PROVIDER` | `mock` / `deepgram` / `whisper` |
| `AI_EMBEDDING_PROVIDER` | `mock` / `openai` |

---

## 7. Out of Scope (Phase 1)

The following are explicitly deferred and must not be built without Tharun's sign-off:

- Instagram-style social feed
- Real-time voice AI during live calls
- Voice-based AI roleplay (text-only mentor only in Phase 1)
- Generic CRM features outside real-estate vertical
- Built-in payments / accounting
- Legal document management
- Customer-facing portal (Phase 5)

---

## 8. Environments

| Environment | Frontend | Backend |
|---|---|---|
| Local (Docker) | http://localhost:3000 | http://localhost:8080 |
| Production | https://app.sritirumalahousing.co.in | Same host, `/api/v1` |

---

## 9. Key Integrations

| Integration | Purpose | Provider |
|---|---|---|
| Supabase Postgres | Primary DB + pgvector | Managed |
| Redis | Cache, idempotency keys, refresh tokens | Self-hosted |
| RabbitMQ | Async job queue | Self-hosted |
| AWS S3 | File/recording storage | AWS |
| Anthropic Claude | LLM for mentor + call analysis | Anthropic |
| Deepgram / Whisper | Speech-to-text | Deepgram / OpenAI |
| OpenAI | Vector embeddings for RAG | OpenAI |
| Exotel | Telephony / click-to-call | Exotel |
| AiSensy | WhatsApp messaging | AiSensy |
| FCM | Push notifications | Google |

---

## 10. Success Metrics (Phase 1)

- Lead response time < 5 minutes (from capture to first contact)
- Site visit conversion rate tracked and visible in dashboard
- Zero data leakage between tenants (RLS audit passed)
- All 193 API endpoints documented and functional
- Mobile + web parity for core lead management flows
