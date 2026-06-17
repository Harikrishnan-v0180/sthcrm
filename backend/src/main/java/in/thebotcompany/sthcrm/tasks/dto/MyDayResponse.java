package in.thebotcompany.sthcrm.tasks.dto;

import java.util.List;

public record MyDayResponse(
    List<TaskResponse> overdue,
    List<TaskResponse> now,
    List<TaskResponse> later,
    int overdueCount,
    int todayCount) {}
