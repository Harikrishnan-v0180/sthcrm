# Architecture

## 10,000-ft view

```
┌────────────────────────┐    ┌────────────────────────────────┐
│ Web client (this repo) │    │ Mobile client (Flutter)        │
│ Next.js 16 + React 19  │    │ Same backend, sideloaded APK   │
└───────────┬────────────┘    └───────────────┬────────────────┘
            │                                  │
            │  HTTPS                           │  HTTPS (after next APK)
            │                                  │
            ▼                                  ▼
┌──────────────────────────────────────────────────────────────┐
│ nginx 1.27 (reverse proxy, TLS termination)                  │
│ app.sritirumalahousing.co.in                                  │
└─────────────────┬─────────────────────────┬──────────────────┘
                  │                          │
       ┌──────────▼──────────┐    ┌─────────▼──────────┐
       │ Spring Boot backend │    │ Next.js standalone │
       │  /api/v1/*          │    │  /  (frontend SSR) │
       └──────┬──────────────┘    └────────────────────┘
              │
   ┌──────────┼──────────┬───────────┬──────────┐
   │          │          │           │          │
   ▼          ▼          ▼           ▼          ▼
Supabase   Redis    RabbitMQ      AWS S3   3rd-party providers
Postgres   cache    msg queue     storage  (see right column)
(managed)
```

All run on one EC2 t4g.large in AWS Mumbai (`ap-south-1`) except Supabase (managed) and the third-party providers.

## Components on the EC2 box

All Docker containers managed by `docker-compose.prod.yml`:

| Container | Image | What |
|---|---|---|
| `sth-nginx` | nginx:1.27-alpine | TLS termination, reverse proxy to backend + frontend, ACME challenge serving for certbot |
| `sth-backend` | built from `backend/Dockerfile` | Spring Boot fat jar |
| `sth-frontend` | built from `frontend/Dockerfile` | Next.js standalone Node server |
| `sth-redis` | redis:7-alpine | Caching, JWT refresh token store, idempotency-key cache |
| `sth-rabbitmq` | rabbitmq:3-management-alpine | Async job queue for transcription, scoring, notifications, lead intake |

Postgres is **not** on this box — it's managed on Supabase Free at `db.ccbrvhjaozlxvqzhizzw.supabase.co` (also in AWS Mumbai for DPDP residency).

## Request lifecycle for the web app

A typical request — say, "load my dashboard":

1. **Browser** → `GET https://app.sritirumalahousing.co.in/dashboard`
2. **nginx** sees the `/` path → proxies to `sth-frontend:3000` (Next.js)
3. **Next.js** server-renders the page shell. Most data is loaded client-side via TanStack Query.
4. Client-side hydration kicks in. TanStack Query fires:
   - `GET https://app.sritirumalahousing.co.in/api/v1/dashboard/executive`
5. **nginx** sees the `/api/v1/` prefix → proxies to `sth-backend:8080`
6. **Spring Boot** validates the JWT, sets `TenantContextHolder` from the `tenant_id` claim, resolves the dashboard service
7. Service queries Postgres on **Supabase** (over IPv6, NAT66 routed)
8. Returns JSON → nginx → browser → TanStack Query caches → React renders

## Why each thing exists

| | Why |
|---|---|
| **Next.js (not just React)** | SSR for the public landing page (SEO), App Router for nested layouts, file-based routing keeps team velocity high |
| **TanStack Query** | Server state is fundamentally different from client state. Built-in caching, stale-while-revalidate, optimistic updates, query invalidation on mutation |
| **Zustand for auth only** | Auth is the one piece of client state every component cares about. Everything else flows through TanStack Query |
| **Tailwind + CVA** | Design tokens (color, spacing) in one place; variant explosion handled cleanly via `class-variance-authority` |
| **shadcn/ui on @base-ui/react** | Headless accessibility primitives we own (copy/paste into `components/ui/`), styled via Tailwind. No vendor lock-in. |
| **Postgres on Supabase, not RDS** | Free tier for early-stage; pgvector built-in; managed backups; same AWS region |
| **RabbitMQ over SQS** | We needed pub/sub fan-out (one event → multiple consumers like notification + scoring + workflow) and AMQP semantics. SQS is queue-only. |
| **Redis on the same box** | At this scale, a managed ElastiCache would be premature spend |
| **RLS for multi-tenancy** | Defense in depth — even if a service-layer bug forgets to filter by tenant, the DB refuses to return cross-tenant rows |

