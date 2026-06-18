# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

STH-CRM — an AI-powered sales CRM for Sri Tirumala Housing (Indian real estate). Built by The Bot Company. The repo contains the web frontend (Next.js 16 / React 19) and Spring Boot backend. The Flutter mobile app and infra live at the main repo: https://github.com/sritharun242004/real-estate-GPT

---

## Commands

### Start everything (recommended — Docker route)

```bash
docker compose up -d
docker compose logs -f backend   # wait for "Started SthCrmApplication in N.NN seconds"

cd frontend
cp .env.example .env.local       # sets NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1
npm ci --legacy-peer-deps        # --legacy-peer-deps is required (@sentry/nextjs peer-dep issue)
npm run dev
# → http://localhost:3000
```

### Alternative — native backend (faster Java hot-reload)

```bash
docker compose up -d postgres redis rabbitmq

cd backend
cp .env.example .env
mvn spring-boot:run
# → http://localhost:8080

cd ../frontend
cp .env.example .env.local
npm ci --legacy-peer-deps
npm run dev
```

### Frontend commands (run from `frontend/`)

```bash
npm run dev          # dev server
npm run build        # production build
npm run lint         # eslint
npm test             # Vitest one-shot
npm run test:watch   # Vitest watch
npx tsc --noEmit     # type check (run before pushing)
```

### Backend commands (run from `backend/`)

```bash
mvn spring-boot:run          # run
mvn test                     # all tests (needs Docker — uses Testcontainers)
mvn test -Dtest=ClassName    # single test class
mvn spotless:apply           # format code (Google Java Format, run before committing)
mvn spotless:check           # check formatting only
```

### Test logins (seeded by migrations)

| Email | Password | Role |
|---|---|---|
| `admin@sth.in` | `admin123` | Super Admin |
| `manager@sth.in` | `manager123` | Sales Manager |
| `exec@sth.in` | `exec123` | Sales Executive |

### URLs when running

| URL | What |
|---|---|
| http://localhost:3000 | Frontend |
| http://localhost:8080/api/v1/ | Backend REST API |
| http://localhost:8080/swagger-ui/index.html | Interactive API docs (193 endpoints) |
| http://localhost:8080/actuator/health | Health check |
| http://localhost:15672 | RabbitMQ management UI (`sthcrm` / `sthcrm_dev`) |

---

## Architecture

### Request flow

Browser → nginx (TLS termination) → Next.js on port 3000 (page shell, SSR minimal) → client hydrates → TanStack Query fires API calls → nginx routes `/api/v1/*` → Spring Boot on port 8080 → Postgres (Supabase managed) / Redis / S3.

The Next.js frontend is a **static shell** — pages are server-rendered empty and hydrated client-side. Most data fetching happens in the browser via TanStack Query.

### Backend package structure

`in.thebotcompany.sthcrm.<domain>` — each domain has `controller/`, `service/`, `entity/`, `repo/`, `dto/` sub-packages:

- `auth/` — JWT auth, users, teams, OTP, password reset
- `lead/` — leads, notes, stage history, scoring, bulk import
- `pipeline/` — pipeline stages, kanban, loss reasons, velocity
- `project/` — projects, towers, inventory units, sales knowledge
- `visit/` — site visits, conflict checking
- `task/` — follow-up tasks, my-day view
- `call/` — call logs, click-to-call, recording upload
- `whatsapp/` — messages, templates, campaigns, broadcasts
- `email/` — sends, templates, tracking (open/click/bounce webhooks)
- `notification/` — FCM push, notification preferences
- `channelpartner/` — CP onboarding, commission structures, payouts
- `dashboard/` — executive/manager views, morning brief, war room
- `gamification/` — leaderboard, achievements, streaks, recognition
- `webhook/` — inbound lead webhooks from 99acres, MagicBricks, Meta, etc.
- `workflow/` — no-code automation rules
- `ai/analysis/` — call analysis via Anthropic Claude
- `ai/transcription/` — call STT via Deepgram / Whisper
- `ai/kb/` — RAG knowledge base (pgvector embeddings via OpenAI)
- `ai/mentor/` — AI sales mentor with tool-use loop (SSE streaming)
- `ai/voice/` — Whisper voice transcription for the mentor
- `common/` — `BaseEntity`, `TenantAwareEntity`, RLS machinery, audit log, idempotency filter, rate-limit filter

### Multi-tenancy (critical — understand before touching data layer)

**Every business entity extends `TenantAwareEntity`** which carries `tenant_id`. Postgres RLS (V42/V43 migrations) enforces `tenant_id = app_current_tenant()` on every query. The flow:

1. JWT carries `tenant_id` claim
2. Spring Security filter sets `TenantContextHolder`
3. `TenantAwareDataSource` pushes the ID into Postgres GUC `app.current_tenant` on each connection
4. RLS policies filter every SELECT/INSERT/UPDATE/DELETE automatically

Services that need to bypass RLS (e.g., auth — finding a user without knowing the tenant yet) annotate with `@SystemBoundary`, which is backed by an AOP aspect that wraps the method in `SystemContext.runAsSystem()`.

### Provider abstraction pattern

Every outbound integration sits behind a `*_PROVIDER` env var. Spring `@ConditionalOnProperty` selects the implementation at startup. The mock implementations return realistic-shaped responses so the full app works without API keys.

