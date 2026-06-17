# About STH-CRM

## What it is

STH-CRM is an **AI-powered sales CRM** built for **Sri Tirumala Housing**, a real-estate developer in Hyderabad/Telangana. It replaces the spreadsheet + WhatsApp-group workflow that most Indian real-estate sales teams run on today.

Built by **The Bot Company** (Chennai). Single-tenant for now (just STH), architected for multi-tenant from day one.

## What problem it solves

A typical Indian real-estate sales team has:

- **Leads pouring in** from 99acres, MagicBricks, Meta lead ads, Google ads, walk-ins, and channel partners — usually landing in 5+ disconnected places
- **Sales executives** who lose track of follow-ups; the lead they were supposed to call yesterday gets forgotten because there's no system reminder
- **Site visits** that don't get logged, so the next manager touchpoint is a guess
- **Channel partners** who claim attribution on the same lead from two different sources and nobody can adjudicate
- **Phone calls** that produce no audit trail — was the price quoted ₹65L or ₹68L? Nobody knows
- **WhatsApp conversations** scattered across each sales rep's personal phone
- **Reporting** that means the sales head exporting CSVs from 4 systems on a Friday afternoon

STH-CRM unifies all of this. Every lead has one source of truth. Every call, WhatsApp, email is attached to the lead's timeline. Every follow-up has a forced next action so nothing falls through. The AI layer (call analysis, lead scoring, mentor chat) augments the working core; it doesn't try to replace human judgement.

## Who uses it

| Role | Primary surface | What they do |
|---|---|---|
| **Sales Executive** | Mobile app (Flutter) | Field work — site visits, calls from native dialer, WhatsApp replies, follow-up tasks |
| **Tele-caller** | Web | Inbound + outbound calling, lead qualification, no site visits |
| **Team Lead** | Web + occasional mobile | Manages a team of 4-6 executives, lead assignment, daily standup |
| **Sales Manager** | Web | Owns 2-3 projects, full pipeline visibility, channel partner relationships |
| **Sales Head** | Web | Tenant-wide, all reports, all leads, can override anything |
| **CP Manager** | Web | Onboards + manages channel partners, sets commission structures, pays out |
| **Super Admin** (BOT staff) | Web | Configuration, user management, audit, migrations |

The web app is the primary surface for everyone except field-running sales executives.

## Modules (28 total, organized in 5 phases)

| Phase | Modules | Scope |
|---|---|---|
| **Phase 1 — Core CRM** | M1-M10 | Auth, projects + inventory, leads, sources, pipeline (Kanban), site visits, follow-up tasks, channel partners, dashboard, notifications |
| **Phase 2 — Communications** | M11-M14 | Telephony (Exotel), WhatsApp (AiSensy), email (SES), unified timeline per lead |
| **Phase 3 — AI augmentation** | M15-M18 | Call transcription (Whisper/Deepgram), call analysis (Claude), lead scoring, knowledge base + RAG, morning brief |
| **Phase 4 — Field + gamification** | M19-M21 | Mobile app, leaderboards, war room |
| **Phase 5 — Advanced** | M22-M28 | AI mentor (live tool-use loop), AI roleplay (text), booking workflow, admin polish |

Phases 1-4 are largely shipped. Phase 5 is in flight — booking workflow is the next major surface.

The complete PRD (~50 pages, the binding scope contract) lives in the main GitHub repo as `STH_CRM_PRD_v1.md`.

## Current production state (as of 2026-06-17)

| | |
|---|---|
| Live URL | https://app.sritirumalahousing.co.in |
| Backend | Spring Boot 3.4.13 on AWS EC2 (t4g.large, Mumbai region) |
| Frontend | Next.js 16 standalone build, served via nginx |
| Database | Supabase Postgres (managed, Free tier — 23 MB / 500 MB) |
| Cache | Redis (Docker on same EC2) |
| Queue | RabbitMQ (same) |
| Object storage | AWS S3 (Mumbai) — KB documents, call recordings, email assets |
| TLS | Let's Encrypt cert, auto-renewed via certbot cron |
| Telephony | Exotel — currently on mock, awaiting DLT (TRAI) registration |
| WhatsApp | AiSensy (Meta WABA) — wired but pending verification |
| Email | AWS SES — live |
| AI: LLM | Anthropic Claude (claude-sonnet-4) — live for call analysis + mentor |
| AI: STT | OpenAI Whisper (batch) + Deepgram (streaming) — live |
| AI: Embeddings | OpenAI text-embedding-3-small — live (powers KB + RAG) |
| Mobile | Flutter 3.44, Android first. APK sideloaded (no Play Store yet). iOS scaffold present, never built. |
| Push notifications | Backend FCM dispatcher live; client side needs Firebase config drop-in |

## Compliance + data residency

- **DPDP Act (India)**: PII at rest in India only. Everything in `ap-south-1` (AWS Mumbai). Supabase has Mumbai infra. Anthropic + OpenAI calls leave India but only carry call transcripts (no PII required — call IDs anonymize).
- **RERA**: every state change (lead stage, unit booking, user deactivation) writes to `audit_log` for the mandatory 5-year retention.

## What it deliberately does NOT do (v1 anti-scope)

The PRD's "What NOT to Build" section, kept here as guard rails:

- Instagram/Reels-style social feed (killed)
- Real-time voice AI during live calls
- Voice-based AI roleplay (Phase 5 is text-only)
- Generic CRM features outside real-estate workflows
- Built-in payment gateway / accounting
- Legal/agreement document management
- Marketing automation beyond WhatsApp campaigns
- Customer-facing portal (deferred to Phase 5)

If a feature drifts toward these, it stops and goes to BOT for confirmation.

## Where to go next

- **[API.md](./API.md)** — backend API surface, auth flow, common patterns
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — system architecture, data flow, integration points
- **[DATA_MODEL.md](./DATA_MODEL.md)** — entities, relationships, RBAC roles
- **[CONVENTIONS.md](./CONVENTIONS.md)** — frontend conventions + how to navigate the codebase
- Full GitHub repo (backend, mobile, infra, full PRD): https://github.com/sritharun242004/real-estate-GPT