## Frontend ↔ Backend contract

Hand-maintained types in `src/lib/api/types.ts` mirror the backend's Java DTOs. ~1,800 LoC. There's a planned codegen migration (using `openapi-typescript` or similar against `/v3/api-docs`) but for now both sides ship in lockstep via PR review.

If you change a backend DTO field name or type, **search the frontend types.ts file** before merging — drift between them produces silent runtime errors.

## Provider abstraction (backend side)

Every outbound channel sits behind a `*_PROVIDER` env var with `mock` and a `real` implementation, gated via Spring's `@ConditionalOnProperty`:

```
TELEPHONY_PROVIDER   mock | exotel
WHATSAPP_PROVIDER    mock | aisensy
EMAIL_PROVIDER       mock | ses | sendgrid
AI_LLM_PROVIDER      mock | anthropic
AI_STT_PROVIDER      mock | whisper | deepgram
AI_EMBEDDING_PROVIDER mock | openai
```

This is **why dev / staging work end-to-end** even without API keys. You get realistic-shaped responses from the mock impls. The frontend has no idea which is active — same response shape either way.

## Async work via RabbitMQ

Synchronous request → fast response → enqueue heavy work for the consumer to handle:

| Event | Producer | Consumer | Heavy work |
|---|---|---|---|
| `lead.scoring.event` | LeadService.createLead, addNote, assign | LeadScoringConsumer | Recompute lead score |
| `notification.event` | Anywhere a state change happens | NotificationConsumer | Persist notification row + FCM fan-out |
| `lead.intake.event` | WebhookController on third-party drop | WebhookIntakeConsumer | Parse raw payload, normalize, dedupe, create lead |
| `transcription.event` | After call upload | TranscriptionConsumer | Call STT provider, persist transcript |
| `analysis.event` | After transcript arrives | AnalysisConsumer | Call LLM, persist call analysis |
| `kb.indexing.event` | KB document upload | KbIndexingConsumer | Extract text, chunk, embed, store vectors |
| `telephony.webhook.event` | TelephonyWebhookController | TelephonyWebhookConsumer | Update call_log row |
| `whatsapp.webhook.event` | WhatsAppWebhookController | WhatsAppWebhookConsumer | Persist inbound msg, link to lead |
| `email.webhook.event` | EmailTrackingController | EmailWebhookConsumer | Mark opened/clicked/bounced |

All consumers are `@Async` listeners — slow third-party calls never block the user-facing request thread.

## Deployment

`.github/workflows/deploy.yml` triggers on push to `main`. SSHs into EC2, runs `deploy/auto-deploy.sh`:

1. `git fetch && git reset --hard origin/main`
2. Determine which services changed (`backend/`, `frontend/`, or `deploy/nginx.conf`)
3. `docker compose build --no-cache <services>`
4. `docker compose up -d --no-deps --force-recreate <services>`
5. Wait for healthcheck
6. If unhealthy: dump last 500 log lines to `/var/log/sth-crm/<service>-startup-failure-<ts>.log` for post-mortem

There's a separate `.github/workflows/ci.yml` that runs the test suites on every push + PR. CI is intentionally **not** chained into deploy — a red CI shouldn't block a hot-fix.

## Observability

- **Sentry** on both frontend + backend, gated on `SENTRY_DSN` env var. Catches uncaught exceptions, performance traces.
- **Spring Actuator** at `/actuator/health` → up/down probe (UptimeRobot polls this).
- **Logback** writes Spring Boot logs to stdout → captured by Docker's json-file driver. On startup failure, the deploy script preserves them.

## Mobile diverges where it has to

The Flutter app uses the **same backend** but with platform-specific quirks:
- Dialer launches the native phone app (can't make in-app calls on iOS)
- Call recording is Android-only (Apple restricts it)
- FCM for push (vs. WebSockets on web)
- Cleartext HTTP exception in `network_security_config.xml` (will be removed once next APK ships with HTTPS URL)

The mobile UI is a deliberate field-rep subset of the web UI — sales execs need quick logging, not admin panels.
