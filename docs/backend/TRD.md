# Backend TRD — STH CRM v3.0

**Technical Requirements Document**  
**Stack:** Spring Boot 3.4 (Java 21) · PostgreSQL · Python 3.11 FastAPI · Next.js 15  
**Date:** June 2026

---

## 1. Speed AI Server (Python FastAPI)

### 1.1 JWT Signature Verification

**Current state:** `_verify_jwt(authorization)` only checks that the header starts with `"Bearer "`. Any fabricated token is accepted.

**Required change:**

```python
# requirements.txt — add:
python-jose[cryptography]>=3.3.0

# speed_ai_server.py
import os
from jose import jwt, JWTError

JWT_SECRET = os.getenv("JWT_SECRET")          # shared secret with Spring Boot
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
# If Spring Boot uses RS256, set JWT_PUBLIC_KEY instead and verify with it

def _verify_jwt(authorization: str | None) -> str:
    """Verify Bearer token. Returns the extracted userId claim."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authorization header required.")
    token = authorization[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id: str | None = payload.get("sub") or payload.get("userId")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token claims.")
        return user_id
    except JWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}") from e
```

**Environment variable to add:**

```
JWT_SECRET=<same secret used by Spring Boot to sign JWTs>
JWT_ALGORITHM=HS256
```

If Spring Boot uses RS256 (asymmetric), set `JWT_PUBLIC_KEY` to the PEM public key instead and use `jwt.decode(token, public_key, algorithms=["RS256"])`.

---

### 1.2 Per-User Rate Limiting (Write Operations)

**Requirement:** Max 30 write operations per user per 60-second window.

**Implementation:** In-memory sliding window per `userId`. No Redis needed at this scale.

```python
import time
from collections import defaultdict, deque

_write_rate: dict[str, deque] = defaultdict(deque)
WRITE_RATE_LIMIT = 30
WRITE_RATE_WINDOW = 60  # seconds

def _check_write_rate(user_id: str) -> None:
    """Raises HTTPException 429 if user exceeds write rate limit."""
    now = time.monotonic()
    dq = _write_rate[user_id]
    # Evict entries older than the window
    while dq and now - dq[0] > WRITE_RATE_WINDOW:
        dq.popleft()
    if len(dq) >= WRITE_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Write rate limit exceeded. Please wait.")
    dq.append(now)
```

Call `_check_write_rate(user_id)` at the top of every write tool function. The `user_id` comes from `_verify_jwt()` return value stored in `_jwt_store` (extend to store `{ws: (token, user_id)}`).

---

### 1.3 Speed AI Audit Log

**Requirement:** Every write tool execution must be logged with full context.

**Implementation:** Append-only JSONL file + optional async send to CRM backend.

```python
import json
from datetime import datetime, timezone
from pathlib import Path

AUDIT_LOG_PATH = Path(os.getenv("AUDIT_LOG_PATH", "/var/log/speed_ai_audit.jsonl"))

def _audit_log(user_id: str, tool_name: str, lead_id: str | None, payload: dict, result: dict) -> None:
    entry = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "userId": user_id,
        "tool": tool_name,
        "leadId": lead_id,
        "payload": payload,
        "result": result,
    }
    try:
        with AUDIT_LOG_PATH.open("a") as f:
            f.write(json.dumps(entry) + "\n")
    except OSError:
        log.warning("Audit log write failed: %s", entry)
```

Call `_audit_log(...)` after every successful write tool execution. Add `"AUDIT_LOG_PATH=/app/logs/speed_ai_audit.jsonl"` to production `.env`.

---

### 1.4 MOM Endpoint — Whisper + LLM

**Already implemented in `speed_ai_server.py`.** The following requirements must be met for production:

- `faster-whisper` must be installed: `pip install faster-whisper`
- Whisper model `small.en` downloaded on first run (≈ 490 MB); use a Docker volume or pre-download in Dockerfile
- `POST /mom/generate` accepts multipart form: `audio: File` OR `transcript: str` (text-only path skips Whisper)
- JWT required via `Authorization: Bearer` header
- Max file size: 25 MB enforced server-side (already done)
- Returns `MomResult` JSON: `{ transcript, summary, key_points, decisions, action_items, follow_up_date }`

**Dockerfile addition:**

```dockerfile
RUN pip install faster-whisper python-multipart
# Pre-download Whisper model at build time to avoid cold-start delay
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('small.en')"
```

