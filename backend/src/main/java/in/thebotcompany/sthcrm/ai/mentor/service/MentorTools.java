package in.thebotcompany.sthcrm.ai.mentor.service;

import in.thebotcompany.sthcrm.ai.analysis.service.AnalysisService;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryRequest;
import in.thebotcompany.sthcrm.ai.kb.service.KbService;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.service.UserService;
import in.thebotcompany.sthcrm.cp.entity.CPStatus;
import in.thebotcompany.sthcrm.cp.service.ChannelPartnerService;
import in.thebotcompany.sthcrm.dashboard.service.DashboardService;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import in.thebotcompany.sthcrm.email.service.EmailService;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import in.thebotcompany.sthcrm.gamification.service.LeaderboardService;
import in.thebotcompany.sthcrm.leads.dto.AssignLeadRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadNoteRequest;
import in.thebotcompany.sthcrm.leads.dto.LeadResponse;
import in.thebotcompany.sthcrm.leads.dto.UpdateLeadRequest;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.service.LeadService;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveRequest;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.service.ProjectService;
import in.thebotcompany.sthcrm.projects.service.UnitService;
import in.thebotcompany.sthcrm.sources.service.CampaignService;
import in.thebotcompany.sthcrm.sources.service.SourceService;
import in.thebotcompany.sthcrm.tasks.dto.CompleteTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.CreateTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.RescheduleTaskRequest;
import in.thebotcompany.sthcrm.tasks.dto.SkipTaskRequest;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import in.thebotcompany.sthcrm.tasks.service.TaskService;
import in.thebotcompany.sthcrm.telephony.entity.CallDirection;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import in.thebotcompany.sthcrm.telephony.service.TelephonyService;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import in.thebotcompany.sthcrm.visits.service.SiteVisitService;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import in.thebotcompany.sthcrm.whatsapp.service.WhatsAppService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

/**
 * Tool registry for the AI mentor. Every tool is a thin adapter over an existing service so
 * tenant scoping, role-based access, and audit logging are inherited automatically. There are
 * intentionally no destructive-delete tools — only archive (reversible) write actions.
 */
@Component
public class MentorTools {

  private final LeadService leadService;
  private final TaskService taskService;
  private final SiteVisitService visitService;
  private final ChannelPartnerService cpService;
  private final LeaderboardService leaderboardService;
  private final PipelineService pipelineService;
  private final UserService userService;
  private final TelephonyService telephonyService;
  private final AnalysisService analysisService;
  private final ProjectService projectService;
  private final UnitService unitService;
  private final SourceService sourceService;
  private final CampaignService campaignService;
  private final WhatsAppService whatsappService;
  private final EmailService emailService;
  private final DashboardService dashboardService;
  private final KbService kbService;

  public MentorTools(
      LeadService leadService,
      TaskService taskService,
      SiteVisitService visitService,
      ChannelPartnerService cpService,
      LeaderboardService leaderboardService,
      PipelineService pipelineService,
      UserService userService,
      TelephonyService telephonyService,
      AnalysisService analysisService,
      ProjectService projectService,
      UnitService unitService,
      SourceService sourceService,
      CampaignService campaignService,
      WhatsAppService whatsappService,
      EmailService emailService,
      DashboardService dashboardService,
      KbService kbService) {
    this.leadService = leadService;
    this.taskService = taskService;
    this.visitService = visitService;
    this.cpService = cpService;
    this.leaderboardService = leaderboardService;
    this.pipelineService = pipelineService;
    this.userService = userService;
    this.telephonyService = telephonyService;
    this.analysisService = analysisService;
    this.projectService = projectService;
    this.unitService = unitService;
    this.sourceService = sourceService;
    this.campaignService = campaignService;
    this.whatsappService = whatsappService;
    this.emailService = emailService;
    this.dashboardService = dashboardService;
    this.kbService = kbService;
  }

