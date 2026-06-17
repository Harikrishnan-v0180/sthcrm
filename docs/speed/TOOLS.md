# Speed AI — CRM Tools Reference

Speed has 8 tools the LLM can call. This document covers what each tool does, what backend endpoint it calls, when the LLM uses it, and how to add new ones.

---

## How tools work

When the founder asks a business question, `qwen2.5:3b` receives both the question and the list of tool definitions. It decides which tool (if any) to call, Speed executes the real API call using the founder's JWT, the result comes back as JSON, and the LLM synthesises a natural spoken response from that data.

For general questions (math, advice, world knowledge), no tool is called — the LLM answers directly.

---

## Tool index

| # | Name | Backend endpoint | Trigger phrases |
|---|---|---|---|
| 1 | `get_daily_brief` | `GET /dashboard/executive` | "daily brief", "quick summary", "how are we doing today" |
| 2 | `get_pipeline_funnel` | `GET /pipeline/kanban` | "pipeline breakdown", "how many leads in each stage", "funnel" |
| 3 | `get_pipeline_velocity` | `GET /pipeline/velocity` | "how fast are leads moving", "velocity", "average time per stage" |
| 4 | `get_team_performance` | `GET /dashboard/manager` | "team performance", "agent activity", "who's closing" |
| 5 | `search_leads` | `GET /leads?q={query}&size=5` | "find lead", "search for [name/phone]", "what's the status of [name]" |
| 6 | `get_overdue_tasks` | `GET /tasks?status=overdue&size=10` | "overdue tasks", "what's past due", "follow-ups I've missed" |
| 7 | `get_visits_today` | `GET /site-visits?dateFrom=today&dateTo=today&size=20` | "visits today", "who's coming for a site visit", "today's schedule" |
| 8 | `navigate_to` | WebSocket `ui_command` | "open", "go to", "show me", "take me to" |

---

## Tool details

### 1. `get_daily_brief`

**What it returns**: The executive dashboard snapshot — total active leads in pipeline, site visits today, bookings this month, team conversion rate.

**Backend call**: `GET /api/v1/dashboard/executive`
Falls back to `/dashboard/manager` automatically if the role doesn't have executive access (403).

**Example queries**:
- *"Hey Speed, what's my daily brief?"*
- *"How are we doing today?"*
- *"Quick numbers."*

**Example spoken response**:
> "Your pipeline has 98 active leads, no visits today, and zero bookings this month so far."

---

### 2. `get_pipeline_funnel`

**What it returns**: A Kanban-stage breakdown of lead counts — how many leads are in Fresh, Contacted, Qualified, Site Visit Scheduled, Site Visited, Negotiation, Booking, Booked, Lost, Junk.

**Backend call**: `GET /api/v1/pipeline/kanban`

**Example queries**:
- *"How many leads are in negotiation?"*
- *"Break down my pipeline."*
- *"How many fresh leads do we have?"*

**Example spoken response**:
> "You have 72 fresh leads, 7 contacted, and 5 in negotiation. Booking is empty."

---

### 3. `get_pipeline_velocity`

**What it returns**: Average days leads spend in each stage, and overall pipeline velocity metrics.

**Backend call**: `GET /api/v1/pipeline/velocity`

**Example queries**:
- *"How fast are leads moving through the pipeline?"*
- *"What's the average time from fresh to booked?"*

---

### 4. `get_team_performance`

**What it returns**: Manager dashboard data — per-agent call counts, task completion rates, conversion metrics, and team KPIs.

**Backend call**: `GET /api/v1/dashboard/manager`

**Example queries**:
- *"How is the team performing this week?"*
- *"Who's making the most calls?"*
- *"Give me the team stats."*

---

### 5. `search_leads`

**What it returns**: Up to 5 leads matching the search query — name, phone, current stage, assigned executive, and last activity.

**Backend call**: `GET /api/v1/leads?q={query}&size=5`