---

### 1.5 WebSocket Connection Security

**Current state:** `_jwt_store` maps WebSocket → raw JWT string. The JWT is re-sent every 20 minutes from the frontend.

**Required changes:**

1. Extend `_jwt_store` to `dict[WebSocket, tuple[str, str]]` — store `(token, user_id)` so rate limiting and audit logging can reference `user_id` without re-decoding on every tool call.
2. On WebSocket `auth` message: call `_verify_jwt` and store `(token, user_id)`. If verification fails, send `{ "type": "status", "status": "offline" }` and close the WebSocket.
3. On disconnect: evict `_write_rate[user_id]` entry to prevent memory growth.

```python
# In the WebSocket auth handler:
try:
    user_id = _verify_jwt(f"Bearer {msg['token']}")
    _jwt_store[ws] = (msg['token'], user_id)
except HTTPException:
    await ws.send_json({"type": "status", "status": "offline"})
    await ws.close(code=4001)
    return
```

---

## 2. Spring Boot CRM Backend

### 2.1 Project Knowledge JSON

**Entity:** `ProjectKnowledge` (or use existing `SalesKnowledge` table — check existing schema)

```sql
CREATE TABLE IF NOT EXISTS project_knowledge (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    knowledge_json TEXT,                  -- free-form JSONB stored as TEXT
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_by  UUID REFERENCES users(id)
);
```

**DTO:**

```java
public record ProjectKnowledgeResponse(
    UUID id,
    UUID projectId,
    String knowledgeJson,
    Instant updatedAt,
    String updatedByName
) {}

public record ProjectKnowledgeRequest(
    @NotNull String knowledgeJson   // validated: must be parseable JSON
) {}
```

**Validation:** The controller must validate that `knowledgeJson` is valid JSON before persisting (use `ObjectMapper.readTree()`; reject with 400 if parse fails).

**Endpoints:**

```
GET  /api/v1/projects/{id}/knowledge      → 200 ProjectKnowledgeResponse | 404
PUT  /api/v1/projects/{id}/knowledge      → 200 ProjectKnowledgeResponse
     Roles: SUPER_ADMIN, SALES_HEAD
```

---

### 2.2 Portal Service Account

**Requirement:** A dedicated read-only service account for the customer portal proxy.

**Implementation:**

1. Add role `PORTAL_SERVICE` to the `UserRole` enum.
2. `PORTAL_SERVICE` accounts bypass the `mustChangePassword` flag.
3. JWT for `PORTAL_SERVICE` has TTL = 365 days (configurable via `portal.service.token.ttl`).
4. Spring Security: `PORTAL_SERVICE` can only call:
   - `GET /projects/{id}`
   - `GET /projects/{id}/towers`
   - `GET /projects/{id}/inventory-summary`
   - `GET /projects/{id}/knowledge`
   - `GET /projects/{id}/units`
     All other endpoints return 403.

**Admin CLI to create service token:**

```
POST /api/v1/admin/service-tokens
{ "role": "PORTAL_SERVICE", "description": "Customer portal proxy" }
→ { "token": "eyJ...", "expiresAt": "2027-06-17T..." }
```

This token is stored in `CRM_SERVICE_TOKEN` in the Next.js `.env.local`.

---

### 2.3 Lead Notes — MOM Source Tag

**Existing entity:** `LeadNote { id, leadId, noteText, createdBy, createdAt }`

**Required addition:**

```sql
ALTER TABLE lead_notes ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'MANUAL';
-- Valid values: MANUAL, MOM, SPEED_AI, SYSTEM
```

**DTO update:**

```java
public record LeadNoteRequest(
    @NotBlank String noteText,
    String source          // optional; defaults to "MANUAL" in service layer
) {}
```

Frontend MOM page currently sends `{ noteText: "..." }` — this is backwards-compatible since `source` is optional.

---

### 2.4 Mentor Session Title

**Verify:** `POST /api/v1/mentor/sessions` must accept and persist an optional `title` field.

```java
public record CreateMentorSessionRequest(
    String title   // optional — null means auto-generate from first message
) {}
```

The frontend sends `title = scenario_label` (e.g., "Cold Call") when starting a role-play scenario, and `title = null` for free-form chats. If `title` is null, the backend auto-generates from the first assistant message (existing behavior).

---

### 2.5 DPDPA Compliance

#### 2.5.1 Consent Fields on Lead

