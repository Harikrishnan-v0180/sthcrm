# Backend Implementation Plan — STH CRM v3.0

**Estimated total effort:** ~12–15 engineering days  
**Recommended team:** 1 backend engineer (Spring Boot) + 1 devops/Python engineer  
**Prerequisite:** PRD.md and TRD.md read and understood

---

## Phase 0 — Pre-work (Day 0, 2h)

Before writing any code, complete these setup tasks:

1. **Confirm JWT algorithm** — check `application.properties` or `application.yml` for `jwt.secret` and `jwt.algorithm`. Share with Python engineer for Speed AI JWT verification (TRD §1.1).
2. **Check existing `SalesKnowledge` table** — the data model shows `Project → SalesKnowledge`. If this table already exists, use it instead of creating `project_knowledge`. Check schema and column names.
3. **Check existing `LeadNote` structure** — confirm `POST /leads/{id}/notes` exists and accepts `{ noteText }`. If already working, only the `source` column migration is needed.
4. **Check `mentor/sessions` title support** — confirm `POST /mentor/sessions` already accepts a `title` field. If yes, skip TRD §2.4 entirely.
5. **Agree on Flyway vs Liquibase** — confirm which migration tool is in use and the naming convention.

---

## Phase 1 — Speed AI Security (Days 1–2)

**Owner:** Python engineer  
**Risk:** Medium — wrong JWT algorithm breaks all Speed AI connections  
**Files:** `speed_ai/speed_ai_server.py`, `speed_ai/.env`, `speed_ai/requirements.txt`

### Day 1

#### Task 1.1 — Add `python-jose` dependency

```
pip install "python-jose[cryptography]>=3.3.0"
# Add to requirements.txt
```

#### Task 1.2 — Implement JWT signature verification (TRD §1.1)

Replace the existing `_verify_jwt` function:

```python
from jose import jwt, JWTError

JWT_SECRET = os.getenv("JWT_SECRET")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

def _verify_jwt(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization header required.")
    token = authorization[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub") or payload.get("userId")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token claims.")
        return user_id
    except JWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}") from e
```

#### Task 1.3 — Extend `_jwt_store` to store `user_id`

Change type from `dict[WebSocket, str]` to `dict[WebSocket, tuple[str, str]]` — `(token, user_id)`.

Update WebSocket auth handler to call `_verify_jwt` and close connection on failure.

Add helper:

```python
def _first_user_id() -> str | None:
    entry = next(iter(_jwt_store.values()), None)
    return entry[1] if entry else None
```

### Day 2

#### Task 1.4 — Per-user rate limiting (TRD §1.2)

Add `_write_rate` dict and `_check_write_rate(user_id)` function.

Call `_check_write_rate(_first_user_id() or "anonymous")` at the top of all 6 write tool functions: `tool_move_lead_stage`, `tool_create_task`, `tool_complete_task`, `tool_create_site_visit`, `tool_add_lead_note`, `tool_assign_lead`.

#### Task 1.5 — Audit log (TRD §1.3)

Add `_audit_log(user_id, tool_name, lead_id, payload, result)` function.

Call it after each write tool's successful execution. Keep it fire-and-forget (do not await or block).

#### Task 1.6 — Test

Manual test checklist:

- [ ] Valid JWT → WebSocket connects, command executes
- [ ] Invalid JWT → WebSocket closes with code 4001
- [ ] 31 write commands in < 60s → 31st returns spoken error
- [ ] Write command → audit JSONL file has new entry
- [ ] `POST /mom/generate` with invalid JWT → HTTP 401

---

## Phase 2 — Database Migrations (Day 3)

**Owner:** Spring Boot engineer  
**Risk:** Low — all additive migrations, safe on live DB  
**Run via:** Flyway or Liquibase (whichever is in use)

Run in order. Each migration is idempotent (`IF NOT EXISTS`).

### V3.1 — Project Knowledge

```sql
-- V3.1__add_project_knowledge.sql
CREATE TABLE IF NOT EXISTS project_knowledge (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id     UUID NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    knowledge_json TEXT,
    updated_at     TIMESTAMPTZ DEFAULT NOW(),
    updated_by     UUID REFERENCES users(id)
);
```

Skip if `SalesKnowledge` table already covers this (check in Phase 0).

