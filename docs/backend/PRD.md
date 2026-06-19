# Backend PRD — STH CRM v3.0

**Product:** Sri Tirumala Housing CRM  
**Version:** 3.0 (Speed AI + Customer Portal + Compliance)  
**Author:** Engineering  
**Date:** June 2026  
**Status:** Ready for implementation

---

## 1. Overview

This document defines the product requirements for all backend work needed to support the frontend features already built and deployed in CRM v3.0. The frontend is production-ready; this PRD covers the server-side contracts, security posture, and compliance obligations that must be fulfilled before the product can be considered complete.

---

## 2. Feature Areas

### 2.1 Speed AI — Agentic CRM Voice Assistant

**What it does today (frontend complete):**

- Wake-word activation ("Hey Speed") → Chrome Web Speech API → WebSocket to Python FastAPI sidecar
- 21 tools: read (pipeline, leads, tasks, visits, war room), write (move stage, create task, schedule visit, add note, assign lead), download (6 report CSVs), navigate (any CRM page or lead detail)
- Dual-model routing: `llama-3.1-8b-instant` for navigation/simple, `llama-3.3-70b-versatile` for data/write
- Edge-TTS streaming audio response (15KB chunks) + canvas floating card

**What backend must provide:**

1. **JWT validation on the WebSocket** — the FastAPI sidecar currently only checks that a Bearer token is present. It must verify the token's signature using the same secret/JWKS as Spring Boot so an attacker cannot pass a fabricated token to execute write operations.
2. **Per-user rate limiting** — Speed AI write tools (stage moves, task creation, etc.) must be rate-limited to prevent accidental voice loops from spamming the CRM. Limit: 30 write operations per user per minute.
3. **Audit log for all write operations** — every call to `tool_move_lead_stage`, `tool_create_task`, `tool_create_site_visit`, `tool_add_lead_note`, `tool_assign_lead`, `tool_complete_task` must be logged with `(timestamp, userId, toolName, leadId, payload, result)`.
4. **MOM endpoint with Whisper** — `POST /mom/generate` on the Speed AI server must handle audio upload (≤25 MB) and return structured JSON (summary, key points, decisions, action items). Frontend is already wired.

### 2.2 Customer Portal

**What it does today (frontend complete):**

- Public Next.js route `/portal/[projectId]` — no authentication required
- Shows project overview, 360° panorama, gallery, drone image, unit type cards, amenities, contact CTA
- Server-side Next.js proxy `/api/portal/[projectId]` uses `CRM_SERVICE_TOKEN` (never sent to browser)
- Contact phone/WhatsApp sourced from `knowledge.knowledgeJson`

**What backend must provide:**

1. **`GET /projects/{id}/knowledge` endpoint** — returns `{ id, projectId, knowledgeJson: string }`. The `knowledgeJson` field is free-form JSON string stored as JSONB (or TEXT). The portal reads: `amenities`, `highlights`, `gallery`, `panoramas`, `droneImageUrl`, `videoUrl`, `portalDescription`, `contactPhone`, `contactWhatsApp`.
2. **`PUT /projects/{id}/knowledge` endpoint** — admin-only write to update the knowledge blob. Used by the admin project edit page.
3. **Service token** — a dedicated read-only `PORTAL_SERVICE` role account whose JWT never expires (or has a very long TTL, e.g., 1 year). This token is stored as `CRM_SERVICE_TOKEN` in the Next.js `.env`. It must only be able to call: `GET /projects/*`, `GET /projects/*/towers`, `GET /projects/*/inventory-summary`, `GET /projects/*/knowledge`, `GET /projects/*/units`.
4. **Public inventory summary** — `GET /projects/{id}/inventory-summary` must be accessible with the service token and return `{ totalUnits, countByStatus: { available, booked, reserved, ... } }`.

### 2.3 Meeting Notes (MOM Generator)

**What it does today (frontend complete):**

- Record audio in browser or upload file → send to `POST /mom/generate` on Speed AI server
- Whisper transcribes → `llama-3.1-8b-instant` extracts structured MOM JSON
- Attach MOM as note to any lead via `POST /leads/{id}/notes`

**What backend must provide:**

1. **`POST /leads/{id}/notes` to accept plain text** — the Spring Boot endpoint must accept `{ "noteText": "..." }` and store it as a `LeadNote`. Frontend already sends this shape; verify it is implemented.
2. **MOM note type tag** — optionally add a `source: "MOM"` field to `LeadNote` so MOM notes are visually distinct in the lead timeline.

### 2.4 Mentor AI — Role-Play Scenario Selector

**What it does today (frontend complete):**

- 4 scenario cards: Cold Call, Price Negotiation, Site Visit Pitch, Objection Handling
- `createSession(title?)` creates session with scenario label as title
- Hidden `scenarioPrimer` prepended to every history payload — LLM maintains role throughout

**What backend must provide:**

1. **`POST /mentor/sessions` accepts optional `title` field** — already implemented per `src/lib/api/client.ts:933`. Verify the Spring Boot controller accepts and persists the title.
2. No new endpoints required.

### 2.5 DPDPA 2023 Compliance (India Data Protection)

India's Digital Personal Data Protection Act 2023 requires:

1. **Consent at data collection** — when a lead is created (via form, import, or manually), the system must record `consentGiven: boolean` and `consentTimestamp: ISO8601`. This is displayed in the lead's compliance tab.
2. **Right to erasure** — any lead marked for deletion must be hard-deleted (not soft-deleted) within 30 days of request. A `DELETE /leads/{id}/erase` endpoint initiates this.
3. **Data retention** — leads in terminal states (`lost`, `junk`) older than 2 years must be anonymized or deleted by a scheduled background job.
4. **Data processing notice** — Speed AI shows the user a one-time disclosure (already in frontend). Backend logs when each user accepted (`userId`, `timestamp`, `version: "speed_ai_consent_v1"`).

### 2.6 Security Hardening

1. **JWT storage** — access tokens currently stored in `localStorage`, making them vulnerable to XSS. Migration path: move to `httpOnly` cookie + CSRF token. This requires Spring Boot auth endpoint changes + Next.js middleware changes.
2. **API rate limiting** — all `/api/v1` endpoints (not just Speed AI) should be rate-limited by IP and by authenticated user to prevent scraping and brute force.
3. **CORS** — production CORS must lock `allow_origins` to only `https://app.sritirumalahousing.co.in` (not `localhost`).

---

## 3. Non-Goals (out of scope for v3.0)

- WhatsApp/email sending by voice
- Creating a new lead by voice (requires multi-turn form filling)
- Proactive Speed AI alerts (unprompted notifications)
- Multilingual STT (Tamil/Telugu)
- CP commission portal

---

## 4. Success Criteria

| Feature                 | Criterion                                                       |
| ----------------------- | --------------------------------------------------------------- |
| Speed AI JWT validation | Fabricated Bearer token rejected with 403 from the WebSocket    |
| Speed AI rate limiting  | 31st write op in 60s returns spoken error, not silent execution |
| Speed AI audit log      | Every write tool call appears in audit table within 1s          |
| Customer Portal         | `/portal/{projectId}` loads in < 3s with no Spring Boot auth    |
| Knowledge JSON          | Admin can update `contactPhone` and see it reflected on portal  |
| MOM lead note           | Attached MOM appears in lead timeline with source="MOM" tag     |
| DPDPA consent           | Newly created lead has `consentGiven` field persisted           |
| Hard delete             | `DELETE /leads/{id}/erase` removes all PII within 30 days       |
| JWT httpOnly            | XSS cannot extract token from `document.cookie`                 |
