package in.thebotcompany.sthcrm.workflow.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.entity.TaskType;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageRequest;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.service.WhatsAppService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;

/**
 * Runs a single action from a rule's actions_json. Each action type knows how
 * to extract its arguments from the action node and the event payload, then
 * calls the relevant module's service or repository directly.
 *
 * <p>Failures are caught per-action so one broken action doesn't sink the
 * rest of the rule. The Evaluator already swallows top-level exceptions so a
 * workflow misconfiguration can never crash the domain operation that
 * triggered it.
 */
@Component
public class ActionExecutor {

  private static final Logger log = LoggerFactory.getLogger(ActionExecutor.class);

  private final LeadRepository leadRepo;
  private final TaskRepository taskRepo;
  private final NotificationEventPublisher notifications;
  private final ObjectMapper mapper;
  private final WhatsAppService whatsAppService;

  public ActionExecutor(
      LeadRepository leadRepo,
      TaskRepository taskRepo,
      NotificationEventPublisher notifications,
      ObjectMapper mapper,
      @Lazy WhatsAppService whatsAppService) {
    this.leadRepo = leadRepo;
    this.taskRepo = taskRepo;
    this.notifications = notifications;
    this.mapper = mapper;
    this.whatsAppService = whatsAppService;
  }

  public void execute(JsonNode action, Map<String, Object> payload, UUID tenantId) {
    String type = action.path("type").asText();
    log.info("Workflow action: type={} payload={}", type, payload);
    try {
      switch (type) {
        case "assign_lead" -> assignLead(action, payload);
        case "create_task" -> createTask(action, payload, tenantId);
        case "notify_user" -> notifyUser(action, payload, tenantId);
        case "send_whatsapp_template" -> sendWhatsAppTemplate(action, payload);
        default -> log.warn("Unknown workflow action type: {}", type);
      }
    } catch (Exception e) {
      log.warn("Workflow action {} failed: {}", type, e.getMessage());
    }
  }

  // ── Actions ────────────────────────────────────────────────────────────

  /** {"type":"assign_lead","userId":"…"} */
  private void assignLead(JsonNode action, Map<String, Object> payload) {
    UUID leadId = uuidFromPayload(payload, "leadId");
    UUID userId = uuidFromNode(action, "userId");
    if (leadId == null || userId == null) return;
    Lead lead = leadRepo.findById(leadId).orElse(null);
    if (lead == null) return;
    lead.setAssignedToUserId(userId);
    lead.setAssignedAt(Instant.now());
    leadRepo.save(lead);
    log.info("Workflow assigned lead {} → user {}", leadId, userId);
  }

  /**
   * {"type":"create_task","title":"…","taskType":"followup_call",
   *  "dueInMinutes":1440,"assignTo":"current_lead_owner" | UUID}
   */
  private void createTask(JsonNode action, Map<String, Object> payload, UUID tenantId) {
    UUID leadId = uuidFromPayload(payload, "leadId");
    if (leadId == null) return;
    String title = action.path("title").asText("Follow up");
    String typeStr = action.path("taskType").asText("custom");
    long dueMinutes = action.path("dueInMinutes").asLong(60 * 24L);

    UUID assignTo = null;
    String assignToRaw = action.path("assignTo").asText("current_lead_owner");
    if ("current_lead_owner".equals(assignToRaw)) {
      assignTo = leadRepo.findById(leadId).map(Lead::getAssignedToUserId).orElse(null);
    } else {
      assignTo = uuidFromNode(action, "assignTo");
    }
    if (assignTo == null) return;

    Task t = new Task();
    t.setLeadId(leadId);
    t.setAssignedUserId(assignTo);
    t.setCreatedByUserId(assignTo);
    t.setTitle(title);
    try {
      t.setType(TaskType.valueOf(typeStr));
    } catch (IllegalArgumentException e) {
      t.setType(TaskType.custom);
    }
    Instant due = Instant.now().plusSeconds(dueMinutes * 60);
    t.setScheduledFor(due);
    t.setDueBy(due);
    t.setStatus(TaskStatus.pending);
    taskRepo.save(t);
    log.info("Workflow created task {} for lead {} ({}m out)", t.getId(), leadId, dueMinutes);
  }

