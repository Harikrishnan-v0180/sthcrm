```markdown
# API Integration Specification: Mapping CRM Endpoints to LLM Tools

This document defines which CRM endpoints will be exposed as tools for the LLM.  
We start with the most valuable ones for founders.

## 1. Tool: `get_leads`
- **CRM Endpoint:** `GET /api/v1/leads`
- **Description:** Retrieve leads with optional filters.
- **Parameters (from OpenAPI):**
  - `status` (string, enum: hot/warm/cold)
  - `date_from` (string, format: date)
  - `date_to` (string, format: date)
- **Response:** List of lead objects (id, name, phone, email, project, status, etc.)
- **LLM Usage:** When user asks "Show hot leads from this week", the LLM calls this with `status=hot` and `date_from` = today - 7 days.

## 2. Tool: `get_tasks`
- **CRM Endpoint:** `GET /api/v1/tasks`
- **Description:** Get tasks for the logged‑in user.
- **Parameters:**
  - `status` (string, enum: pending/completed)
  - `assignee_id` (optional, defaults to current user)
- **Response:** List of tasks (id, title, due_date, project, status).
- **LLM Usage:** "What are my pending tasks?" → `status=pending`.

## 3. Tool: `create_site_visit`
- **CRM Endpoint:** `POST /api/v1/site-visits`
- **Description:** Schedule a site visit for a lead.
- **Parameters (required):**
  - `lead_id` (integer)
  - `date` (string, date)
  - `time` (string, e.g., "10:00")
  - `project` (string, optional)
- **Response:** Confirmation with visit ID.
- **LLM Usage:** "Schedule a site visit for Mr. Sharma tomorrow at 10 AM" – the LLM first searches for the lead (maybe via a separate search tool in future) and then calls this.

## 4. Tool: `get_project_units` (future)
- **CRM Endpoint:** `GET /api/v1/projects/{id}/units`
- **Description:** Fetch available units for a project.
- **Parameters:** `project_id` (integer), `status` (available/sold)
- **LLM Usage:** "How many 3BHK units are available in Palladium?"

## 5. Tool: `get_report` (future)
- **CRM Endpoint:** `GET /api/v1/reports/sales`
- **Description:** Fetch sales aggregates.
- **Parameters:** `period` (daily/weekly/monthly)
- **LLM Usage:** "What were our total bookings this week?"

---

## How to Extend
- For each new endpoint, create a new tool definition with the same structure.
- Update the `tools` array in the backend and the `call_crm_api` function.
- Always test with the LLM to ensure it chooses the correct tool.

---

## Authentication
All API calls use the same `X-API-Key` header or `Authorization: Bearer <JWT>`.  
The backend will refresh the JWT automatically if it expires.