### V3.2 — Lead Note Source Tag

```sql
-- V3.2__add_lead_note_source.sql
ALTER TABLE lead_notes
    ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'MANUAL';
```

### V3.3 — Lead Consent Fields

```sql
-- V3.3__add_lead_consent_fields.sql
ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS consent_given     BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_channel   VARCHAR(50);
```

### V3.4 — Lead Deletion Fields

```sql
-- V3.4__add_lead_deletion_fields.sql
ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_at            TIMESTAMPTZ;
```

### V3.5 — Speed AI Consent Log

```sql
-- V3.5__add_speed_ai_consent_log.sql
CREATE TABLE IF NOT EXISTS speed_ai_consent_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id),
    consent_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version     VARCHAR(50) NOT NULL DEFAULT 'speed_ai_consent_v1',
    ip_address  INET,
    user_agent  TEXT
);
CREATE INDEX IF NOT EXISTS idx_speed_ai_consent_user ON speed_ai_consent_log(user_id);
```

### V3.6 — Speed AI Audit

```sql
-- V3.6__add_speed_ai_audit.sql
CREATE TABLE IF NOT EXISTS speed_ai_audit (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id     UUID NOT NULL REFERENCES users(id),
    tool_name   VARCHAR(100) NOT NULL,
    lead_id     UUID REFERENCES leads(id) ON DELETE SET NULL,
    payload     JSONB,
    result      JSONB,
    ip_address  INET
);
CREATE INDEX IF NOT EXISTS idx_speed_ai_audit_user ON speed_ai_audit(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_speed_ai_audit_lead ON speed_ai_audit(lead_id) WHERE lead_id IS NOT NULL;
```

### V3.7 — Portal Service Role

```sql
-- V3.7__add_portal_service_role.sql
-- Add PORTAL_SERVICE to role enum if using PostgreSQL enum type:
DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'PORTAL_SERVICE';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
```

If roles are stored as VARCHAR, this migration is not needed — just add to the Java enum.

---

## Phase 3 — Spring Boot API Endpoints (Days 4–7)

**Owner:** Spring Boot engineer

### Day 4 — Project Knowledge CRUD

#### Task 3.1 — Entity + Repository

```java
@Entity
@Table(name = "project_knowledge")
public class ProjectKnowledge {
    @Id @GeneratedValue UUID id;
    @Column(nullable = false) UUID projectId;
    @Column(columnDefinition = "TEXT") String knowledgeJson;
    Instant updatedAt;
    UUID updatedBy;
}
```

`ProjectKnowledgeRepository extends JpaRepository<ProjectKnowledge, UUID>`

Add `findByProjectId(UUID projectId): Optional<ProjectKnowledge>`

#### Task 3.2 — Service

```java
@Service
public class ProjectKnowledgeService {

    public ProjectKnowledgeResponse getByProjectId(UUID projectId) { ... }

    public ProjectKnowledgeResponse upsert(UUID projectId, String knowledgeJson, UUID updatedBy) {
        // Validate: ObjectMapper.readTree(knowledgeJson) — throws 400 if invalid JSON
        // Upsert: findByProjectId or create new
        ...
    }
}
```

#### Task 3.3 — Controller

```java
@RestController
@RequestMapping("/api/v1/projects/{projectId}/knowledge")
public class ProjectKnowledgeController {

    @GetMapping
    public ResponseEntity<ProjectKnowledgeResponse> get(@PathVariable UUID projectId) { ... }

    @PutMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
    public ResponseEntity<ProjectKnowledgeResponse> upsert(
            @PathVariable UUID projectId,
            @RequestBody @Valid ProjectKnowledgeRequest request,
            Authentication auth) { ... }
}
```

#### Task 3.4 — Test

- `GET /projects/{id}/knowledge` returns 404 when no knowledge exists
- `PUT /projects/{id}/knowledge` with invalid JSON → 400
- `GET` after `PUT` returns the saved blob
- `PORTAL_SERVICE` account can `GET` but not `PUT`

---

### Day 5 — Portal Service Account + Speed AI Consent

#### Task 3.5 — `PORTAL_SERVICE` role