  // ── Tool catalogue ──────────────────────────────────────────────
  public List<Map<String, Object>> definitions() {
    List<Map<String, Object>> tools = new ArrayList<>();

    // ── READ: Leads ──────────────────────────────────────────────
    tools.add(tool("search_leads",
        "Search leads in the CRM pipeline. Filter by stage, temperature, source, or assignee. "
            + "Use whenever the user asks about prospects, hot leads, or the pipeline.",
        Map.of(
            "stage", stringEnum("Pipeline stage", List.of(
                "fresh","contacted","qualified","site_visit_scheduled","site_visited",
                "negotiation","booking","booked","lost","junk")),
            "temperature", stringEnum("Lead temperature", List.of("hot","warm","cold")),
            "source", stringField("Lead source (e.g. '99acres', 'Walk-in')"),
            "limit", intField("Max results (default 20, max 50)"))));

    tools.add(tool("get_lead_detail",
        "Get a single lead's full record + notes. Use after search_leads to drill into a specific "
            + "prospect's budget, BHK preference, score, and any notes the team has logged.",
        Map.of("lead_id", requiredString("Lead UUID"))));

    tools.add(tool("get_lead_timeline",
        "Get a lead's activity timeline — stage changes, notes, assignments, calls, etc. — "
            + "for the 'what's happened with this lead' question.",
        Map.of("lead_id", requiredString("Lead UUID"))));

    // ── READ: Tasks ──────────────────────────────────────────────
    tools.add(tool("search_tasks",
        "Search tasks/follow-ups. Filter by status, type, or assignee.",
        Map.of(
            "status", stringEnum("Task status", List.of("pending","done","skipped","overdue")),
            "type", stringEnum("Task type", List.of(
                "followup_call","followup_whatsapp","followup_meeting","site_visit","custom")),
            "assignee_user_id", stringField("Filter by assigned user UUID"),
            "limit", intField("Max results (default 20, max 50)"))));

    tools.add(tool("get_my_day",
        "The current user's My Day brief: overdue tasks, tasks due in the next 2 hours, and tasks "
            + "due later today.",
        Map.of()));

    // ── READ: Visits ─────────────────────────────────────────────
    tools.add(tool("search_visits",
        "Search site visits.",
        Map.of(
            "status", stringEnum("Visit status", List.of(
                "scheduled","rescheduled","done","no_show","cancelled","confirmed")),
            "limit", intField("Max results (default 20, max 50)"))));

    // ── READ: Channel Partners ──────────────────────────────────
    tools.add(tool("search_channel_partners",
        "Search channel partners / brokers.",
        Map.of(
            "status", stringEnum("CP status", List.of("active","inactive","blacklisted")),
            "search", stringField("Search by name, company, or phone"),
            "limit", intField("Max results (default 20, max 50)"))));

    // ── READ: Calls ─────────────────────────────────────────────
    tools.add(tool("search_calls",
        "Search call logs. Filter by lead, executive, direction, or status.",
        Map.of(
            "lead_id", stringField("Filter by lead UUID"),
            "executive_user_id", stringField("Filter by executive UUID"),
            "direction", stringEnum("Direction", List.of("inbound","outbound")),
            "status", stringEnum("Status", List.of(
                "initiated","ringing","connected","completed","missed","failed","busy","no_answer")),
            "limit", intField("Max results (default 20, max 50)"))));

    tools.add(tool("get_call_analysis",
        "Get the AI-generated analysis (summary, customer intent, key questions, objections, "
            + "next steps, quality score) for a specific call. Use to answer 'how did the call "
            + "with X go' or 'what should the rep do next'.",
        Map.of("call_id", requiredString("Call UUID"))));

    // ── READ: Inventory ─────────────────────────────────────────
    tools.add(tool("search_projects",
        "Search projects.",
        Map.of(
            "status", stringEnum("Project status", List.of(
                "planning","launched","construction","ready_to_move","completed")),
            "limit", intField("Max results (default 20, max 50)"))));

    tools.add(tool("search_units",
        "Search inventory units in a project. Required: project_id (use search_projects first if "
            + "needed). Filter by tower, status, or floor.",
        Map.of(
            "project_id", requiredString("Project UUID"),
            "tower_id", stringField("Tower UUID (optional)"),
            "status", stringEnum("Unit status", List.of(
                "available","held","booked","registered","cancelled","blocked")),
            "floor", intField("Filter by floor number"),
            "limit", intField("Max results (default 30, max 100)"))));

    // ── READ: Sources & Campaigns ───────────────────────────────
    tools.add(tool("search_sources",
        "List lead sources (99acres, MagicBricks, Facebook, etc.).",
        Map.of("limit", intField("Max results (default 30)"))));

    tools.add(tool("search_campaigns",
        "List marketing campaigns.",
        Map.of("limit", intField("Max results (default 20)"))));

    tools.add(tool("get_campaign_performance",
        "Performance breakdown for a campaign — total leads, conversions, cost per lead.",
        Map.of("campaign_id", requiredString("Campaign UUID"))));

    // ── READ: Communications ─────────────────────────────────────
    tools.add(tool("search_whatsapp",
        "Search WhatsApp messages.",
        Map.of(
            "lead_id", stringField("Lead UUID"),
            "direction", stringEnum("Direction", List.of("inbound","outbound")),
            "status", stringEnum("Status", List.of(
                "queued","sent","delivered","read","failed","received")),
            "limit", intField("Max results (default 20, max 50)"))));

    tools.add(tool("search_emails",
        "Search emails.",
        Map.of(
            "lead_id", stringField("Lead UUID"),
            "status", stringEnum("Status", List.of(
                "queued","sent","delivered","opened","clicked","bounced","failed")),
            "limit", intField("Max results (default 20, max 50)"))));

    // ── READ: Performance / dashboards ──────────────────────────
    tools.add(tool("get_leaderboard",
        "Team rankings for a metric and cycle.",
        Map.of(
            "metric", stringEnum("Metric", List.of(
                "bookings","site_visits","calls_connected","conversion_rate")),
            "cycle", stringEnum("Cycle", List.of("daily","weekly","monthly")))));

    tools.add(tool("get_pipeline_summary",
        "Counts per Kanban stage.",
        Map.of()));

    tools.add(tool("get_pipeline_velocity",
        "Average time spent in each stage + stage-to-stage conversion rate.",
        Map.of()));

    tools.add(tool("get_team_dashboard",
        "Manager-level snapshot: total leads, total bookings this month, conversion by exec, "
            + "stage funnel, source mix. Use for 'how is the team doing this month'.",
        Map.of()));

    tools.add(tool("get_executive_dashboard",
        "Sales executive's personal dashboard: my open leads by stage, my tasks, my upcoming "
            + "visits, my conversion. Defaults to the current user when user_id is omitted.",
        Map.of("user_id", stringField("Executive UUID (defaults to caller)"))));

    // ── READ: People & KB ───────────────────────────────────────
    tools.add(tool("search_users",
        "Search sales staff by name, email, or phone.",
        Map.of(
            "query", stringField("Search query"),
            "role", stringEnum("Role filter", List.of(
                "SUPER_ADMIN","SALES_HEAD","SALES_MANAGER","TEAM_LEAD","SALES_EXECUTIVE",
                "CP_MANAGER","TELE_CALLER","AUDITOR")))));

    tools.add(tool("search_kb",
        "Search the internal knowledge base (project FAQs, pricing docs, sales playbook). "
            + "Returns the LLM-grounded answer with citations.",
        Map.of(
            "question", requiredString("Natural-language question"),
            "project_id", stringField("Scope to a specific project's KB (optional)"))));

    // ── WRITE: Leads ────────────────────────────────────────────
    tools.add(tool("move_lead_stage",
        "Move a lead to a different pipeline stage (Fresh → Contacted → … → Booked, or to Lost/"
            + "Junk). When moving to lost or junk, provide a reason.",
        Map.of(
            "lead_id", requiredString("Lead UUID"),
            "to_stage", requiredStringEnum("Target stage", List.of(
                "fresh","contacted","qualified","site_visit_scheduled","site_visited",
                "negotiation","booking","booked","lost","junk")),
            "reason", stringField("Reason for the move (required when moving to lost/junk)"))));

    tools.add(tool("assign_lead",
        "Re-assign a lead to a different sales user. Use search_users first to get the UUID.",
        Map.of(
            "lead_id", requiredString("Lead UUID"),
            "to_user_id", requiredString("Target user UUID"),
            "reason", stringField("Why the re-assignment"))));

    tools.add(tool("add_lead_note",
        "Append a note to a lead's record (visible in the lead's notes panel and timeline).",
        Map.of(
            "lead_id", requiredString("Lead UUID"),
            "note", requiredString("Note text"))));

    tools.add(tool("update_lead",
        "Update editable lead fields. Pass only fields you want to change.",
        Map.of(
            "lead_id", requiredString("Lead UUID"),
            "temperature", stringEnum("Temperature", List.of("hot","warm","cold")),
            "next_followup_at", stringField("ISO-8601 next follow-up datetime"),
            "budget_min", intField("Budget min (in paise)"),
            "budget_max", intField("Budget max (in paise)"),
            "preferred_bhk", stringField("Preferred BHK (e.g. '3BHK')"))));

    // ── WRITE: Tasks ────────────────────────────────────────────
    tools.add(tool("create_task",
        "Create a follow-up task for a lead. Confirm intent before calling.",
        Map.of(
            "lead_id", requiredString("Lead UUID"),
            "title", requiredString("Short task title"),
            "type", stringEnum("Task type", List.of(
                "followup_call","followup_whatsapp","followup_meeting","site_visit","custom")),
            "scheduled_for", requiredString("ISO-8601 datetime when the task is scheduled"),
            "due_by", requiredString("ISO-8601 datetime deadline"),
            "description", stringField("Optional details"))));

    tools.add(tool("complete_task",
        "Mark a task done. STH workflow requires you to schedule the NEXT follow-up at the same "
            + "time — pass next_task_* fields.",
        Map.of(
            "task_id", requiredString("Task UUID"),
            "completion_notes", requiredString("What was discussed / outcome"),
            "next_task_type", requiredStringEnum("Next task type", List.of(
                "followup_call","followup_whatsapp","followup_meeting","site_visit","custom")),
            "next_scheduled_for", requiredString("ISO-8601 datetime for next task"),
            "next_due_by", requiredString("ISO-8601 deadline for next task"),
            "next_task_title", stringField("Optional title for the next task"))));

    tools.add(tool("reschedule_task",
        "Move a task to a new date/time.",
        Map.of(
            "task_id", requiredString("Task UUID"),
            "new_scheduled_for", requiredString("New ISO-8601 scheduled-for datetime"),
            "new_due_by", requiredString("New ISO-8601 due-by datetime"),
            "reason", stringField("Why it's being rescheduled"))));

    tools.add(tool("skip_task",
        "Skip a task with a mandatory reason.",
        Map.of(
            "task_id", requiredString("Task UUID"),
            "reason", requiredString("Reason for skipping"))));

    // ── WRITE: Archive (reversible — never delete) ──────────────
    tools.add(tool("archive_lead",
        "Archive a lead so it stops appearing in the active pipeline. Use search_leads first; "
            + "confirm with the user before archiving. The mentor cannot delete records.",
        Map.of("lead_id", requiredString("Lead UUID"))));

    tools.add(tool("archive_task",
        "Archive a task. Reversible — never deletes.",
        Map.of("task_id", requiredString("Task UUID"))));

    tools.add(tool("archive_channel_partner",
        "Archive a channel partner.",
        Map.of("channel_partner_id", requiredString("Channel partner UUID"))));

    tools.add(tool("archive_visit",
        "Archive a site visit.",
        Map.of("visit_id", requiredString("Visit UUID"))));

    return tools;
  }

