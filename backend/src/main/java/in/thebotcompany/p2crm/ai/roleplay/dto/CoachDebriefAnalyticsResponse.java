package in.thebotcompany.p2crm.ai.roleplay.dto;

import java.util.List;

public record CoachDebriefAnalyticsResponse(
    long debriefStarted,
    long debriefCompleted,
    long debriefSkipped,
    double averageRetryImprovement,
    String mostCommonWeakCategory,
    long employeesRequiringHumanCoaching,
    long employeesWithStrongImprovement,
    List<EmployeeDebriefDetail> employeeDetails
) {
  public record EmployeeDebriefDetail(
      String employeeId,
      String employeeName,
      int originalScore,
      Integer retryScore,
      Integer improvement,
      String weakCategory,
      boolean coachingCompleted,
      String nextRecommendedScenario
  ) {}
}