1. Add `PORTAL_SERVICE` to `UserRole` enum.
2. In Spring Security config, define a `PORTAL_SERVICE` authority that can only access the 5 project read endpoints. Use `@PreAuthorize` or a `SecurityFilterChain` with `requestMatchers`.
3. Service token TTL: in `JwtService`, check if user role is `PORTAL_SERVICE` and use `portal.service.token.ttl` days instead of standard 30 min.
4. Add `POST /api/v1/admin/service-tokens` endpoint (SUPER_ADMIN only) that creates a `PORTAL_SERVICE` user and returns its JWT.

#### Task 3.6 — Speed AI consent log endpoint

```java
@PostMapping("/api/v1/users/me/speed-ai-consent")
public ResponseEntity<Map<String, Boolean>> recordSpeedAiConsent(
        @RequestBody Map<String, String> body,
        Authentication auth,
        HttpServletRequest request) {
    speedAiConsentService.record(
        currentUserId(auth),
        body.getOrDefault("version", "speed_ai_consent_v1"),
        request.getRemoteAddr(),
        request.getHeader("User-Agent")
    );
    return ResponseEntity.ok(Map.of("recorded", true));
}
```

Frontend already handles the disclosure — add the API call in `acceptDisclosure()` in `speed-copilot.tsx` after this endpoint is live.

---

### Day 6 — Lead Note Source + DPDPA Consent Fields

#### Task 3.7 — Lead Note source field

Update `LeadNoteRequest` DTO to include optional `source` field (default `"MANUAL"`). Update `LeadNote` entity and `LeadNoteService.create()` to persist it. No breaking change — existing callers omit the field and get `"MANUAL"`.

Update `LeadNoteResponse` to include `source` so the frontend can show a "MOM" badge on relevant notes.

#### Task 3.8 — Lead consent fields

Update `CreateLeadRequest` DTO:

```java
Boolean consentGiven;    // optional; defaults to false
String consentChannel;   // optional; WEB_FORM | IMPORT | MANUAL | API
```

Update `LeadService.create()`:

```java
if (Boolean.TRUE.equals(request.consentGiven()) && lead.getConsentTimestamp() == null) {
    lead.setConsentTimestamp(Instant.now());
}
```

Update `LeadResponse` to include `consentGiven`, `consentTimestamp`, `consentChannel`.

---

### Day 7 — DPDPA Erasure + Speed AI Audit Endpoint

#### Task 3.9 — Hard delete endpoint

```java
@DeleteMapping("/api/v1/leads/{id}/erase")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public ResponseEntity<ErasureResponse> eraseLeadPii(@PathVariable UUID id) {
    Instant scheduledFor = leadService.requestErasure(id);
    return ResponseEntity.accepted().body(new ErasureResponse(scheduledFor));
}
```

`LeadService.requestErasure()`:

1. Verify lead exists.
2. Set `deletionRequestedAt = NOW()`, `deletedAt = NOW()`.
3. Anonymize PII immediately: `fullName = "[DELETED]"`, `phone = null`, `email = null`.
4. Return `NOW() + 30 days` as `scheduledFor`.

Scheduled hard delete job:

```java
@Scheduled(cron = "0 0 3 * * *")  // 3 AM daily
@Transactional
public void hardDeleteErasedLeads() {
    List<UUID> toDelete = leadRepository.findAllByDeletionRequestedAtBefore(
        Instant.now().minus(30, ChronoUnit.DAYS)
    );
    toDelete.forEach(leadRepository::deleteById);  // CASCADE handles child records
    log.info("Hard deleted {} leads", toDelete.size());
}
```

#### Task 3.10 — Speed AI audit endpoint

```java
@PostMapping("/api/v1/speed-ai/audit")
public ResponseEntity<Void> recordAudit(
        @RequestBody @Valid SpeedAiAuditRequest request,
        Authentication auth,
        HttpServletRequest httpRequest) {
    speedAiAuditService.record(
        currentUserId(auth),
        request.toolName(),
        request.leadId(),
        request.payload(),
        request.result(),
        httpRequest.getRemoteAddr()
    );
    return ResponseEntity.status(201).build();
}
```

`SpeedAiAuditRequest`:

```java
public record SpeedAiAuditRequest(
    @NotBlank String toolName,
    UUID leadId,            // nullable
    Object payload,
    Object result
) {}
```

---

## Phase 4 — Data Retention Job (Day 8)

**Owner:** Spring Boot engineer