  // ── Dispatch ────────────────────────────────────────────────────

  public Object execute(String name, Map<String, Object> input, UUID currentUserId) {
    return switch (name) {
      case "search_leads" -> searchLeads(input, currentUserId);
      case "get_lead_detail" -> getLeadDetail(input, currentUserId);
      case "get_lead_timeline" -> getLeadTimeline(input, currentUserId);
      case "search_tasks" -> searchTasks(input);
      case "get_my_day" -> getMyDay(currentUserId);
      case "search_visits" -> searchVisits(input);
      case "search_channel_partners" -> searchChannelPartners(input);
      case "search_calls" -> searchCalls(input);
      case "get_call_analysis" -> getCallAnalysis(input);
      case "search_projects" -> searchProjects(input);
      case "search_units" -> searchUnits(input);
      case "search_sources" -> searchSources(input);
      case "search_campaigns" -> searchCampaigns(input);
      case "get_campaign_performance" -> getCampaignPerformance(input);
      case "search_whatsapp" -> searchWhatsapp(input);
      case "search_emails" -> searchEmails(input);
      case "get_leaderboard" -> getLeaderboard(input);
      case "get_pipeline_summary" -> getPipelineSummary();
      case "get_pipeline_velocity" -> getPipelineVelocity();
      case "get_team_dashboard" -> dashboardService.manager(null, null);
      case "get_executive_dashboard" -> getExecutiveDashboard(input, currentUserId);
      case "search_users" -> searchUsers(input);
      case "search_kb" -> searchKb(input, currentUserId);
      case "move_lead_stage" -> moveLeadStage(input, currentUserId);
      case "assign_lead" -> assignLead(input, currentUserId);
      case "add_lead_note" -> addLeadNote(input, currentUserId);
      case "update_lead" -> updateLead(input, currentUserId);
      case "create_task" -> createTask(input, currentUserId);
      case "complete_task" -> completeTask(input, currentUserId);
      case "reschedule_task" -> rescheduleTask(input, currentUserId);
      case "skip_task" -> skipTask(input, currentUserId);
      case "archive_lead" -> archiveLead(input, currentUserId);
      case "archive_task" -> archiveTask(input);
      case "archive_channel_partner" -> archiveChannelPartner(input);
      case "archive_visit" -> archiveVisit(input);
      default -> Map.of("error", "Unknown tool: " + name);
    };
  }