**Parameters**:
| Param | Type | Description |
|---|---|---|
| `query` | string | Name, phone number, or any keyword. Passed as-is to the backend full-text search. |

**Example queries**:
- *"Find the lead for Ramesh Kumar."*
- *"What stage is 9876543210 at?"*
- *"Search for leads from MagicBricks."*

---

### 6. `get_overdue_tasks`

**What it returns**: Combined overdue count and list of the 10 most overdue tasks — lead name, task type, due date, assigned executive.

**Backend calls**:
1. `GET /api/v1/tasks/overdue-count` → total count
2. `GET /api/v1/tasks?status=overdue&size=10` → task details

**Example queries**:
- *"How many overdue tasks do we have?"*
- *"What's past due today?"*
- *"What follow-ups have been missed?"*

**Example spoken response**:
> "You have 7 overdue tasks. The oldest is a callback for Ramesh Kumar, 3 days past due, assigned to Priya."

---

### 7. `get_visits_today`

**What it returns**: All site visits scheduled for today — lead name, project, scheduled time, executive, and current status.

**Backend call**: `GET /api/v1/site-visits?dateFrom={today}&dateTo={today}&size=20`
`today` is the ISO date of the current day in IST.

**Example queries**:
- *"Do we have any visits today?"*
- *"Who's coming for site visits?"*
- *"What's on the visit schedule today?"*

**Example spoken response**:
> "You have 3 site visits today. First one is at 11am at Tirumala Heights with Arjun handling it."

---

### 8. `navigate_to`

**What it does**: Sends a `ui_command` over WebSocket to the browser. The `SpeedCopilot` component calls `router.push(target)` after a 700ms delay (so Speed can finish its first sentence before the page changes).

**This tool never calls the backend.** It only triggers a browser navigation.

**Parameters**:
| Param | Type | Valid values |
|---|---|---|
| `target` | string | `/dashboard`, `/pipeline`, `/leads`, `/visits`, `/tasks`, `/calls`, `/whatsapp`, `/reports`, `/leaderboard`, `/war-room`, `/channel-partners` |

**Example queries**:
- *"Open the war room."* → navigates to `/war-room`
- *"Take me to the pipeline."* → navigates to `/pipeline`
- *"Show me the leaderboard."* → navigates to `/leaderboard`

---

## Adding a new tool

### 1. Write the async tool function in `speed_ai_server.py`

```python
async def tool_get_bookings_this_month() -> str:
    token = _first_jwt()
    if not token:
        return json.dumps({"error": "not authenticated"})
    try:
        data = await _crm_get("/reports/bookings?period=month", token)
        return json.dumps(data)
    except Exception as e:
        return json.dumps({"error": str(e)})
```

Rules:
- Always async
- Always check `_first_jwt()` first
- Return JSON string — the LLM receives this as a string, not a dict
- Catch all exceptions and return `{"error": "..."}` — never raise

### 2. Register it in `TOOL_REGISTRY`

```python
TOOL_REGISTRY = {
    ...
    "get_bookings_this_month": tool_get_bookings_this_month,
}
```

### 3. Add the tool definition to `CRM_TOOLS`

```python
{
    "type": "function",
    "function": {
        "name": "get_bookings_this_month",
        "description": "Get the total number of bookings confirmed this calendar month.",
        # No parameters needed for this one
    },
},
```

The `description` is what the LLM reads to decide when to call the tool. Write it in plain English, describing when a human would naturally ask for this data. Be specific — vague descriptions cause the LLM to call the wrong tool.

### 4. Restart the sidecar

No other changes needed. The tool is immediately available.

---

## Tool constraints (by design)

**All tools are read-only.** Speed can only call `GET` endpoints. This is intentional — voice commands are ambiguous, and a misheard command should never write, move, or delete data. If you ever need a write tool, add a verbal confirmation step in the system prompt and get explicit sign-off from Tharun before adding it.
