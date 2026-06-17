# API reference

Backend is **Spring Boot 3.4** serving JSON over `/api/v1/*`. All endpoints (except auth + public webhooks) require a JWT bearer token.

## Live interactive docs

The fastest way to explore the API is the live Swagger UI:

- **Swagger UI**: <https://app.sritirumalahousing.co.in/swagger-ui/index.html>
- **OpenAPI 3.1 spec (JSON)**: <https://app.sritirumalahousing.co.in/v3/api-docs>

193 endpoints across 30 controllers. The Swagger page lets you authenticate, try requests, and inspect every request/response schema.

For TypeScript types matching the response shapes, see `src/lib/api/types.ts` (hand-maintained from the OpenAPI spec; codegen migration is on the roadmap).

## Base URL

| Environment | URL |
|---|---|
| Production | `https://app.sritirumalahousing.co.in/api/v1` |
| Local dev | `http://localhost:8080/api/v1` |

CORS is configured to allow `localhost:3000` so you can run the frontend locally against the live prod backend.

## Authentication

JWT bearer token + refresh-token rotation.

### Login flow

```
POST /api/v1/auth/login
{
  "phone": "+919876543210",
  "password": "Pass@1234",
  "tenantCode": "sth"
}

→ 200
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc...",
  "expiresAt": "2026-06-17T11:00:00.000Z",
  "user": { "id": "...", "fullName": "...", "role": "SALES_EXECUTIVE", ... }
}
```

The frontend persists `accessToken` + `refreshToken` to `localStorage` keys `accessToken` and `refreshToken`. The Zustand `auth-store` (`src/lib/store/auth-store.ts`) owns this flow.

### Using the token

```
Authorization: Bearer <accessToken>
```

The axios client in `src/lib/api/client.ts` wires this automatically — an interceptor pulls the token from `localStorage` and attaches it to every outgoing request.

### Token refresh

Access token expires in ~30 min. The client's response interceptor catches 401s, calls `POST /api/v1/auth/refresh` with the refresh token, retries the original request transparently. If refresh fails, the auth-store's `onUnauthorized` handler clears tokens and the route guard redirects to `/login`.

### Other auth endpoints

| Endpoint | Purpose |
|---|---|
| `POST /auth/login/otp/request` | Request OTP for phone-based login (alternative to password) |
| `POST /auth/login/otp/verify` | Verify OTP, returns same `LoginResponse` shape |
| `POST /auth/refresh` | Token refresh (handled transparently by the client) |
| `POST /auth/logout` | Server-side logout (revokes refresh token) |
| `POST /auth/password/reset/request` | Forgot-password email trigger |
| `POST /auth/password/reset/confirm` | Reset via token from email |
| `GET  /users/me` | Current user (re-fetch after profile edits) |
| `POST /users/me/password` | Change password (also clears `mustChangePassword` flag) |

## Standard response shapes

### Success — single resource

```json
{ "id": "...", "fieldName": "value", ... }
```

### Success — paginated list

Spring Data Page format:

```json
{
  "content": [ { ... }, { ... } ],
  "totalElements": 247,
  "totalPages": 5,
  "size": 50,
  "number": 0,
  "first": true,
  "last": false
}
```

### Errors (RFC 7807 Problem Details)

```json
{
  "type": "about:blank",
  "title": "Authentication Error",
  "status": 401,
  "detail": "Invalid phone or password",
  "instance": "/api/v1/auth/login",
  "timestamp": "2026-06-17T05:30:00.000Z"
}
```

Always check `detail` for the user-facing message. Common status codes:

- `400` Validation error (bad payload shape)
- `401` Not authenticated / token expired
- `403` Authenticated but not authorized (RBAC)
- `404` Resource not found OR cross-tenant access attempted (RLS hides it)
- `409` Conflict (e.g. duplicate phone, stage transition not allowed)
- `500` Unexpected — these go to Sentry

## Controller index (29 application controllers + 5 webhooks)

### Core CRM

| Prefix | Controller | What it does |
|---|---|---|
| `/auth` | AuthController | Login, OTP, refresh, password reset |
| `/users` | UserController | User CRUD, role + status management, /me |
| `/projects` | ProjectController | Real-estate projects (towers/blocks) |
| `/units` | UnitController | Individual inventory units inside projects (BookMyShow-style map) |
| `/leads` | LeadController | Lead CRUD, search, assignment, dedup-check, timeline |
| `/lead-sources` | SourceController | Lead sources (portals, walk-in, referral, etc.) |
| `/campaigns` | CampaignController | Paid-ad campaigns with budget + performance |
| `/pipeline` | PipelineController | Kanban stages, move stage, loss reasons |
| `/site-visits` | SiteVisitController | Schedule, complete, reschedule, no-show |
| `/tasks` | TaskController | Follow-up tasks with the "forced next action" chain |
| `/channel-partners` | ChannelPartnerController | CPs + commission structures + commission accruals |
| `/dashboard` | DashboardController | Role-based dashboards (executive / manager / sales head) |
| `/reports` | ReportController | CSV/JSON reports (pipeline velocity, conversion, source ROI) |
| `/notifications` | NotificationController | In-app inbox + preferences |
| `/devices` | DeviceTokenController | FCM device-token registry |

