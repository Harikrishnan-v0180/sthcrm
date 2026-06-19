# API Guidelines — STH CRM v3.0 Backend

All new endpoints must conform to these guidelines. Existing endpoints are grandfathered; new ones are not.

---

## 1. New Endpoints Reference

### 1.1 Project Knowledge

#### GET /api/v1/projects/{projectId}/knowledge

Returns the knowledge JSON blob for a project. Used by the customer portal and the admin knowledge editor.

**Auth:** Bearer JWT — any authenticated role, including `PORTAL_SERVICE`

**Path params:**

| Param       | Type | Description |
| ----------- | ---- | ----------- |
| `projectId` | UUID | Project ID  |

**Response 200:**

```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "projectId": "8e1d7c23-...",
  "knowledgeJson": "{\"amenities\":[\"Club House\",\"Swimming Pool\"],\"contactPhone\":\"+919876543210\",\"contactWhatsApp\":\"+919876543210\",\"gallery\":[{\"url\":\"https://...\",\"caption\":\"Lobby\"}],\"panoramas\":[{\"url\":\"https://...\",\"label\":\"2BHK Sample Flat\"}],\"droneImageUrl\":\"https://...\",\"highlights\":[\"RERA Approved\"],\"portalDescription\":\"Premium 2 & 3 BHK apartments...\"}",
  "updatedAt": "2026-06-17T10:30:00Z",
  "updatedByName": "Admin User"
}
```

**Response 404:** Project exists but no knowledge record saved yet.

```json
{ "error": "not_found", "message": "No knowledge record for this project." }
```

**knowledgeJson schema** (the inner JSON string — document for editors):

```json
{
  "amenities": ["string"],
  "highlights": ["string"],
  "portalDescription": "string",
  "contactPhone": "+91XXXXXXXXXX",
  "contactWhatsApp": "+91XXXXXXXXXX",
  "gallery": [{ "url": "string", "caption": "string?" }],
  "panoramas": [{ "url": "string", "label": "string?" }],
  "droneImageUrl": "string",
  "videoUrl": "string"
}
```

All fields are optional. The portal renders whatever is present and shows a "coming soon" placeholder for missing media.

---

#### PUT /api/v1/projects/{projectId}/knowledge

Create or update the knowledge blob for a project.

**Auth:** Bearer JWT — roles: `SUPER_ADMIN`, `SALES_HEAD`

**Path params:**

| Param       | Type | Description |
| ----------- | ---- | ----------- |
| `projectId` | UUID | Project ID  |

**Request body:**

```json
{
  "knowledgeJson": "{...}"
}
```

The server validates that `knowledgeJson` is parseable JSON. Returns 400 if not.

**Response 200:** Same shape as GET response above.

**Response 400:**

```json
{ "error": "invalid_json", "message": "knowledgeJson is not valid JSON." }
```

**Response 403:** Caller does not have `SUPER_ADMIN` or `SALES_HEAD` role.

---

### 1.2 Portal Service Token

#### POST /api/v1/admin/service-tokens

Creates a `PORTAL_SERVICE` account and returns its long-lived JWT. Store this in `CRM_SERVICE_TOKEN` in the Next.js `.env.local`.

**Auth:** Bearer JWT — role: `SUPER_ADMIN` only

**Request body:**

```json
{
  "role": "PORTAL_SERVICE",
  "description": "Customer portal proxy — Next.js server-side"
}
```

