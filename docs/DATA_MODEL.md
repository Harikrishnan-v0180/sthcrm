# Data model

The TypeScript types in `src/lib/api/types.ts` mirror the backend's Java DTOs. This doc walks through the key entities and how they connect.

## Core entities

```
Tenant
  └── Users (with Role + Team membership)
       └── Leads (assigned to a User, owned by a Team)
            ├── LeadNotes
            ├── LeadStageHistory
            ├── LeadAssignmentHistory
            ├── LeadScore (history of scores over time)
            ├── Tasks (forced next action chain)
            ├── SiteVisits
            ├── CallLogs
            │     └── CallTranscript
            │           └── CallAiAnalysis
            ├── WhatsAppMessages
            └── Emails

Project
  ├── Towers (optional grouping inside a project)
  ├── Units (BookMyShow-style inventory grid)
  │     └── UnitStatusHistory
  └── SalesKnowledge (free-form JSONB — the project Q&A the mentor reads)

ChannelPartner
  ├── CPCommissionStructure (per-CP + per-project pricing rules)
  └── CPCommission (accrued on each booked lead)

Lead.channelPartnerId → ChannelPartner.id    (lead → its CP, if any)
Lead.projectId → Project.id                  (lead interested in this project)
```

## Lead lifecycle (the workhorse entity)

A `Lead` is the central record everything else hangs off. Its `currentStage` drives the Kanban board and most workflow:

```
fresh
  ↓
contacted              (first outbound touch happened)
  ↓
qualified              (lead is real, budget + intent confirmed)
  ↓
site_visit_scheduled   (visit on the calendar)
  ↓
site_visited           (visit happened, executive logged outcome)
  ↓
negotiation            (price/terms discussion in progress)
  ↓
booking                (paperwork in flight)
  ↓
booked                 (final — booking confirmed, CP commission accrues)

Terminal off-ramps from any stage:
  → lost  (with required reason)
  → junk  (with required reason — usually data quality)
```

Stage transitions are NOT arbitrary — `PipelineService.moveStage()` validates them. Most automation triggers (workflow rules, notifications, scoring events) listen for stage changes.

## RBAC roles

`UserRole` enum (in `src/lib/api/types.ts`):

| Role | Visibility | Can do |
|---|---|---|
| `SUPER_ADMIN` | Everything tenant-wide | Everything including user management, tenant settings, hard delete via data-erasure workflow |
| `SALES_HEAD` | Everything tenant-wide | Same as super admin minus tenant config |
| `SALES_MANAGER` | All leads on their assigned projects | Move stages, assign leads, manage their projects' units + visits + CPs |
| `TEAM_LEAD` | All leads in their team | Reassign within team, see team dashboard |
| `SALES_EXECUTIVE` | Leads assigned to them + unassigned | Update their leads, log visits/calls/whatsapp, mark tasks done |
| `TELE_CALLER` | Leads assigned to them + unassigned | Same as exec, but typically office-based (no visit logging) |
| `CP_MANAGER` | All channel partners + CP-attributed leads | CP onboarding, commission structures + payouts |
| `AUDITOR` | Read-only, everything | Pull reports, no writes |

The `UserRoleX` extension on the type defines convenience predicates: `.isManager`, `.isAdmin`, `.canAccessChannelPartners`, `.canAccessReports`. The mobile app uses these for UI gating; the web sidebar uses them to filter the nav list.

Backend enforces these on every endpoint via `extractRole()` + `verifyAccess()`. RBAC is **not** UI-only — the API rejects unauthorized requests with 403 regardless of what the client sends.

## Soft delete + archive

Most business entities have two "removal" semantics:

| | When | Reversible? |
|---|---|---|
| `archived_at` (TIMESTAMP) | User says "I'm done with this but keep it around" — collapsed under "Archived" tab | Yes — `unarchive` endpoint |
| `deleted_at` (TIMESTAMP) | DPDP data-erasure request OR test-data cleanup | Technically reversible by clearing the field, but treat as permanent |

Default queries filter `WHERE deleted_at IS NULL`. Most list endpoints accept `?archivedOnly=true` to flip into the archived view.

## Audit log

Every state change of a business entity writes to `audit_log` (single tenant-aware table):

```ts
{
  id: UUID,
  tenantId: UUID,
  entityType: string,    // "Lead", "Task", "Unit", "Booking", ...
  entityId: UUID,
  action: string,        // "CREATE", "UPDATE", "DELETE", "STAGE_CHANGE", ...
  actorUserId: UUID,
  beforeJson: string,    // JSON snapshot, nullable for CREATE
  afterJson: string,     // JSON snapshot, nullable for DELETE
  timestamp: ISO string,
  ipAddress: string,
  userAgent: string,
}
```

This drives the **lead timeline** view + satisfies RERA's 5-year retention requirement. As a frontend dev, you typically read this via the per-entity timeline endpoints (`GET /leads/{id}/timeline`) rather than `audit_log` directly.

## Multi-tenancy invariant

**Every table holding business data has a `tenant_id` column.** Postgres RLS (V42/V43 migrations) enforces `tenant_id = app_current_tenant()` on every query. From the frontend's perspective:

- You authenticate as a user → JWT carries their `tenant_id` claim
- Backend sets `TenantContextHolder` on the request thread
- `TenantAwareDataSource` pushes that into Postgres `app.current_tenant` GUC on every connection
- RLS policies match the GUC → query returns only that tenant's rows

If you somehow guess a UUID from another tenant, the API returns 404 — same as a non-existent record. There's no way to cross-tenant from the frontend.

## ID formats

- **Internal IDs**: UUID v4 (`a8c4f9b3-...`). Stored as `uuid` columns. JSON-serialized as strings.
- **User-visible IDs**: `LEAD-2026-00001`, `BOOK-2026-00045`, `VISIT-2026-00120` — generated by `LeadDisplayIdService` etc., shown in UI + URLs. Don't confuse the two.

## Money

INR, stored as Long (integer rupees today; some early columns assume paise — check the column comment if unsure). Display in compact format:

- < ₹1 lakh → `₹X,XXX`
- ₹1 lakh+ → `₹X.X L`
- ₹1 crore+ → `₹X.XX Cr`

Mobile has a `Money.inrCompact()` helper; the web has equivalents inline in display components.

## Phone numbers

Stored E.164 (`+919876543210`). Display chunked (`+91 98765-43210`). `LeadService.normalizePhone()` on the backend handles input from form fields and webhooks — bare 10-digit, with-country-code, with-leading-zero, dashes, spaces all collapse to the same E.164 string. Phone hash (SHA-256) is the dedup primitive.

## Timestamps

Stored UTC (`TIMESTAMPTZ`). Display IST (`Asia/Kolkata`). Frontend uses the user's local timezone for display when it's IST anyway, but should normalize via `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'` for consistency in cases like dashboards spanning IST midnight.

## Tags

Lead, project, and a few other entities support free-form string tags (`Set<String>` on the entity, `lead_tags` join table on the DB). UI is autocomplete-style — past tags suggested but new ones can be created inline.