#### Task 4.1 — Anonymization scheduled job (TRD §2.5.4)

```java
@Scheduled(cron = "0 0 2 * * SUN")  // Sunday 2 AM
@Transactional
public void anonymizeStaleTerminalLeads() {
    int count = jdbcTemplate.update("""
        UPDATE leads
        SET full_name = '[Retained]', phone = NULL, email = NULL
        WHERE current_stage IN ('lost', 'junk')
          AND updated_at < NOW() - INTERVAL '2 years'
          AND full_name != '[Retained]'
    """);
    log.info("Anonymized {} stale terminal leads", count);
}
```

Make retention period configurable: `@Value("${dpdpa.retention.years:2}")`.

#### Task 4.2 — Integration test

Seed 3 leads: one `lost` 3 years ago, one `lost` 1 year ago, one `negotiation` 3 years ago. Run job. Assert only the first lead was anonymized.

---

## Phase 5 — JWT httpOnly Cookie Migration (Days 9–10)

**Owner:** Spring Boot engineer + frontend engineer  
**Risk:** HIGH — this is the most disruptive change. Do in a separate branch. Test thoroughly before merging.

### Day 9 — Spring Boot cookie auth

#### Task 5.1 — Set cookies on login/refresh

In `AuthController.login()` and `AuthController.refresh()`:

- Set `access_token` cookie: `httpOnly=true`, `secure=true`, `sameSite=Strict`, `path=/api/v1`, `maxAge=30min`
- Set `refresh_token` cookie: `httpOnly=true`, `secure=true`, `sameSite=Strict`, `path=/api/v1/auth/refresh`, `maxAge=30days`
- Still return `accessToken` in body for this release (backwards compat with localStorage)
- Add `csrfToken` (UUID) to response body — frontend stores in Zustand memory only

#### Task 5.2 — Read JWT from cookie as fallback

In JWT filter: if `Authorization` header is missing, try `access_token` cookie. This lets cookie-auth and header-auth coexist during the migration window.

#### Task 5.3 — CSRF validation

For all mutating requests (POST, PUT, DELETE, PATCH): validate `X-CSRF-Token` header matches the stored CSRF token for that session. Skip for `GET` and for token-based (header) auth.

### Day 10 — Frontend migration

#### Task 5.4 — Update axios client (`src/lib/api/client.ts`)

1. Add `withCredentials: true` to axios defaults.
2. Store CSRF token in Zustand auth store (memory only, never localStorage).
3. Add request interceptor: attach `X-CSRF-Token` header from Zustand on mutating requests.
4. Keep `localStorage.setItem('accessToken', ...)` for now — remove in v3.1 once all users have migrated.

#### Task 5.5 — Speed AI WebSocket JWT

Speed AI WebSocket sends JWT on `auth` message. Since WebSocket doesn't support cookies natively, keep the current `Authorization: Bearer` pattern for the WebSocket connection only.

---

## Phase 6 — nginx Rate Limiting + CORS Hardening (Day 11)

**Owner:** DevOps

#### Task 6.1 — nginx rate limiting

```nginx
limit_req_zone $binary_remote_addr zone=api_ip:10m rate=60r/m;
limit_req_zone $http_x_user_id zone=api_user:10m rate=120r/m;

location /api/v1/ {
    limit_req zone=api_ip burst=20 nodelay;
    limit_req zone=api_user burst=40 nodelay;
    limit_req_status 429;
    add_header Retry-After 60 always;
    proxy_pass http://spring_boot;
}
```

#### Task 6.2 — CORS hardening

Spring Boot `application.yml` (production profile):

```yaml
cors:
  allowed-origins:
    - 'https://app.sritirumalahousing.co.in'
  # Remove localhost from production config
```

Speed AI server production `.env`:

```
ALLOWED_ORIGIN=https://app.sritirumalahousing.co.in
```

#### Task 6.3 — Security headers

Add to nginx:

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "microphone=(self)" always;
```

---

## Phase 7 — MOM Whisper Production Setup (Day 12)

**Owner:** Python/DevOps engineer

#### Task 7.1 — Dockerfile for Speed AI server

```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Pre-download Whisper model at build time (avoids cold-start delay)
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('small.en', compute_type='int8')"