**Response 201:**

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "expiresAt": "2027-06-17T00:00:00Z",
  "userId": "service-account-uuid",
  "description": "Customer portal proxy — Next.js server-side"
}
```

**Notes:**

- `PORTAL_SERVICE` accounts have no password and cannot log in via the normal auth flow.
- The generated token has TTL = `portal.service.token.ttl` days (default 365).
- Call this endpoint once and store the token. It does not rotate automatically.
- If the token is compromised, delete the service account user and call this endpoint again.

---

### 1.3 Speed AI Consent Log

#### POST /api/v1/users/me/speed-ai-consent

Records that the authenticated user accepted the Speed AI data-processing disclosure. Idempotent — calling it multiple times for the same version is safe.

**Auth:** Bearer JWT — any authenticated role

**Request body:**

```json
{
  "version": "speed_ai_consent_v1"
}
```

**Response 200:**

```json
{ "recorded": true }
```

**Notes:**

- Call this once from the frontend when the user clicks "Got it, continue" on the disclosure modal.
- The server records `userId`, `consentAt`, `version`, `ipAddress`, `userAgent`.
- This is an audit record, not a preference. It cannot be "undone" via the API.

---

### 1.4 Speed AI Audit

#### POST /api/v1/speed-ai/audit

Called by the Speed AI Python server after every successful write tool execution. Fire-and-forget from the caller's perspective.

**Auth:** Bearer JWT — any authenticated role (the user's JWT, not a service token)

**Request body:**

```json
{
  "toolName": "move_lead_stage",
  "leadId": "8e1d7c23-4a5b-...",
  "payload": {
    "stage": "negotiation"
  },
  "result": {
    "success": true,
    "fullName": "Rajan Mehta",
    "currentStage": "negotiation"
  }
}
```

| Field      | Type   | Required | Description                   |
| ---------- | ------ | -------- | ----------------------------- |
| `toolName` | string | Yes      | One of the 6 write tool names |
| `leadId`   | UUID   | No       | Present for lead-scoped tools |
| `payload`  | object | No       | Arguments passed to the tool  |
| `result`   | object | No       | Tool return value             |

**Response 201:** Empty body.

**Valid `toolName` values:**
`move_lead_stage`, `create_task`, `complete_task`, `create_site_visit`, `add_lead_note`, `assign_lead`

---

### 1.5 Lead Note — Updated with Source

#### POST /api/v1/leads/{leadId}/notes

**Existing endpoint — updated to accept optional `source` field.**

**Auth:** Bearer JWT — any authenticated role

**Request body (updated):**

```json
{
  "noteText": "Meeting of Minutes — [full MOM text here]",
  "source": "MOM"
}
```

| Field      | Type   | Required | Description                                                        |
| ---------- | ------ | -------- | ------------------------------------------------------------------ |
| `noteText` | string | Yes      | Note content                                                       |
| `source`   | string | No       | `MANUAL` \| `MOM` \| `SPEED_AI` \| `SYSTEM`. Defaults to `MANUAL`. |

**Response 201:**

```json
{
  "id": "uuid",
  "leadId": "uuid",
  "noteText": "...",
  "source": "MOM",
  "createdAt": "2026-06-17T11:00:00Z",
  "createdByName": "Naveen Kumar"
}
```

**Backwards compatibility:** Existing callers that omit `source` continue to work — defaults to `"MANUAL"`.

---

### 1.6 Lead Consent Fields

#### POST /api/v1/leads — Updated

**Existing endpoint — new optional fields added.**

**Request body additions:**

```json
{
  "fullName": "Rajan Mehta",
  "phone": "+919876543210",
  "consentGiven": true,
  "consentChannel": "WEB_FORM"
}
```

| Field            | Type    | Required | Description                                                             |
| ---------------- | ------- | -------- | ----------------------------------------------------------------------- |
| `consentGiven`   | boolean | No       | Whether data processing consent was obtained. Default: `false`.         |
| `consentChannel` | string  | No       | `WEB_FORM` \| `IMPORT` \| `MANUAL` \| `API`. How consent was collected. |

**Response additions (in `LeadResponse`):**

```json
{
  "consentGiven": true,
  "consentTimestamp": "2026-06-17T11:00:00Z",
  "consentChannel": "WEB_FORM"
}
```

**Behaviour:** If `consentGiven = true` and `consentTimestamp` is null, the server sets `consentTimestamp = NOW()` automatically.

---

### 1.7 Lead Erasure (DPDPA Right to Erasure)

#### DELETE /api/v1/leads/{leadId}/erase

Initiates PII erasure for a lead. Anonymizes immediately; schedules hard delete within 30 days.

**Auth:** Bearer JWT — role: `SUPER_ADMIN` only

**Path params:**

| Param    | Type | Description   |
| -------- | ---- | ------------- |
| `leadId` | UUID | Lead to erase |

**Response 202 Accepted:**

```json
{
  "leadId": "8e1d7c23-...",
  "anonymizedAt": "2026-06-17T11:00:00Z",
  "hardDeleteScheduledFor": "2026-07-17T03:00:00Z",
  "message": "Lead PII anonymized. Hard delete scheduled for 2026-07-17."
}
```

**Response 404:** Lead not found.

**Response 409:** Lead already erased.

**What happens immediately on this call:**

- `fullName` → `"[DELETED]"`
- `phone` → `null`
- `email` → `null`
- `deletionRequestedAt` → `NOW()`
- `deletedAt` → `NOW()`

**What happens within 30 days (scheduled job):**

- All child records (notes, tasks, visits, calls, stage history) are hard-deleted via CASCADE.
- The lead row itself is deleted.

**Note:** This action is **irreversible**. Only `SUPER_ADMIN` can call it. No undo endpoint exists.

---

### 1.8 Mentor Session Title

#### POST /api/v1/mentor/sessions

**Existing endpoint — verify `title` field is accepted.**

**Request body:**

```json
{
  "title": "Cold Call"
}
```

| Field   | Type   | Required | Description                                                           |
| ------- | ------ | -------- | --------------------------------------------------------------------- |
| `title` | string | No       | Session display name. If null, auto-generated from first AI response. |

**Response 201:**

```json
{
  "id": "uuid",
  "title": "Cold Call",
  "createdAt": "2026-06-17T11:00:00Z",
  "updatedAt": "2026-06-17T11:00:00Z"
}
```

---

## 2. Speed AI WebSocket Protocol

### Connection

```
ws://host:8000/ws
```

### Message types (client → server)

| Type            | Payload             | Description                                  |
| --------------- | ------------------- | -------------------------------------------- |
| `auth`          | `{ token: string }` | Send immediately on connect and every 20 min |
| `voice_command` | `{ text: string }`  | Transcribed voice command text               |

### Message types (server → client)

| Type          | Payload                                                                                            | Description                                                   |
| ------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `status`      | `{ status: "listening" \| "thinking" \| "speaking" \| "asleep" \| "offline" }`                     | Orb state update                                              |
| `audio`       | `{ data: string }`                                                                                 | Base64-encoded MP3 chunk (~15KB)                              |
| `audio_end`   | `{}`                                                                                               | All audio chunks sent; browser fires "done" when queue drains |
| `show_widget` | `{ widget: string }`                                                                               | Auto-navigate to WIDGET_PAGE[widget]                          |
| `canvas`      | `{ title, subtitle?, href?, action_label?, download? }`                                            | Show floating info card                                       |
| `action`      | `{ action: "navigate_lead" \| "navigate_page" \| "refresh_page" \| "download_report", ...params }` | Imperative browser command                                    |

### `canvas.download` shape

```json
{
  "report_type": "leads | pipeline_velocity | source_performance | executive_performance | site_visits | loss_analysis",
  "from_date": "YYYY-MM-DD",
  "to_date": "YYYY-MM-DD",
  "stage": "string?",
  "source": "string?"
}
```

### `action` message shapes

```json
{ "type": "action", "action": "navigate_page", "page": "/war-room" }
{ "type": "action", "action": "navigate_lead", "lead_id": "uuid" }
{ "type": "action", "action": "refresh_page" }
{ "type": "action", "action": "download_report", "report_type": "leads", "params": { "from_date": "2026-01-01" } }
```

### WebSocket close codes

| Code   | Meaning                            |
| ------ | ---------------------------------- |
| `4001` | JWT invalid or verification failed |
| `1000` | Normal close                       |
| `1011` | Internal server error              |

---

## 3. General API Conventions

All endpoints (new and existing) follow these rules:

### URL structure

```
/api/v1/{resource}/{id}/{sub-resource}
```

- Plural nouns: `/leads`, `/projects`, `/tasks`
- UUIDs in path: `/leads/{leadId}` not `/leads/{id}`
- Actions as POST sub-resources: `/leads/{leadId}/erase` not `DELETE /leads/{leadId}?action=erase`

### HTTP methods

| Method   | Use for                           |
| -------- | --------------------------------- |
| `GET`    | Read, no side effects             |
| `POST`   | Create, or non-idempotent actions |
| `PUT`    | Full replace (upsert)             |
| `PATCH`  | Partial update                    |
| `DELETE` | Remove (soft or hard)             |

### Status codes

| Code  | When                                |
| ----- | ----------------------------------- |
| `200` | Successful GET, PUT, PATCH          |
| `201` | Successful POST (resource created)  |
| `202` | Accepted (async work scheduled)     |
| `204` | Successful DELETE with no body      |
| `400` | Validation error (bad request body) |
| `401` | Missing or expired JWT              |
| `403` | Authenticated but insufficient role |
| `404` | Resource not found                  |
| `409` | Conflict (duplicate, illegal state) |
| `413` | Payload too large                   |
| `429` | Rate limit exceeded                 |
| `500` | Unexpected server error             |

### Error response shape

```json
{
  "error": "snake_case_code",
  "message": "Human-readable description.",
  "field": "fieldName"
}
```

`field` is present for validation errors pointing to a specific request field. Omit for general errors.

### Pagination (for list endpoints)

```json
{
  "content": [...],
  "totalElements": 150,
  "totalPages": 8,
  "size": 20,
  "page": 0,
  "last": false
}
```

Always use `page` (0-indexed) and `size` query params. Default `size = 20`, max `size = 200`.

### Timestamps

- All timestamps in ISO 8601 UTC: `"2026-06-17T11:00:00Z"`
- Never return Unix epoch integers
- Accept both `Z` and `+05:30` offset on input; store as UTC

### UUIDs

- All IDs are UUIDs (v4), returned as lowercase strings with hyphens
- Never return sequential integer IDs

### Sorting

```
?sort=createdAt,desc    (single field)
?sort=stage,asc&sort=createdAt,desc    (multi-field)
```

### Nulls

- Omit null optional fields from responses (do not send `"field": null`)
- Exception: explicitly nullable fields that clients need to distinguish "not set" from "absent"

---

## 4. Security Requirements for All New Endpoints

1. **Every endpoint must be annotated with `@PreAuthorize`** — no endpoint is public by default.
2. **Input validation:** Use `@Valid` + Jakarta Bean Validation on all request bodies. Never trust input.
3. **Tenant isolation:** Every query must filter by `tenantId` from the JWT claims. Never expose cross-tenant data.
4. **Audit-sensitive endpoints** (`/erase`, `/service-tokens`, write operations): log caller `userId`, IP, and timestamp to the application audit log.
5. **No stack traces in responses:** Spring Boot `server.error.include-stacktrace=never` in all profiles.
6. **HTTPS only in production:** All Spring Boot production config must set `server.ssl.*` or sit behind an SSL-terminating nginx.

---

## 5. Testing Requirements

Every new endpoint needs:

1. **Unit test** — service layer, mock repository
2. **Integration test** — `@SpringBootTest` with `@Transactional`, real DB (H2 or Testcontainers PostgreSQL)
3. **Security test** — assert 401 with no token, 403 with wrong role, 200 with correct role

Minimum coverage for new code: **80% line coverage**.

Use `@WithMockUser(roles = "SUPER_ADMIN")` for security tests.

---

## 6. Deployment Checklist

Before releasing any Phase to production:

- [ ] Flyway migrations reviewed by a second engineer and run on staging first
- [ ] No `System.out.println` or debug logs in production code
- [ ] `application-prod.yml` does not contain `localhost` URLs
- [ ] All new `@Scheduled` jobs have a circuit-breaker (catch + log, never throw from a scheduled method)
- [ ] New environment variables documented in `.env.example` and this document
- [ ] Swagger UI updated and accessible at `/swagger-ui/index.html`
- [ ] Integration tests pass on CI
- [ ] Load test run if the endpoint is expected to receive > 100 req/min