```
TELEPHONY_PROVIDER    mock | exotel
WHATSAPP_PROVIDER     mock | aisensy
EMAIL_PROVIDER        mock | ses | sendgrid
AI_LLM_PROVIDER       mock | anthropic
AI_STT_PROVIDER       mock | deepgram | whisper
AI_EMBEDDING_PROVIDER mock | openai
```

### Async work via RabbitMQ

Heavy work is always offloaded: after a call is uploaded → `transcription.event` → `TranscriptionConsumer` → STT → `analysis.event` → `AnalysisConsumer` → Claude. Similarly for lead scoring, KB indexing, FCM push, inbound webhook parsing. Consumers are `@Async` listeners; they never block a user-facing request.

### Frontend data layer

- **TanStack Query** for all server state. Never `useEffect + fetch`. Query keys: `['resource', { params }]`. Mutations call `queryClient.invalidateQueries`.
- **Zustand** (`src/lib/store/auth-store.ts`) for auth state only — the single piece of cross-cutting client state.
- **`src/lib/api/client.ts`** — typed axios instance with JWT attach + auto-refresh on 401. All API methods are exported from here by domain (`leadsApi`, `tasksApi`, `mentorApi`, etc.).
- **`src/lib/api/types.ts`** — ~1,800 LoC of hand-maintained TypeScript types mirroring backend Java DTOs. **If you rename a backend DTO field, search this file** — drift causes silent runtime errors. A codegen migration is planned but not yet done.

### Frontend conventions

- **Component files**: `kebab-case.tsx`; **component names**: `PascalCase`
- **`'use client'`** only when you need state, effects, event handlers, browser APIs, or TanStack Query hooks. Mark it at the top of the file, not inside a component.
- **Styling**: Tailwind only. Compose conflicting classes via `cn()` (`tailwind-merge` wrapper from `@/lib/utils`). CVA for variants. Design tokens as CSS variables in `globals.css` — never hardcode hex.
- **Forms**: `react-hook-form` + `zod`. Server validation errors come back as RFC 7807 Problem Details in `error.response.data.detail`.
- **Boolean guards**: always `!== true` not `=== false` — backend may omit a field, and `undefined === false` is `false`.
- **Route / filter state**: prefer `useSearchParams` (URL) over `useState` — survives reload, shareable.
- **Toasts**: `toast.error()` / `toast.success()` from `sonner` (mounted at root).

### Lead lifecycle (core business logic)

Stages in order: `fresh → contacted → qualified → site_visit_scheduled → site_visited → negotiation → booking → booked`. Terminal off-ramps from any stage: `lost` (requires reason) or `junk` (requires reason). Stage transitions are validated in `PipelineService.moveStage()` — they are not arbitrary.

### RBAC

Roles: `SUPER_ADMIN`, `SALES_HEAD`, `SALES_MANAGER`, `TEAM_LEAD`, `SALES_EXECUTIVE`, `TELE_CALLER`, `CP_MANAGER`, `AUDITOR`. Backend enforces on every endpoint (`extractRole()` + `verifyAccess()`). UI gating via `UserRoleX` predicates (`.isManager`, `.isAdmin`, etc.) is cosmetic only.

### Data conventions

- **IDs**: UUID v4 internally; user-visible display IDs are `LEAD-2026-00001`, `BOOK-2026-00045`, etc. — never conflate them.
- **Money**: stored as `Long` (integer rupees). Display as `₹X.X L` / `₹X.XX Cr` above certain thresholds.
- **Phones**: stored E.164 (`+919876543210`). `LeadService.normalizePhone()` collapses all input formats.
- **Timestamps**: stored UTC, displayed IST (`Asia/Kolkata`).
- **Soft delete**: `deleted_at` for DPDP erasure; `archived_at` for user-initiated archiving (reversible). Default queries filter `WHERE deleted_at IS NULL`.

### Audit log

Every state change writes to `audit_log` (entity type, action, actor, before/after JSON snapshot). This drives the lead timeline view and satisfies RERA's 5-year retention. Read it via per-entity timeline endpoints (`GET /leads/{id}/timeline`), not directly.

---

## Key files to know

| File | Why |
|---|---|
| [frontend/src/lib/api/client.ts](frontend/src/lib/api/client.ts) | All API methods + JWT interceptor + auto-refresh |
| [frontend/src/lib/api/types.ts](frontend/src/lib/api/types.ts) | All TypeScript API types — must stay in sync with backend DTOs |
| [frontend/src/lib/store/auth-store.ts](frontend/src/lib/store/auth-store.ts) | Zustand auth state |
| [backend/src/main/resources/application.yml](backend/src/main/resources/application.yml) | All config with env-var bindings |
| [backend/src/main/resources/db/migration/](backend/src/main/resources/db/migration/) | 48 Flyway migrations — schema source of truth |
| [backend/src/main/java/.../common/tenant/](backend/src/main/java/in/thebotcompany/sthcrm/common/tenant/) | RLS machinery — `TenantContextHolder`, `TenantAwareDataSource`, `SystemBoundary` |
| [docs/API.md](docs/API.md) | All 193 endpoints with request/response shapes |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Entity relationships, lifecycle, RBAC, conventions |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Frontend coding patterns in detail |

---

## What NOT to build (anti-scope guard)

From the PRD: no Instagram-style social feed, no real-time voice AI during calls, no voice-based AI roleplay (text-only), no generic CRM features outside real-estate, no built-in payments/accounting, no legal document management, no customer-facing portal (Phase 5 deferred). If a feature drifts toward these, stop and confirm with Tharun.