  /**
   * {"type":"send_whatsapp_template","templateName":"payment_reminder",
   *  "variables":["{{lead.firstName}}","{{lead.displayId}}","30-Jun"]}
   *
   * <p>Variables are positional (matching the template's {{1}}, {{2}}, …). Each
   * entry can reference lead fields via {{lead.name}}, {{lead.firstName}},
   * {{lead.phone}}, {{lead.email}}, {{lead.displayId}}; literal strings pass
   * through unchanged.
   */
  private void sendWhatsAppTemplate(JsonNode action, Map<String, Object> payload) {
    UUID leadId = uuidFromPayload(payload, "leadId");
    if (leadId == null) {
      log.warn("send_whatsapp_template: no leadId in payload");
      return;
    }
    Lead lead = leadRepo.findById(leadId).orElse(null);
    if (lead == null) {
      log.warn("send_whatsapp_template: lead {} not found", leadId);
      return;
    }
    if (lead.isDoNotContact()) {
      log.info("Workflow skipped WA template for lead {} — do_not_contact set", leadId);
      return;
    }

    String templateName = action.path("templateName").asText("");
    if (templateName.isBlank()) {
      log.warn("send_whatsapp_template: templateName missing on rule");
      return;
    }

    List<String> resolved = new ArrayList<>();
    JsonNode vars = action.path("variables");
    if (vars.isArray()) {
      for (JsonNode v : vars) resolved.add(interpolate(v.asText(""), lead));
    }

    String varsJson;
    try {
      varsJson = mapper.writeValueAsString(resolved);
    } catch (Exception e) {
      log.warn("send_whatsapp_template: failed to serialize variables: {}", e.getMessage());
      return;
    }

    SendMessageRequest req =
        new SendMessageRequest(
            leadId,
            lead.getPhone(),
            "[workflow:" + templateName + "]",
            WhatsAppMessageType.template,
            templateName,
            varsJson,
            null,
            null);
    whatsAppService.sendMessage(req, null);
    log.info("Workflow sent template {} to lead {}", templateName, leadId);
  }

  private static String interpolate(String raw, Lead lead) {
    if (raw == null || raw.isEmpty()) return "";
    String name = lead.getFullName() == null ? "" : lead.getFullName();
    String first = name.isEmpty() ? "" : name.split("\\s+", 2)[0];
    return raw
        .replace("{{lead.name}}", name)
        .replace("{{lead.firstName}}", first)
        .replace("{{lead.phone}}", lead.getPhone() == null ? "" : lead.getPhone())
        .replace("{{lead.email}}", lead.getEmail() == null ? "" : lead.getEmail())
        .replace("{{lead.displayId}}", lead.getDisplayId() == null ? "" : lead.getDisplayId());
  }

  /** {"type":"notify_user","userId":"…","title":"…","body":"…"} */
  private void notifyUser(JsonNode action, Map<String, Object> payload, UUID tenantId) {
    UUID userId = uuidFromNode(action, "userId");
    if (userId == null) return;
    String title = action.path("title").asText("Workflow alert");
    String body = action.path("body").asText("A workflow rule fired.");
    UUID leadId = uuidFromPayload(payload, "leadId");
    notifications.publish(
        new NotificationEvent(
            tenantId, userId, "workflow_rule_fired", title, body, "lead", leadId));
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private static UUID uuidFromNode(JsonNode parent, String key) {
    JsonNode v = parent.get(key);
    if (v == null || v.isNull()) return null;
    try {
      return UUID.fromString(v.asText());
    } catch (Exception e) {
      return null;
    }
  }

  private static UUID uuidFromPayload(Map<String, Object> payload, String key) {
    Object v = payload.get(key);
    if (v == null) return null;
    if (v instanceof UUID u) return u;
    try {
      return UUID.fromString(String.valueOf(v));
    } catch (Exception e) {
      return null;
    }
  }
}