```sql
ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS consent_given      BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS consent_timestamp  TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_channel    VARCHAR(50);
-- consent_channel: WEB_FORM | IMPORT | MANUAL | API
```

**DTO addition:**

```java
// In CreateLeadRequest and LeadResponse:
Boolean consentGiven;
Instant consentTimestamp;
String consentChannel;
```

**Service layer rule:** If `consentGiven = true` and `consentTimestamp` is null, set `consentTimestamp = Instant.now()` automatically.

#### 2.5.2 Speed AI Consent Log

```sql
CREATE TABLE IF NOT EXISTS speed_ai_consent_log (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id),
    consent_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version      VARCHAR(50) NOT NULL DEFAULT 'speed_ai_consent_v1',
    ip_address   INET,
    user_agent   TEXT
);
```

**Endpoint:**

```
POST /api/v1/users/me/speed-ai-consent
{ "version": "speed_ai_consent_v1" }
→ 200 { "recorded": true }
```

Frontend calls this once when the user clicks "Got it, continue" on the Speed AI disclosure modal. Currently, consent is only stored in `localStorage` on the client — this endpoint persists it server-side for audit purposes.

#### 2.5.3 Right to Erasure (Hard Delete)

```
DELETE /api/v1/leads/{id}/erase
Roles: SUPER_ADMIN only
```

**Behaviour:**

1. Soft-delete the lead immediately (sets `deletedAt = NOW()`, `deletionRequestedAt = NOW()`).
2. Schedule hard delete within 30 days: a `@Scheduled` job runs daily and hard-deletes all leads where `deletionRequestedAt < NOW() - 30 days`.
3. Hard delete cascades: removes all `LeadNotes`, `LeadStageHistory`, `LeadAssignmentHistory`, `LeadScore`, `Tasks`, `SiteVisits`, `CallLogs`, `WhatsAppMessages`, `Emails` for that lead.
4. Anonymize `Lead` row: replace `fullName`, `phone`, `email` with `[DELETED]` at hard-delete time.
5. Returns `202 Accepted` with `{ "scheduledFor": "2026-07-18T..." }`.

```sql
ALTER TABLE leads
    ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_at            TIMESTAMPTZ;

-- Scheduled job query:
DELETE FROM leads
WHERE deletion_requested_at < NOW() - INTERVAL '30 days'
AND deleted_at IS NOT NULL;
```

#### 2.5.4 Data Retention Job

Leads in terminal stage (`lost`, `junk`) older than 2 years must be anonymized.

```java
@Scheduled(cron = "0 0 2 * * SUN")   // every Sunday at 2 AM
public void anonymizeStaleTerminalLeads() {
    // Anonymize: fullName → "[Retained]", phone → null, email → null
    // Keep all other fields for analytics (stage history, scores, source)
    jdbcTemplate.update("""
        UPDATE leads
        SET full_name = '[Retained]', phone = NULL, email = NULL
        WHERE current_stage IN ('lost', 'junk')
          AND updated_at < NOW() - INTERVAL '2 years'
          AND full_name != '[Retained]'
    """);
}
```

---

### 2.6 Speed AI Audit Log (CRM Side)

Even though the FastAPI server logs writes locally, the CRM backend must also record them for tamper-proof audit.

```sql
CREATE TABLE IF NOT EXISTS speed_ai_audit (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    occurred_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id      UUID NOT NULL REFERENCES users(id),
    tool_name    VARCHAR(100) NOT NULL,
    lead_id      UUID REFERENCES leads(id) ON DELETE SET NULL,
    payload      JSONB,
    result       JSONB,
    ip_address   INET
);
CREATE INDEX ON speed_ai_audit (user_id, occurred_at DESC);
CREATE INDEX ON speed_ai_audit (lead_id) WHERE lead_id IS NOT NULL;
```

**Endpoint called by Speed AI server after each write:**

```
POST /api/v1/speed-ai/audit
Authorization: Bearer <user JWT>
{
  "toolName": "move_lead_stage",
  "leadId": "uuid",
  "payload": { "stage": "negotiation" },
  "result": { "success": true, "currentStage": "negotiation" }
}
→ 201
```

The Speed AI server calls this endpoint after every successful write tool execution (fire-and-forget with `asyncio.create_task`).

---

### 2.7 JWT → httpOnly Cookie Migration

**Current state:** `accessToken` + `refreshToken` stored in `localStorage`. XSS can steal them.

