package in.thebotcompany.sthcrm.dashboard.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.dashboard.dto.MorningBriefResponse;
import in.thebotcompany.sthcrm.dashboard.dto.MorningBriefResponse.HotLeadSummary;
import in.thebotcompany.sthcrm.dashboard.dto.MorningBriefResponse.TaskSummary;
import in.thebotcompany.sthcrm.dashboard.dto.MorningBriefResponse.VisitSummary;
import in.thebotcompany.sthcrm.dashboard.entity.MorningBrief;
import in.thebotcompany.sthcrm.dashboard.repo.MorningBriefRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.tasks.entity.Task;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MorningBriefService {

  private static final Logger log = LoggerFactory.getLogger(MorningBriefService.class);
  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  private final LeadRepository leadRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final TaskRepository taskRepository;
  private final ProjectRepository projectRepository;
  private final MorningBriefRepository morningBriefRepository;
  private final NotificationEventPublisher notificationEventPublisher;
  private final ObjectMapper objectMapper;

  public MorningBriefService(
      LeadRepository leadRepository,
      SiteVisitRepository siteVisitRepository,
      TaskRepository taskRepository,
      ProjectRepository projectRepository,
      MorningBriefRepository morningBriefRepository,
      NotificationEventPublisher notificationEventPublisher,
      ObjectMapper objectMapper) {
    this.leadRepository = leadRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.morningBriefRepository = morningBriefRepository;
    this.notificationEventPublisher = notificationEventPublisher;
    this.objectMapper = objectMapper;
  }

  @Transactional
  public MorningBriefResponse computeBrief(UUID userId, UUID tenantId) {
    LocalDate today = LocalDate.now(IST);
    ZonedDateTime startOfDay = today.atStartOfDay(IST);
    ZonedDateTime endOfDay = startOfDay.plusDays(1);
    Instant todayStart = startOfDay.toInstant();
    Instant todayEnd = endOfDay.toInstant();

    // Today's visits for this user
    List<SiteVisit> todayVisits =
        siteVisitRepository
            .findByTenantIdAndScheduledAtBetweenAndDeletedAtIsNull(tenantId, todayStart, todayEnd)
            .stream()
            .filter(v -> v.getAssignedExecutiveUserId().equals(userId))
            .toList();

    List<VisitSummary> visitSummaries =
        todayVisits.stream()
            .map(
                v -> {
                  String leadName = resolveLeadName(v.getLeadId());
                  String projectName = resolveProjectName(v.getProjectId());
                  return new VisitSummary(
                      v.getId(), leadName, projectName, v.getScheduledAt().toString());
                })
            .toList();

    // Tasks due today (pending + overdue)
    List<Task> myDayTasks = taskRepository.findMyDayTasks(tenantId, userId, todayStart, todayEnd);

    List<TaskSummary> taskSummaries =
        myDayTasks.stream()
            .map(
                t ->
                    new TaskSummary(
                        t.getId(), t.getTitle(), t.getDueBy().toString()))
            .toList();

    // Overdue tasks
    List<Task> overdueTasks =
        taskRepository.findByTenantIdAndStatusAndDueByBeforeAndDeletedAtIsNull(
            tenantId, TaskStatus.overdue, todayStart);
    int overdueCount =
        (int) overdueTasks.stream().filter(t -> t.getAssignedUserId().equals(userId)).count();

    // Hot leads
    List<Lead> hotLeads =
        leadRepository.findHotLeadsByUser(tenantId, userId, PageRequest.of(0, 10));

    List<HotLeadSummary> hotLeadSummaries =
        hotLeads.stream()
            .map(
                l ->
                    new HotLeadSummary(
                        l.getId(),
                        l.getFullName(),
                        l.getScore() != null ? l.getScore() : 0,
                        l.getTemperature() != null ? l.getTemperature().name() : "unknown"))
            .toList();

    // Build suggested actions
    List<String> suggestedActions = new ArrayList<>();
    if (!todayVisits.isEmpty()) {
      suggestedActions.add("You have " + todayVisits.size() + " site visit(s) scheduled today");
    }
    if (!hotLeads.isEmpty()) {
      suggestedActions.add("Follow up with " + hotLeads.size() + " hot lead(s)");
    }
    if (overdueCount > 0) {
      suggestedActions.add(overdueCount + " overdue task(s) need attention");
    }
    if (suggestedActions.isEmpty()) {
      suggestedActions.add("All caught up — focus on new lead outreach");
    }

    MorningBriefResponse response =
        new MorningBriefResponse(
            today,
            todayVisits.size(),
            myDayTasks.size(),
            hotLeads.size(),
            overdueCount,
            visitSummaries,
            taskSummaries,
            hotLeadSummaries,
            suggestedActions);

    // Persist morning brief
    MorningBrief brief =
        morningBriefRepository
            .findByTenantIdAndUserIdAndBriefDate(tenantId, userId, today)
            .orElseGet(
                () -> {
                  MorningBrief mb = new MorningBrief();
                  mb.setTenantId(tenantId);
                  mb.setUserId(userId);
                  mb.setBriefDate(today);
                  return mb;
                });

    brief.setVisitsToday(todayVisits.size());
    brief.setTasksDue(myDayTasks.size());
    brief.setHotLeads(hotLeads.size());
    brief.setOverdueFollowups(overdueCount);

    try {
      brief.setSummaryJson(objectMapper.writeValueAsString(response));
    } catch (Exception e) {
      log.warn("Failed to serialize morning brief summary", e);
    }

    morningBriefRepository.save(brief);

    // Publish notification
    String briefBody =
        String.format(
            "%d visit(s), %d task(s) due, %d hot lead(s), %d overdue",
            todayVisits.size(), myDayTasks.size(), hotLeads.size(), overdueCount);

    notificationEventPublisher.publish(
        new NotificationEvent(
            tenantId,
            userId,
            NotificationType.MORNING_BRIEF,
            "Your morning brief is ready",
            briefBody,
            "morning_brief",
            brief.getId()));

    return response;
  }

  @Transactional(readOnly = true)
  public MorningBriefResponse getBriefForToday(UUID userId, UUID tenantId) {
    LocalDate today = LocalDate.now(IST);

    return morningBriefRepository
        .findByTenantIdAndUserIdAndBriefDate(tenantId, userId, today)
        .map(
            brief -> {
              if (brief.getSummaryJson() != null) {
                try {
                  return objectMapper.readValue(
                      brief.getSummaryJson(), MorningBriefResponse.class);
                } catch (Exception e) {
                  log.warn("Failed to deserialize morning brief, recomputing", e);
                }
              }
              return null;
            })
        .orElse(null);
  }

  @Transactional
  public MorningBriefResponse getOrComputeBrief(UUID userId, UUID tenantId) {
    MorningBriefResponse existing = getBriefForToday(userId, tenantId);
    if (existing != null) {
      return existing;
    }
    return computeBrief(userId, tenantId);
  }

  private String resolveLeadName(UUID leadId) {
    return leadRepository.findById(leadId).map(Lead::getFullName).orElse("Unknown Lead");
  }

  private String resolveProjectName(UUID projectId) {
    return projectRepository.findById(projectId).map(Project::getName).orElse("Unknown Project");
  }
}