  // ── READ implementations ───────────────────────────────────────

  private Object searchLeads(Map<String, Object> input, UUID userId) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    LeadStage stage = enumOrNull(LeadStage.class, str(input, "stage"));
    LeadTemperature temp = enumOrNull(LeadTemperature.class, str(input, "temperature"));
    String source = str(input, "source");

    var page = leadService.listLeads(
        stage, source, null, null, temp, null, null, false, null, userId,
        PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    for (LeadResponse l : page.getContent()) {
      compact.add(map(
          "id", l.id(), "display_id", l.displayId(), "name", l.fullName(),
          "phone", l.phone(), "stage", l.currentStage(), "temperature", l.temperature(),
          "source", l.source(), "score", l.score(), "next_followup_at", l.nextFollowupAt(),
          "assigned_to_user_id", l.assignedToUserId()));
    }
    return map("total", page.getTotalElements(), "leads", compact);
  }

  private Object getLeadDetail(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    var lead = leadService.getLead(leadId, userId);
    List<Map<String, Object>> notes = new ArrayList<>();
    if (lead.notes() != null) {
      lead.notes().forEach(n -> notes.add(map(
          "id", n.id(), "text", n.noteText(),
          "user_id", n.userId(), "created_at", n.createdAt())));
    }
    return map(
        "id", lead.id(), "display_id", lead.displayId(), "name", lead.fullName(),
        "phone", lead.phone(), "email", lead.email(), "stage", lead.currentStage(),
        "temperature", lead.temperature(), "score", lead.score(),
        "budget_min", lead.budgetMin(), "budget_max", lead.budgetMax(),
        "preferred_bhk", lead.preferredBhk(), "possession_timeline", lead.possessionTimeline(),
        "source", lead.source(), "assigned_to_user_id", lead.assignedToUserId(),
        "channel_partner_id", lead.channelPartnerId(), "last_contacted_at", lead.lastContactedAt(),
        "next_followup_at", lead.nextFollowupAt(), "tags", lead.tags(),
        "lost_reason", lead.lostReason(), "notes", notes);
  }

  private Object getLeadTimeline(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    var entries = leadService.getTimeline(leadId, userId);
    List<Map<String, Object>> compact = new ArrayList<>();
    entries.forEach(e -> compact.add(map(
        "type", e.type(), "timestamp", e.timestamp(),
        "actor_user_id", e.actorUserId(), "description", e.description())));
    return map("lead_id", leadId, "total", compact.size(), "entries", compact);
  }

