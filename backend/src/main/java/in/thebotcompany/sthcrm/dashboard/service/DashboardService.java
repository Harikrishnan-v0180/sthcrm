package in.thebotcompany.sthcrm.dashboard.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.audit.AuditLog;
import in.thebotcompany.sthcrm.common.audit.AuditLogRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.dashboard.dto.ExecutiveDashboardResponse;
import in.thebotcompany.sthcrm.dashboard.dto.ManagerDashboardResponse;
import in.thebotcompany.sthcrm.dashboard.dto.WarRoomResponse;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.pipeline.entity.PipelineStage;
import in.thebotcompany.sthcrm.pipeline.repo.PipelineStageRepository;
import in.thebotcompany.sthcrm.tasks.entity.TaskStatus;
import in.thebotcompany.sthcrm.tasks.repo.TaskRepository;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  private static final int DEFAULT_MONTHLY_TARGET = 50;

  private final LeadRepository leadRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final TaskRepository taskRepository;
  private final PipelineStageRepository pipelineStageRepository;
  private final UserRepository userRepository;
  private final CallLogRepository callLogRepository;
  private final AuditLogRepository auditLogRepository;

  public DashboardService(
      LeadRepository leadRepository,
      SiteVisitRepository siteVisitRepository,
      TaskRepository taskRepository,
      PipelineStageRepository pipelineStageRepository,
      UserRepository userRepository,
      CallLogRepository callLogRepository,
      AuditLogRepository auditLogRepository) {
    this.leadRepository = leadRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.taskRepository = taskRepository;
    this.pipelineStageRepository = pipelineStageRepository;
    this.userRepository = userRepository;
    this.callLogRepository = callLogRepository;
    this.auditLogRepository = auditLogRepository;
  }

  @Transactional(readOnly = true)
  public ExecutiveDashboardResponse executive(UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    LocalDate today = LocalDate.now(IST);

    // Tasks due today: pending + overdue
    long pendingTasks =
        taskRepository.countByAssignedUserIdAndStatusAndDeletedAtIsNull(userId, TaskStatus.pending);
    long overdueTasks =
        taskRepository.countByAssignedUserIdAndStatusAndDeletedAtIsNull(userId, TaskStatus.overdue);
    int tasksDueToday = (int) (pendingTasks + overdueTasks);

    // Active leads by stage
    Map<String, PipelineStage> stageMap = buildStageMap(tenantId);
    List<Object[]> stageCounts = leadRepository.countActiveLeadsByStageForUser(tenantId, userId);
    List<ExecutiveDashboardResponse.StageCount> activeLeadsByStage =
        stageCounts.stream()
            .map(
                row -> {
                  LeadStage stage = (LeadStage) row[0];
                  long count = (Long) row[1];
                  PipelineStage ps = stageMap.get(stage.name());
                  String displayName = ps != null ? ps.getDisplayName() : stage.name();
                  return new ExecutiveDashboardResponse.StageCount(
                      stage.name(), displayName, count);
                })
            .toList();

    // Site visits this week
    Instant weekStart =
        today
            .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
            .atStartOfDay(IST)
            .toInstant();
    Instant weekEnd =
        today
            .with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
            .plusDays(1)
            .atStartOfDay(IST)
            .toInstant();
    long siteVisitsThisWeek =
        siteVisitRepository.countByExecutiveInRange(tenantId, userId, weekStart, weekEnd);

    // Bookings this month
    Instant monthStart = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
    long bookingsThisMonth = leadRepository.countBookedByUserSince(tenantId, userId, monthStart);

    // Conversion rate last 30 days
    Instant thirtyDaysAgo = today.minusDays(30).atStartOfDay(IST).toInstant();
    long bookedLast30 = leadRepository.countBookedByUserSince(tenantId, userId, thirtyDaysAgo);
    long createdLast30 = leadRepository.countCreatedSince(tenantId, thirtyDaysAgo);
    BigDecimal conversionRate = BigDecimal.ZERO;
    if (createdLast30 > 0) {
      conversionRate =
          BigDecimal.valueOf(bookedLast30)
              .multiply(BigDecimal.valueOf(100))
              .divide(BigDecimal.valueOf(createdLast30), 2, RoundingMode.HALF_UP);
    }

    // Call stats (last 7 days)
    Instant sevenDaysAgo = today.minusDays(7).atStartOfDay(IST).toInstant();
    Instant now = Instant.now();
    int callsTotal =
        (int) callLogRepository.countByExecutiveInRange(tenantId, userId, sevenDaysAgo, now);
    int callsConnected =
        (int)
            callLogRepository.countConnectedOrCompletedByExecutiveInRange(
                tenantId, userId, sevenDaysAgo, now);
    BigDecimal connectRate = BigDecimal.ZERO;
    if (callsTotal > 0) {
      connectRate =
          BigDecimal.valueOf(callsConnected)
              .multiply(BigDecimal.valueOf(100))
              .divide(BigDecimal.valueOf(callsTotal), 2, RoundingMode.HALF_UP);
    }

    // Today's metrics for Dynamic Dashboard
    Instant todayStart = today.atStartOfDay(IST).toInstant();
    Instant todayEnd = today.plusDays(1).atStartOfDay(IST).toInstant();
    
    int newLeadsToday = (int) leadRepository.countCreatedByUserSince(tenantId, userId, todayStart);
    int callsToday = (int) callLogRepository.countConnectedOrCompletedByExecutiveInRange(tenantId, userId, todayStart, todayEnd);
    int visitsToday = (int) siteVisitRepository.countByExecutiveInRange(tenantId, userId, todayStart, todayEnd);
    
    int monthlyTarget = DEFAULT_MONTHLY_TARGET;
    double targetProgress = monthlyTarget > 0 ? Math.min((double) bookingsThisMonth / monthlyTarget * 100.0, 100.0) : 0.0;

    return new ExecutiveDashboardResponse(
        tasksDueToday,
        activeLeadsByStage,
        siteVisitsThisWeek,
        bookingsThisMonth,
        conversionRate,
        callsTotal,
        callsConnected,
        connectRate,
        newLeadsToday,
        callsToday,
        visitsToday,
        monthlyTarget,
        targetProgress);
  }

  @Transactional(readOnly = true)
  public ManagerDashboardResponse manager(LocalDate from, LocalDate to) {
    UUID tenantId = TenantContextHolder.getTenantId();
    LocalDate today = LocalDate.now(IST);
    // Use provided range or fall back to sensible defaults
    LocalDate rangeFrom = from != null ? from : today.minusDays(30);
    LocalDate rangeTo   = to   != null ? to   : today;

    // Build user name lookup
    Map<UUID, String> userNames =
        userRepository.findAllByTenantId(tenantId).stream()
            .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

    // Pipeline funnel — date-ranged: leads created in the selected window, by current stage
    Map<String, PipelineStage> stageMap = buildStageMap(tenantId);
    List<PipelineStage> orderedStages =
        pipelineStageRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(
            tenantId);
    // rangeFromInstant/rangeToInstant computed below; need them early — compute here
    Instant rangeFromInstant = rangeFrom.atStartOfDay(IST).toInstant();
    Instant rangeToInstant   = rangeTo.plusDays(1).atStartOfDay(IST).toInstant();
    List<Object[]> stageCounts = leadRepository.countLeadsByStageCreatedInRange(tenantId, rangeFromInstant, rangeToInstant);
    Map<String, Long> stageCountMap =
        stageCounts.stream()
            .collect(
                Collectors.toMap(
                    row -> ((LeadStage) row[0]).name(), row -> (Long) row[1], (a, b) -> a));

    List<ManagerDashboardResponse.FunnelStage> pipelineFunnel = new ArrayList<>();
    for (PipelineStage ps : orderedStages) {
      long count = stageCountMap.getOrDefault(ps.getName(), 0L);
      pipelineFunnel.add(
          new ManagerDashboardResponse.FunnelStage(
              ps.getName(), ps.getDisplayName(), count, ps.getColor()));
    }

    // Team visits: today and this week
    Instant todayStart = today.atStartOfDay(IST).toInstant();
    Instant todayEnd = today.plusDays(1).atStartOfDay(IST).toInstant();
    Instant weekStart =
        today
            .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
            .atStartOfDay(IST)
            .toInstant();
    Instant weekEnd =
        today
            .with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
            .plusDays(1)
            .atStartOfDay(IST)
            .toInstant();
    long visitsToday = siteVisitRepository.countByTenantInRange(tenantId, todayStart, todayEnd);
    long visitsThisWeek = siteVisitRepository.countByTenantInRange(tenantId, weekStart, weekEnd);
    var teamVisits = new ManagerDashboardResponse.TeamVisits(visitsToday, visitsThisWeek);

    // Team bookings this month (target is null for v1)
    Instant monthStart = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();
    long bookingsThisMonth = leadRepository.countBookedSince(tenantId, monthStart);
    var teamBookings = new ManagerDashboardResponse.TeamBookings(bookingsThisMonth, null);

    // Overdue follow-ups by executive
    List<Object[]> overdueRows = taskRepository.countOverdueByAssignee(tenantId);
    List<ManagerDashboardResponse.OverdueByExecutive> overdueFollowups =
        overdueRows.stream()
            .map(
                row -> {
                  UUID uid = (UUID) row[0];
                  long count = ((Number) row[1]).longValue();
                  String name = userNames.getOrDefault(uid, "Unknown");
                  return new ManagerDashboardResponse.OverdueByExecutive(
                      uid.toString(), name, count);
                })
            .toList();

    // Lead source mix (filtered range)
    Instant now = Instant.now();
    List<Object[]> sourceRows = leadRepository.countBySourceInRange(tenantId, rangeFromInstant, rangeToInstant);
    long totalSourceLeads = sourceRows.stream().mapToLong(r -> (Long) r[1]).sum();
    List<ManagerDashboardResponse.SourceMix> leadSourceMix =
        sourceRows.stream()
            .map(
                row -> {
                  String source = (String) row[0];
                  long count = (Long) row[1];
                  BigDecimal pct =
                      totalSourceLeads > 0
                          ? BigDecimal.valueOf(count)
                              .multiply(BigDecimal.valueOf(100))
                              .divide(BigDecimal.valueOf(totalSourceLeads), 2, RoundingMode.HALF_UP)
                          : BigDecimal.ZERO;
                  return new ManagerDashboardResponse.SourceMix(
                      source != null ? source : "Unknown", count, pct);
                })
            .toList();

    // Conversion rate by executive (filtered range)
    List<Object[]> conversionRows =
        leadRepository.conversionRateByExecutive(tenantId, rangeFromInstant);
    List<ManagerDashboardResponse.ExecutiveConversion> conversionByExecutive =
        conversionRows.stream()
            .map(
                row -> {
                  UUID uid = (UUID) row[0];
                  long total = ((Number) row[1]).longValue();
                  long booked = ((Number) row[2]).longValue();
                  BigDecimal rate =
                      total > 0
                          ? BigDecimal.valueOf(booked)
                              .multiply(BigDecimal.valueOf(100))
                              .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
                          : BigDecimal.ZERO;
                  String name = userNames.getOrDefault(uid, "Unknown");
                  return new ManagerDashboardResponse.ExecutiveConversion(
                      uid.toString(), name, total, booked, rate);
                })
            .toList();

    // Call overview (filtered range)
    int callsTotal =
        (int) callLogRepository.countByTenantInRange(tenantId, rangeFromInstant, rangeToInstant);
    int callsConnected =
        (int) callLogRepository.countConnectedOrCompletedInRange(tenantId, rangeFromInstant, rangeToInstant);
    BigDecimal callConnectRate = BigDecimal.ZERO;
    if (callsTotal > 0) {
      callConnectRate =
          BigDecimal.valueOf(callsConnected)
              .multiply(BigDecimal.valueOf(100))
              .divide(BigDecimal.valueOf(callsTotal), 2, RoundingMode.HALF_UP);
    }
    var callOverview =
        new ManagerDashboardResponse.CallOverview(callsTotal, callsConnected, callConnectRate);

    // Total active leads (current pipeline snapshot, date-independent)
    long totalLeads = pipelineFunnel.stream().mapToLong(ManagerDashboardResponse.FunnelStage::count).sum();

    // Range stats — KPI data for the requested from/to window
    long visitsInRange = siteVisitRepository.countByTenantInRange(tenantId, rangeFromInstant, rangeToInstant);
    var rangeStats = new ManagerDashboardResponse.RangeStats(
        totalSourceLeads, visitsInRange, callsTotal, callsConnected);

    return new ManagerDashboardResponse(
        pipelineFunnel,
        teamVisits,
        teamBookings,
        overdueFollowups,
        leadSourceMix,
        conversionByExecutive,
        callOverview,
        totalLeads,
        rangeStats);
  }

  @Transactional(readOnly = true)
  public WarRoomResponse warRoom() {
    UUID tenantId = TenantContextHolder.getTenantId();
    LocalDate today = LocalDate.now(IST);
    Instant todayStart = today.atStartOfDay(IST).toInstant();
    Instant todayEnd = today.plusDays(1).atStartOfDay(IST).toInstant();
    Instant monthStart = today.withDayOfMonth(1).atStartOfDay(IST).toInstant();

    // Build user name lookup
    Map<UUID, String> userNames =
        userRepository.findAllByTenantId(tenantId).stream()
            .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

    // KPI counts
    int bookingsToday = (int) leadRepository.countBookedSince(tenantId, todayStart);
    int visitsToday = (int) siteVisitRepository.countByTenantInRange(tenantId, todayStart, todayEnd);
    int visitsCompleted =
        (int) siteVisitRepository.countCompletedByTenantInRange(tenantId, todayStart, todayEnd);
    int callsToday =
        (int) callLogRepository.countCompletedInRange(tenantId, todayStart, todayEnd);
    int newLeadsToday = (int) leadRepository.countCreatedSince(tenantId, todayStart);

    // Monthly bookings + target progress
    int monthlyBookings = (int) leadRepository.countBookedSince(tenantId, monthStart);
    int monthlyTarget = DEFAULT_MONTHLY_TARGET;
    double targetProgress =
        monthlyTarget > 0
            ? Math.min((double) monthlyBookings / monthlyTarget * 100.0, 100.0)
            : 0.0;

    // Top performer: executive with most bookings today
    WarRoomResponse.TopPerformer topPerformer = null;
    List<Object[]> topBookers = leadRepository.countBookedByUserSinceGrouped(tenantId, todayStart);
    if (!topBookers.isEmpty()) {
      Object[] top = topBookers.get(0);
      UUID topUserId = (UUID) top[0];
      int topCount = ((Number) top[1]).intValue();
      if (topCount > 0) {
        String topName = userNames.getOrDefault(topUserId, "Unknown");
        topPerformer =
            new WarRoomResponse.TopPerformer(topUserId.toString(), topName, topCount);
      }
    }

    // Recent activity from audit log (last 2 hours, max 20 entries)
    Instant twoHoursAgo = Instant.now().minusSeconds(7200);
    List<AuditLog> recentLogs =
        auditLogRepository.findRecentByTenantId(tenantId, twoHoursAgo, PageRequest.of(0, 20));
    List<WarRoomResponse.ActivityItem> recentActivity =
        recentLogs.stream()
            .map(
                log -> {
                  String actorName =
                      log.getActorUserId() != null
                          ? userNames.getOrDefault(log.getActorUserId(), "System")
                          : "System";
                  String description =
                      log.getAction() + " " + log.getEntityType() + " record";
                  return new WarRoomResponse.ActivityItem(
                      log.getAction(), actorName, description, log.getTimestamp());
                })
            .toList();

    return new WarRoomResponse(
        bookingsToday,
        visitsToday,
        visitsCompleted,
        callsToday,
        newLeadsToday,
        monthlyTarget,
        monthlyBookings,
        targetProgress,
        topPerformer,
        recentActivity);
  }

  private Map<String, PipelineStage> buildStageMap(UUID tenantId) {
    return pipelineStageRepository
        .findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(tenantId)
        .stream()
        .collect(Collectors.toMap(PipelineStage::getName, s -> s, (a, b) -> a));
  }
}