**Target state:** Tokens in `httpOnly; Secure; SameSite=Strict` cookies. CSRF token in response header.

**Spring Boot changes:**

```java
// AuthController.login() response:
ResponseCookie accessCookie = ResponseCookie.from("access_token", accessToken)
    .httpOnly(true).secure(true).sameSite("Strict")
    .path("/api/v1").maxAge(Duration.ofMinutes(30))
    .build();

ResponseCookie refreshCookie = ResponseCookie.from("refresh_token", refreshToken)
    .httpOnly(true).secure(true).sameSite("Strict")
    .path("/api/v1/auth/refresh").maxAge(Duration.ofDays(30))
    .build();

response.addHeader(HttpHeaders.SET_COOKIE, accessCookie.toString());
response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie.toString());

// Also return CSRF token in response body for the frontend to store in memory:
return ResponseEntity.ok(new LoginResponse(csrfToken, user));
```

**Spring Security filter:** Read JWT from cookie if `Authorization` header is absent:

```java
String token = request.getHeader("Authorization");
if (token == null) {
    Cookie[] cookies = request.getCookies();
    if (cookies != null) {
        token = Arrays.stream(cookies)
            .filter(c -> "access_token".equals(c.getName()))
            .map(c -> "Bearer " + c.getValue())
            .findFirst().orElse(null);
    }
}
```

**Next.js middleware changes:**

- Remove `localStorage.getItem('accessToken')` from axios interceptor
- Store CSRF token in memory (Zustand, not localStorage)
- Send `X-CSRF-Token` header on all mutating requests
- `credentials: 'include'` on all fetch/axios calls

**Migration strategy:** Support both cookie and header auth simultaneously for 1 release cycle. Remove header auth in v3.1.

---

### 2.8 API Rate Limiting

**Technology:** Spring Boot + Bucket4j (in-memory) or nginx rate limiting.

**Recommended:** nginx upstream rate limiting — no code change to Spring Boot.

```nginx
# nginx.conf
limit_req_zone $binary_remote_addr zone=api_ip:10m rate=60r/m;
limit_req_zone $http_authorization zone=api_user:10m rate=120r/m;

location /api/v1/ {
    limit_req zone=api_ip burst=20 nodelay;
    limit_req zone=api_user burst=40 nodelay;
    limit_req_status 429;
    proxy_pass http://spring_boot;
}
```

**Speed AI write-specific rate limit** (in Python server, not nginx — already specified in §1.2).

---

## 3. Database Migration Order

Run migrations in this exact order (each is a separate Flyway/Liquibase script):

```
V3.1__add_project_knowledge.sql
V3.2__add_lead_note_source.sql
V3.3__add_lead_consent_fields.sql
V3.4__add_lead_deletion_fields.sql
V3.5__add_speed_ai_consent_log.sql
V3.6__add_speed_ai_audit.sql
V3.7__add_portal_service_role.sql
```

All migrations are `ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS` — zero downtime, safe to run on live DB.

---

## 4. Environment Variables Summary

### Speed AI Server additions

| Variable           | Required | Description                                                             |
| ------------------ | -------- | ----------------------------------------------------------------------- |
| `JWT_SECRET`       | Yes      | Shared HMAC secret with Spring Boot (or use `JWT_PUBLIC_KEY` for RS256) |
| `JWT_ALGORITHM`    | No       | Default: `HS256`                                                        |
| `AUDIT_LOG_PATH`   | No       | Default: `/var/log/speed_ai_audit.jsonl`                                |
| `WRITE_RATE_LIMIT` | No       | Default: `30` writes/user/minute                                        |

### Spring Boot additions

| Variable                   | Required | Description                                                  |
| -------------------------- | -------- | ------------------------------------------------------------ |
| `portal.service.token.ttl` | No       | Service token TTL in days. Default: `365`                    |
| `dpdpa.retention.years`    | No       | Terminal lead retention before anonymization. Default: `2`   |
| `dpdpa.erasure.days`       | No       | Days before hard delete after erasure request. Default: `30` |

### Next.js additions

| Variable            | Required   | Description                             |
| ------------------- | ---------- | --------------------------------------- |
| `CRM_SERVICE_TOKEN` | Yes (prod) | Portal service account JWT              |
| `CRM_API_URL`       | Yes (prod) | Spring Boot base URL (server-side only) |
