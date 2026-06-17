package in.thebotcompany.sthcrm.dashboard.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record MorningBriefResponse(
    LocalDate briefDate,
    int visitsToday,
    int tasksDue,
    int hotLeads,
    int overdueFollowups,
    List<VisitSummary> visits,
    List<TaskSummary> tasks,
    List<HotLeadSummary> hotLeadsList,
    List<String> suggestedActions) {

  public record VisitSummary(UUID visitId, String leadName, String projectName, String scheduledAt) {}

  public record TaskSummary(UUID taskId, String title, String dueDate) {}

  public record HotLeadSummary(UUID leadId, String leadName, int score, String temperature) {}
}