### Communications

| Prefix | Controller | What it does |
|---|---|---|
| `/calls` | CallController | Call logs (manual + Exotel), recording upload |
| `/calls` | CallAiController | Trigger transcription + analysis, fetch AI summary |
| `/whatsapp` | WhatsAppController | Send message, broadcast, template management, inbox |
| `/emails` | EmailController | Send + tracking pixel + open/click events |

### AI

| Prefix | Controller | What it does |
|---|---|---|
| `/ai/mentor` | MentorController | Multi-turn AI mentor chat with tool-use loop (SSE streaming) |
| `/ai/voice` | VoiceController | Voice-to-text for the mentor mic button |
| `/kb` | KbController | Knowledge base upload + RAG query (`/query` endpoint) |

### Gamification

| Prefix | Controller | What it does |
|---|---|---|
| `/gamification` | LeaderboardController | Leaderboards, achievements, streaks |
| `/gamification/recognition` | RecognitionController | Recognition posts (manager → executive shout-outs) |

### Automation

| Prefix | Controller | What it does |
|---|---|---|
| `/workflow/rules` | WorkflowRuleController | If-this-then-that rules (e.g. "when lead moves to negotiation, auto-create 24h follow-up task") |
| `/partner/api-keys` | PartnerApiKeyController | API keys for external integrators |

### Webhooks (public, unauthenticated)

| Prefix | Controller | What it does |
|---|---|---|
| `/webhooks/leads/{sourceToken}` | WebhookController | Third-party lead intake (99acres, MagicBricks, Meta lead ads) |
| `/webhooks/telephony/exotel/*` | TelephonyWebhookController | Exotel call status + recording callbacks |
| `/webhooks/whatsapp/*` | WhatsAppWebhookController | AiSensy delivery + inbound message callbacks |
| `/webhooks/email/*` | EmailTrackingController | SES bounce/complaint + pixel open/click |

All webhook endpoints are wrapped in `@SystemBoundary` (RLS bypass for the cross-tenant lookup, then tenant context flows from the resolved record's `tenantId`).

## Frontend API client

Located at `src/lib/api/client.ts`. Exposes a typed module per backend domain:

```ts
import { leadsApi, tasksApi, authApi, mentorApi, ... } from '@/lib/api/client';

// Standard call
const leads = await leadsApi.list({ stage: 'qualified', page: 0, size: 50 });
// → AxiosResponse<PageResponse<LeadResponse>>

// Always access via .data
const list = leads.data.content;
```

The client handles:
- JWT injection on every request
- 401 → refresh → retry transparently
- Multipart for file uploads (e.g. KB doc upload, story media — Stories module removed but pattern preserved)
- SSE streaming for `mentorApi.streamChat()` (uses native `EventSource`)
- Configurable base URL via `NEXT_PUBLIC_API_URL`

## Multi-tenancy + RLS

Every business-data row carries a `tenant_id`. Postgres row-level security policies (V42/V43 migrations) enforce `tenant_id = app_current_tenant()` on every query. The backend's `TenantAwareDataSource` injects the current tenant into the Postgres session GUC on every pooled connection.

From the frontend's perspective this is invisible — you just authenticate as a user, and every query returns only their tenant's data. There's no `tenantId` parameter to pass; it's set from the JWT claim server-side.

## Idempotency

All `POST` endpoints accept an `Idempotency-Key` HTTP header. The backend stores the key + response for 24 hours in Redis. Replay the same request with the same key → cached response (no duplicate side effects). The frontend should generate a UUID per logical user action and reuse it on retries.

## Webhooks the backend SENDS

Beyond receiving webhooks, the backend doesn't proactively push to external systems today. Outbound communications are channel-specific (SES for email, AiSensy for WhatsApp, FCM for push notifications, Exotel for telephony) and live behind the provider switches in `application.yml`.

## Provider abstraction

Each external channel sits behind a `*_PROVIDER` env var with a `mock` default. Real prod values:

- `TELEPHONY_PROVIDER=mock` (pending DLT)
- `WHATSAPP_PROVIDER=aisensy` (pending Meta WABA verification — currently mock in prod)
- `EMAIL_PROVIDER=ses`
- `AI_LLM_PROVIDER=anthropic`
- `AI_STT_PROVIDER=whisper`
- `AI_EMBEDDING_PROVIDER=openai`

This is mostly backend-internal but it explains why some Communications tabs in the web show "Mock provider — no real send happened" banners in dev/staging.