COPY speed_ai_server.py .
EXPOSE 8000
CMD ["uvicorn", "speed_ai_server:app", "--host", "0.0.0.0", "--port", "8000"]
```

#### Task 7.2 — requirements.txt final state

```
fastapi>=0.115
uvicorn[standard]>=0.30
httpx>=0.27
openai>=1.40
edge-tts>=6.1
python-dotenv>=1.0
python-multipart>=0.0.9
faster-whisper>=1.0
python-jose[cryptography]>=3.3
```

---

## Phase 8 — Frontend Wiring for New Endpoints (Day 13)

**Owner:** Frontend engineer  
**These are small additions to wire the new backend endpoints.**

#### Task 8.1 — Wire Speed AI consent to backend

In `speed-copilot.tsx`, update `acceptDisclosure()`:

```tsx
function acceptDisclosure() {
  localStorage.setItem('speed_ai_consent_v1', '1');
  setShowDisclosure(false);
  // Fire-and-forget to backend audit log
  axios
    .post('/api/v1/users/me/speed-ai-consent', { version: 'speed_ai_consent_v1' })
    .catch(() => null);
}
```

#### Task 8.2 — Show MOM source badge in lead timeline

In the lead detail timeline component: if `note.source === 'MOM'`, show a `MOM` badge next to the note. (Find the lead notes display component and add a conditional badge.)

#### Task 8.3 — Show consent status on lead detail

In the lead detail page, add a compliance section (collapsible) showing:

- `consentGiven`: Yes / No
- `consentTimestamp`: formatted date
- `consentChannel`: WEB_FORM / MANUAL / etc.

#### Task 8.4 — Hard delete button in lead detail (SUPER_ADMIN only)

In the lead detail page (admin view), add a "Request erasure" button that calls `DELETE /leads/{id}/erase` and shows the scheduled deletion date.

---

## Phase 9 — QA + Load Testing (Days 14–15)

### Integration test checklist

- [ ] Speed AI: valid JWT → connects, commands work
- [ ] Speed AI: invalid JWT → 4001 close code
- [ ] Speed AI: 31 writes in 60s → rate limit spoken error
- [ ] Speed AI: write audit log populated after each write
- [ ] Portal: `/portal/{projectId}` loads without user auth
- [ ] Portal: `PORTAL_SERVICE` token can read but not write
- [ ] Portal: knowledge JSON with `contactPhone` shows Call button
- [ ] MOM: upload 26 MB file → 413 error shown
- [ ] MOM: valid audio → structured JSON returned
- [ ] MOM note: note attached to lead has `source = 'MOM'`
- [ ] DPDPA: `DELETE /leads/{id}/erase` → lead PII anonymized immediately, `scheduledFor` returned
- [ ] DPDPA: retention job → only leads matching criteria anonymized
- [ ] JWT cookies: `httpOnly` cookie set on login, not readable via `document.cookie`
- [ ] CSRF: mutating request without `X-CSRF-Token` → 403
- [ ] Rate limiting: >60 req/min from same IP → 429

### Load test (k6 or locust)

- 50 concurrent Speed AI WebSocket connections → confirm no race conditions in `_jwt_store`
- 1000 req/min to `/api/v1/leads` → confirm nginx rate limit fires at 60 req/min per IP

---

## Delivery Summary

| Phase                 | Days  | Deliverable                                                   |
| --------------------- | ----- | ------------------------------------------------------------- |
| 0 — Pre-work          | 0     | Confirmed JWT secret, existing tables, scope                  |
| 1 — Speed AI security | 1–2   | JWT verification, rate limiting, audit log                    |
| 2 — DB migrations     | 3     | 7 migrations run on prod DB                                   |
| 3 — Spring Boot APIs  | 4–7   | Knowledge CRUD, portal role, consent, erasure, audit endpoint |
| 4 — Retention job     | 8     | Anonymization scheduler                                       |
| 5 — JWT cookies       | 9–10  | httpOnly cookies, CSRF, frontend update                       |
| 6 — nginx hardening   | 11    | Rate limits, CORS, security headers                           |
| 7 — MOM Whisper       | 12    | Dockerfile, prod model pre-download                           |
| 8 — Frontend wiring   | 13    | Consent API call, MOM badge, erasure button                   |
| 9 — QA                | 14–15 | Full integration + load test checklist                        |