  private Object searchTasks(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    TaskStatus status = enumOrNull(TaskStatus.class, str(input, "status"));
    TaskType type = enumOrNull(TaskType.class, str(input, "type"));
    UUID assignee = uuidOrNull(str(input, "assignee_user_id"));
    var page = taskService.listTasks(
        null, assignee, type, status, null, null, false, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(t -> compact.add(map(
        "id", t.id(), "title", t.title(), "type", t.type(), "status", t.status(),
        "scheduled_for", t.scheduledFor(), "due_by", t.dueBy(),
        "lead_id", t.leadId(), "lead_name", t.leadName(),
        "assigned_user_name", t.assignedUserName())));
    return map("total", page.getTotalElements(), "tasks", compact);
  }

  private Object getMyDay(UUID userId) {
    var b = taskService.getMyDay(userId);
    return map(
        "overdue_count", b.overdueCount(), "today_count", b.todayCount(),
        "overdue", summariseTasks(b.overdue()),
        "now", summariseTasks(b.now()),
        "later", summariseTasks(b.later()));
  }

  private List<Map<String, Object>> summariseTasks(
      List<in.thebotcompany.sthcrm.tasks.dto.TaskResponse> ts) {
    List<Map<String, Object>> out = new ArrayList<>();
    for (var t : ts) {
      out.add(map("id", t.id(), "title", t.title(), "type", t.type(),
          "due_by", t.dueBy(), "lead_name", t.leadName()));
    }
    return out;
  }

  private Object searchVisits(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    VisitStatus status = enumOrNull(VisitStatus.class, str(input, "status"));
    var page = visitService.listVisits(null, null, status, null, null, false, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(v -> compact.add(map(
        "id", v.id(), "lead_id", v.leadId(), "lead_name", v.leadName(),
        "scheduled_at", v.scheduledAt(), "status", v.status(),
        "project_name", v.projectName(), "executive_name", v.executiveName(),
        "outcome", v.outcome())));
    return map("total", page.getTotalElements(), "visits", compact);
  }

  private Object searchChannelPartners(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    CPStatus status = enumOrNull(CPStatus.class, str(input, "status"));
    String search = str(input, "search");
    var page = cpService.listPartners(status, search, false, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(cp -> compact.add(map(
        "id", cp.id(), "name", cp.name(), "company", cp.companyName(),
        "phone", cp.phone(), "status", cp.status())));
    return map("total", page.getTotalElements(), "channel_partners", compact);
  }

  private Object searchCalls(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    UUID execId = uuidOrNull(str(input, "executive_user_id"));
    CallDirection direction = enumOrNull(CallDirection.class, str(input, "direction"));
    CallStatus status = enumOrNull(CallStatus.class, str(input, "status"));
    var page = telephonyService.listCalls(
        leadId, execId, direction, status, null, null, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(c -> compact.add(map(
        "id", c.id(), "lead_name", c.leadName(), "executive_name", c.executiveName(),
        "direction", c.direction(), "status", c.status(),
        "duration_seconds", c.durationSeconds(),
        "initiated_at", c.initiatedAt(), "disposition", c.disposition())));
    return map("total", page.getTotalElements(), "calls", compact);
  }

  private Object getCallAnalysis(Map<String, Object> input) {
    UUID callId = uuidOrNull(str(input, "call_id"));
    if (callId == null) return map("error", "call_id is required");
    var a = analysisService.getAnalysisByCallId(callId);
    if (a == null) return map("error", "No analysis available for that call");
    return map(
        "call_id", a.callLogId(),
        "summary", a.summaryText(),
        "key_questions", a.keyQuestions(),
        "key_objections", a.keyObjections(),
        "agreed_next_steps", a.agreedNextSteps(),
        "suggested_disposition", a.suggestedDisposition(),
        "suggested_next_action", a.suggestedNextAction(),
        "quality_score", a.qualityScore());
  }

  private Object searchProjects(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    ProjectStatus status = enumOrNull(ProjectStatus.class, str(input, "status"));
    var page = projectService.listProjects(status, false, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(p -> compact.add(map(
        "id", p.id(), "name", p.name(), "code", p.code(), "city", p.city(),
        "status", p.status(), "rera", p.reraNumber())));
    return map("total", page.getTotalElements(), "projects", compact);
  }

  private Object searchUnits(Map<String, Object> input) {
    UUID projectId = uuidOrNull(str(input, "project_id"));
    if (projectId == null) return map("error", "project_id is required");
    int limit = Math.min(100, Math.max(1, intOrDefault(input, "limit", 30)));
    UUID towerId = uuidOrNull(str(input, "tower_id"));
    UnitStatus status = enumOrNull(UnitStatus.class, str(input, "status"));
    Integer floor = null;
    Object floorObj = input == null ? null : input.get("floor");
    if (floorObj instanceof Number n) floor = n.intValue();

    var page = unitService.listUnits(projectId, towerId, status, floor, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(u -> compact.add(map(
        "id", u.id(), "unit_number", u.unitNumber(), "floor", u.floor(),
        "type", u.type(), "carpet_sqft", u.carpetAreaSqft(),
        "base_price_paise", u.basePrice(), "facing", u.facing(),
        "status", u.status())));
    return map("project_id", projectId, "total", page.getTotalElements(), "units", compact);
  }

  private Object searchSources(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 30));
    var page = sourceService.listSources(PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(s -> compact.add(map(
        "id", s.id(), "name", s.name(), "type", s.type(), "is_active", s.isActive())));
    return map("total", page.getTotalElements(), "sources", compact);
  }

  private Object searchCampaigns(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    var page = campaignService.listCampaigns(null, null, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(c -> compact.add(map(
        "id", c.id(), "name", c.name(), "status", c.status(),
        "start_date", c.startDate(), "end_date", c.endDate(),
        "budget_paise", c.budget(), "target_lead_count", c.targetLeadCount())));
    return map("total", page.getTotalElements(), "campaigns", compact);
  }

  private Object getCampaignPerformance(Map<String, Object> input) {
    UUID id = uuidOrNull(str(input, "campaign_id"));
    if (id == null) return map("error", "campaign_id is required");
    var p = campaignService.getCampaignPerformance(id);
    return map(
        "campaign_id", p.campaignId(), "campaign_name", p.campaignName(),
        "conversion_rate", p.conversionRate(),
        "cost_per_converted_lead_paise", p.costPerConvertedLead());
  }

  private Object searchWhatsapp(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    MessageDirection dir = enumOrNull(MessageDirection.class, str(input, "direction"));
    WhatsAppMessageStatus status = enumOrNull(WhatsAppMessageStatus.class, str(input, "status"));
    var page = whatsappService.listMessages(
        leadId, dir, status, null, null, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(m -> compact.add(map(
        "id", m.id(), "lead_id", m.leadId(), "lead_name", m.leadName(),
        "content", m.content(), "sent_at", m.sentAt(),
        "delivered_at", m.deliveredAt(), "read_at", m.readAt())));
    return map("total", page.getTotalElements(), "messages", compact);
  }

  private Object searchEmails(Map<String, Object> input) {
    int limit = clampLimit(intOrDefault(input, "limit", 20));
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    EmailStatus status = enumOrNull(EmailStatus.class, str(input, "status"));
    var page = emailService.listEmails(leadId, status, null, null, PageRequest.of(0, limit));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(e -> compact.add(map(
        "id", e.id(), "lead_id", e.leadId(), "lead_name", e.leadName(),
        "subject", e.subject(), "sent_at", e.sentAt(),
        "delivered_at", e.deliveredAt(), "opened_at", e.openedAt(),
        "clicked_at", e.clickedAt(), "bounced_at", e.bouncedAt())));
    return map("total", page.getTotalElements(), "emails", compact);
  }

  private Object getLeaderboard(Map<String, Object> input) {
    LeaderboardMetric metric =
        enumOrDefault(LeaderboardMetric.class, str(input, "metric"), LeaderboardMetric.bookings);
    LeaderboardCycle cycle =
        enumOrDefault(LeaderboardCycle.class, str(input, "cycle"), LeaderboardCycle.monthly);
    var rankings = leaderboardService.getRankings(metric, cycle);
    List<Map<String, Object>> compact = new ArrayList<>();
    rankings.forEach(r -> compact.add(map(
        "rank", r.rank(), "user_name", r.userName(), "score", r.score(),
        "previous_rank", r.previousRank(), "achievement_tier", r.achievementTier())));
    return map("metric", metric, "cycle", cycle, "rankings", compact);
  }

  private Object getPipelineSummary() {
    var kanban = pipelineService.getKanban(null);
    List<Map<String, Object>> stages = new ArrayList<>();
    kanban.columns().forEach(col -> stages.add(map(
        "stage", col.stage(), "display_name", col.displayName(), "count", col.count())));
    return map("stages", stages);
  }

  private Object getPipelineVelocity() {
    var v = pipelineService.getPipelineVelocity();
    List<Map<String, Object>> stages = new ArrayList<>();
    v.stages().forEach(s -> {
      Long avgSec = s.avgTimeSeconds();
      Double avgHours = avgSec == null ? null : avgSec / 3600.0;
      stages.add(map(
          "stage", s.stage(), "display_name", s.displayName(),
          "avg_time_in_stage_hours", avgHours,
          "conversion_to_next_pct", s.conversionToNextPct()));
    });
    return map("stages", stages);
  }

  private Object getExecutiveDashboard(Map<String, Object> input, UUID currentUserId) {
    UUID userId = uuidOrNull(str(input, "user_id"));
    if (userId == null) userId = currentUserId;
    return dashboardService.executive(userId);
  }

  private Object searchUsers(Map<String, Object> input) {
    String query = str(input, "query");
    UserRole role = enumOrNull(UserRole.class, str(input, "role"));
    var page = userService.searchUsers(query, role, UserStatus.active, null, PageRequest.of(0, 25));
    List<Map<String, Object>> compact = new ArrayList<>();
    page.getContent().forEach(u -> compact.add(map(
        "id", u.id(), "name", u.fullName(), "role", u.role(),
        "email", u.email(), "phone", u.phone())));
    return map("total", page.getTotalElements(), "users", compact);
  }

  private Object searchKb(Map<String, Object> input, UUID userId) {
    String question = str(input, "question");
    if (question == null) return map("error", "question is required");
    UUID projectId = uuidOrNull(str(input, "project_id"));
    if (projectId == null) {
      return map("error", "project_id is required — the KB is scoped per project. "
          + "Call search_projects first to find the project UUID, then retry.");
    }
    var resp = kbService.query(new KbQueryRequest(projectId, question), userId);
    return map("answer", resp.answer(), "response_time_ms", resp.responseTimeMs());
  }

  // ── WRITE implementations ──────────────────────────────────────

  private Object moveLeadStage(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    LeadStage to = enumOrNull(LeadStage.class, str(input, "to_stage"));
    if (to == null) return map("error", "to_stage is required");
    String reason = str(input, "reason");
    var resp = pipelineService.moveStage(leadId, new StageMoveRequest(to, reason), userId);
    return map("ok", true, "lead_id", leadId, "from_stage", resp.fromStage(), "to_stage", resp.toStage());
  }

  private Object assignLead(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    UUID toUserId = uuidOrNull(str(input, "to_user_id"));
    if (leadId == null) return map("error", "lead_id is required");
    if (toUserId == null) return map("error", "to_user_id is required");
    String reason = str(input, "reason");
    var resp = leadService.assignLead(leadId, new AssignLeadRequest(toUserId, reason), userId);
    return map("ok", true, "lead_id", leadId,
        "previous_assignee", resp.previousAssignee(),
        "new_assignee", resp.newAssignee(),
        "assigned_at", resp.assignedAt());
  }

  private Object addLeadNote(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    String note = str(input, "note");
    if (leadId == null) return map("error", "lead_id is required");
    if (note == null) return map("error", "note is required");
    var resp = leadService.addNote(leadId, new LeadNoteRequest(note), userId);
    return map("ok", true, "note_id", resp.id(), "lead_id", leadId);
  }

  private Object updateLead(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    LeadTemperature temp = enumOrNull(LeadTemperature.class, str(input, "temperature"));
    Instant nextFu = parseInstantOrNull(str(input, "next_followup_at"));
    Long bMin = longOrNull(input, "budget_min");
    Long bMax = longOrNull(input, "budget_max");
    String bhk = str(input, "preferred_bhk");
    var req = new UpdateLeadRequest(
        null, null, null, null, null, null,
        bMin, bMax, bhk, null, null, null, null,
        temp, nextFu, null, null);
    var resp = leadService.updateLead(leadId, req, userId);
    return map("ok", true, "lead_id", resp.id(),
        "temperature", resp.temperature(), "next_followup_at", resp.nextFollowupAt());
  }

  private Object createTask(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    String title = str(input, "title");
    if (title == null) return map("error", "title is required");
    TaskType type = enumOrDefault(TaskType.class, str(input, "type"), TaskType.followup_call);
    Instant scheduledFor = parseInstantOrDefault(str(input, "scheduled_for"), Instant.now());
    Instant dueBy = parseInstantOrDefault(
        str(input, "due_by"), scheduledFor.plus(java.time.Duration.ofHours(2)));
    var created = taskService.createTask(
        new CreateTaskRequest(leadId, type, title, str(input, "description"), scheduledFor, dueBy, null),
        userId);
    return map("ok", true, "task",
        map("id", created.id(), "title", created.title(), "due_by", created.dueBy()));
  }

  private Object completeTask(Map<String, Object> input, UUID userId) {
    UUID taskId = uuidOrNull(str(input, "task_id"));
    if (taskId == null) return map("error", "task_id is required");
    String notes = str(input, "completion_notes");
    if (notes == null) return map("error", "completion_notes is required");
    TaskType nextType = enumOrNull(TaskType.class, str(input, "next_task_type"));
    if (nextType == null) return map("error", "next_task_type is required");
    Instant nextSched = parseInstantOrNull(str(input, "next_scheduled_for"));
    Instant nextDue = parseInstantOrNull(str(input, "next_due_by"));
    if (nextSched == null || nextDue == null) {
      return map("error", "next_scheduled_for and next_due_by are required (ISO-8601)");
    }
    var req = new CompleteTaskRequest(
        notes, nextType, nextSched, nextDue, str(input, "next_task_title"), null);
    var resp = taskService.completeTask(taskId, req, userId);
    return map("ok", true, "task_id", resp.id(), "next_task_id", resp.nextTaskId());
  }

  private Object rescheduleTask(Map<String, Object> input, UUID userId) {
    UUID taskId = uuidOrNull(str(input, "task_id"));
    if (taskId == null) return map("error", "task_id is required");
    Instant sched = parseInstantOrNull(str(input, "new_scheduled_for"));
    Instant due = parseInstantOrNull(str(input, "new_due_by"));
    if (sched == null || due == null) {
      return map("error", "new_scheduled_for and new_due_by are required (ISO-8601)");
    }
    var resp = taskService.rescheduleTask(
        taskId, new RescheduleTaskRequest(sched, due, str(input, "reason")), userId);
    return map("ok", true, "task_id", resp.id(),
        "scheduled_for", resp.scheduledFor(), "due_by", resp.dueBy());
  }

  private Object skipTask(Map<String, Object> input, UUID userId) {
    UUID taskId = uuidOrNull(str(input, "task_id"));
    if (taskId == null) return map("error", "task_id is required");
    String reason = str(input, "reason");
    if (reason == null) return map("error", "reason is required");
    var resp = taskService.skipTask(taskId, new SkipTaskRequest(reason), userId);
    return map("ok", true, "task_id", resp.id(), "status", resp.status());
  }

  private Object archiveLead(Map<String, Object> input, UUID userId) {
    UUID leadId = uuidOrNull(str(input, "lead_id"));
    if (leadId == null) return map("error", "lead_id is required");
    var lead = leadService.archiveLead(leadId, userId);
    return map("ok", true, "lead_id", lead.id(), "archived_at", lead.archivedAt());
  }

  private Object archiveTask(Map<String, Object> input) {
    UUID taskId = uuidOrNull(str(input, "task_id"));
    if (taskId == null) return map("error", "task_id is required");
    var task = taskService.archiveTask(taskId);
    return map("ok", true, "task_id", task.id(), "archived_at", task.archivedAt());
  }

  private Object archiveChannelPartner(Map<String, Object> input) {
    UUID cpId = uuidOrNull(str(input, "channel_partner_id"));
    if (cpId == null) return map("error", "channel_partner_id is required");
    var cp = cpService.archivePartner(cpId);
    return map("ok", true, "channel_partner_id", cp.id(), "archived_at", cp.archivedAt());
  }

  private Object archiveVisit(Map<String, Object> input) {
    UUID visitId = uuidOrNull(str(input, "visit_id"));
    if (visitId == null) return map("error", "visit_id is required");
    var v = visitService.archiveVisit(visitId);
    return map("ok", true, "visit_id", v.id(), "archived_at", v.archivedAt());
  }

  // ── Schema helpers ─────────────────────────────────────────────

  private static Map<String, Object> tool(
      String name, String description, Map<String, Map<String, Object>> properties) {
    Map<String, Object> schema = new LinkedHashMap<>();
    schema.put("type", "object");
    Map<String, Map<String, Object>> propsCopy = new LinkedHashMap<>();
    List<String> required = new ArrayList<>();
    for (var e : properties.entrySet()) {
      Map<String, Object> v = new LinkedHashMap<>(e.getValue());
      if (Boolean.TRUE.equals(v.get("__required"))) {
        required.add(e.getKey());
        v.remove("__required");
      }
      propsCopy.put(e.getKey(), v);
    }
    schema.put("properties", propsCopy);
    if (!required.isEmpty()) schema.put("required", required);
    Map<String, Object> t = new LinkedHashMap<>();
    t.put("name", name);
    t.put("description", description);
    t.put("input_schema", schema);
    return t;
  }

  private static Map<String, Object> stringField(String description) {
    Map<String, Object> f = new LinkedHashMap<>();
    f.put("type", "string");
    f.put("description", description);
    return f;
  }

  private static Map<String, Object> requiredString(String description) {
    Map<String, Object> f = stringField(description);
    f.put("__required", Boolean.TRUE);
    return f;
  }

  private static Map<String, Object> stringEnum(String description, List<String> values) {
    Map<String, Object> f = stringField(description);
    f.put("enum", values);
    return f;
  }

  private static Map<String, Object> requiredStringEnum(String description, List<String> values) {
    Map<String, Object> f = stringEnum(description, values);
    f.put("__required", Boolean.TRUE);
    return f;
  }

  private static Map<String, Object> intField(String description) {
    Map<String, Object> f = new LinkedHashMap<>();
    f.put("type", "integer");
    f.put("description", description);
    return f;
  }

  // ── Map helpers ────────────────────────────────────────────────

  private static String str(Map<String, Object> input, String key) {
    if (input == null) return null;
    Object v = input.get(key);
    if (v == null) return null;
    String s = v.toString().trim();
    return s.isEmpty() ? null : s;
  }

  private static int intOrDefault(Map<String, Object> input, String key, int def) {
    if (input == null) return def;
    Object v = input.get(key);
    if (v instanceof Number n) return n.intValue();
    if (v instanceof String s) {
      try {
        return Integer.parseInt(s.trim());
      } catch (NumberFormatException ignored) {
        return def;
      }
    }
    return def;
  }

  private static Long longOrNull(Map<String, Object> input, String key) {
    if (input == null) return null;
    Object v = input.get(key);
    if (v instanceof Number n) return n.longValue();
    if (v instanceof String s) {
      try {
        return Long.parseLong(s.trim());
      } catch (NumberFormatException ignored) {
        return null;
      }
    }
    return null;
  }

  private static int clampLimit(int n) {
    if (n < 1) return 1;
    if (n > 50) return 50;
    return n;
  }

  private static UUID uuidOrNull(String s) {
    if (s == null) return null;
    try {
      return UUID.fromString(s);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }

  private static <E extends Enum<E>> E enumOrNull(Class<E> type, String s) {
    if (s == null) return null;
    try {
      return Enum.valueOf(type, s);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }

  private static <E extends Enum<E>> E enumOrDefault(Class<E> type, String s, E def) {
    E v = enumOrNull(type, s);
    return v == null ? def : v;
  }

  private static Instant parseInstantOrNull(String s) {
    if (s == null) return null;
    try {
      return Instant.parse(s);
    } catch (Exception e) {
      try {
        return LocalDate.parse(s).atStartOfDay().toInstant(ZoneOffset.UTC);
      } catch (Exception ignored) {
        return null;
      }
    }
  }

  private static Instant parseInstantOrDefault(String s, Instant def) {
    Instant i = parseInstantOrNull(s);
    return i == null ? def : i;
  }

  private static Map<String, Object> map(Object... kv) {
    Map<String, Object> m = new LinkedHashMap<>();
    for (int i = 0; i < kv.length; i += 2) {
      if (kv[i + 1] != null) m.put(kv[i].toString(), kv[i + 1]);
    }
    return m;
  }
}
