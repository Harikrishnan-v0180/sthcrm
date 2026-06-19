package in.thebotcompany.sthcrm.pipeline.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.dto.LeadScoringEvent;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.service.LeadScoringEventPublisher;
import in.thebotcompany.sthcrm.pipeline.dto.CreateLossReasonRequest;
import in.thebotcompany.sthcrm.pipeline.dto.CreateStageRequest;
import in.thebotcompany.sthcrm.pipeline.dto.KanbanColumnResponse;
import in.thebotcompany.sthcrm.pipeline.dto.KanbanLeadCard;
import in.thebotcompany.sthcrm.pipeline.dto.KanbanResponse;
import in.thebotcompany.sthcrm.pipeline.dto.LossReasonResponse;
import in.thebotcompany.sthcrm.pipeline.dto.PipelineVelocityResponse;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveRequest;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveResponse;
import in.thebotcompany.sthcrm.pipeline.dto.StageResponse;
import in.thebotcompany.sthcrm.pipeline.dto.UpdateStageRequest;
import in.thebotcompany.sthcrm.pipeline.entity.LeadStageHistory;
import in.thebotcompany.sthcrm.pipeline.entity.LossReason;
import in.thebotcompany.sthcrm.pipeline.entity.PipelineStage;
import in.thebotcompany.sthcrm.pipeline.repo.LeadStageHistoryRepository;
import in.thebotcompany.sthcrm.pipeline.repo.LossReasonRepository;
import in.thebotcompany.sthcrm.pipeline.repo.PipelineStageRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PipelineService {

  private final PipelineStageRepository stageRepository;
  private final LeadStageHistoryRepository historyRepository;
  private final LossReasonRepository lossReasonRepository;
  private final LeadRepository leadRepository;
  private final LeadScoringEventPublisher scoringEventPublisher;
  private final org.springframework.context.ApplicationEventPublisher workflowEvents;
  private final in.thebotcompany.sthcrm.cp.service.ChannelPartnerService channelPartnerService;

  public PipelineService(
      PipelineStageRepository stageRepository,
      LeadStageHistoryRepository historyRepository,
      LossReasonRepository lossReasonRepository,
      LeadRepository leadRepository,
      LeadScoringEventPublisher scoringEventPublisher,
      org.springframework.context.ApplicationEventPublisher workflowEvents,
      in.thebotcompany.sthcrm.cp.service.ChannelPartnerService channelPartnerService) {
    this.stageRepository = stageRepository;
    this.historyRepository = historyRepository;
    this.lossReasonRepository = lossReasonRepository;
    this.leadRepository = leadRepository;
    this.scoringEventPublisher = scoringEventPublisher;
    this.workflowEvents = workflowEvents;
    this.channelPartnerService = channelPartnerService;
  }

  @Transactional(readOnly = true)
  public List<StageResponse> listStages() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return stageRepository
        .findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(tenantId)
        .stream()
        .map(StageResponse::fromEntity)
        .toList();
  }

  @Transactional(readOnly = true)
  public List<StageResponse> listAllStages() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return stageRepository.findAllByTenantId(tenantId).stream()
        .map(StageResponse::fromEntity)
        .toList();
  }

  @Transactional
  public StageResponse createStage(CreateStageRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    try {
      LeadStage.valueOf(request.name());
    } catch (IllegalArgumentException e) {
      throw new PipelineException(
          "Stage name must match a valid LeadStage enum value: " + request.name());
    }

    PipelineStage stage = new PipelineStage();
    stage.setTenantId(tenantId);
    stage.setName(request.name());
    stage.setDisplayName(request.displayName());
    stage.setOrderIndex(request.orderIndex());
    stage.setColor(request.color());
    stage.setSlaHours(request.slaHours());
    stage.setWonStage(request.isWonStage());
    stage.setLostStage(request.isLostStage());

    stage = stageRepository.save(stage);
    return StageResponse.fromEntity(stage);
  }

  @Transactional
  public StageResponse updateStage(UUID stageId, UpdateStageRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    PipelineStage stage =
        stageRepository
            .findByIdAndTenantId(stageId, tenantId)
            .orElseThrow(() -> new PipelineException("Stage not found", HttpStatus.NOT_FOUND));

    if (request.displayName() != null) {
      stage.setDisplayName(request.displayName());
    }
    if (request.orderIndex() != null) {
      stage.setOrderIndex(request.orderIndex());
    }
    if (request.color() != null) {
      stage.setColor(request.color());
    }
    if (request.slaHours() != null) {
      stage.setSlaHours(request.slaHours());
    }
    if (request.isWonStage() != null) {
      stage.setWonStage(request.isWonStage());
    }
    if (request.isLostStage() != null) {
      stage.setLostStage(request.isLostStage());
    }
    if (request.isActive() != null) {
      stage.setActive(request.isActive());
    }

    stage = stageRepository.save(stage);
    return StageResponse.fromEntity(stage);
  }

  @Transactional
  public StageMoveResponse moveStage(UUID leadId, StageMoveRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(() -> new PipelineException("Lead not found", HttpStatus.NOT_FOUND));

    LeadStage toStage = request.toStage();
    LeadStage fromStage = lead.getCurrentStage();

    if (fromStage == toStage) {
      throw new PipelineException("Lead is already in stage: " + toStage.name());
    }

    if ((toStage == LeadStage.lost || toStage == LeadStage.junk)
        && (request.reason() == null || request.reason().isBlank())) {
      throw new PipelineException("Reason is required when moving to " + toStage.name());
    }

    Long timeInPreviousStageSec = null;
    var lastHistory = historyRepository.findTopByLeadIdOrderByMovedAtDesc(leadId);
    if (lastHistory.isPresent()) {
      timeInPreviousStageSec =
          Duration.between(lastHistory.get().getMovedAt(), Instant.now()).getSeconds();
    } else {
      timeInPreviousStageSec = Duration.between(lead.getCreatedAt(), Instant.now()).getSeconds();
    }

    LeadStageHistory history = new LeadStageHistory();
    history.setTenantId(tenantId);
    history.setLeadId(leadId);
    history.setFromStage(fromStage.name());
    history.setToStage(toStage.name());
    history.setMovedByUserId(currentUserId);
    history.setReason(request.reason());
    history.setTimeInPreviousStageSec(timeInPreviousStageSec);
    historyRepository.save(history);

    lead.setCurrentStage(toStage);
    if (toStage == LeadStage.lost || toStage == LeadStage.junk) {
      lead.setLostReason(request.reason());
    }
    leadRepository.save(lead);

    scoringEventPublisher.publish(
        new LeadScoringEvent(tenantId, leadId, "stage_changed"));

    // Auto-accrue CP commission when a lead is booked. No-op if the lead
    // has no channel_partner_id or no active commission structure for the
    // project. Stays in this transaction so a booking that fails commission
    // accrual also rolls back the stage change (better than a partial
    // booking-without-payout state).
    if (toStage == LeadStage.booked) {
      channelPartnerService.accrueOnBookingIfApplicable(leadId);
    }

    // Workflow trigger so rules like "when stage moves to negotiation, create
    // a 24h follow-up task" can fire. Score gets re-snapped before publish so
    // condition matchers can compare against the latest value.
    workflowEvents.publishEvent(
        in.thebotcompany.sthcrm.workflow.event.LeadStageChangedWorkflowEvent.of(
            tenantId,
            leadId,
            fromStage.name(),
            toStage.name(),
            currentUserId,
            lead.getScore()));

    return new StageMoveResponse(
        lead.getId(),
        lead.getDisplayId(),
        fromStage.name(),
        toStage.name(),
        timeInPreviousStageSec,
        history.getMovedAt());
  }

  @Transactional(readOnly = true)
  public KanbanResponse getKanban(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    List<PipelineStage> stages =
        stageRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(tenantId);

    List<KanbanColumnResponse> columns = new ArrayList<>();
    for (PipelineStage stage : stages) {
      LeadStage leadStage;
      try {
        leadStage = LeadStage.valueOf(stage.getName());
      } catch (IllegalArgumentException e) {
        continue;
      }

      long count = leadRepository.countByTenantAndStage(tenantId, projectId, leadStage);
      List<Lead> leads =
          leadRepository.findByTenantAndStage(
              tenantId, projectId, leadStage, PageRequest.of(0, 50));

      Map<UUID, Instant> stageEnteredMap =
          leads.stream()
              .collect(
                  Collectors.toMap(
                      Lead::getId,
                      l -> {
                        var h = historyRepository.findTopByLeadIdOrderByMovedAtDesc(l.getId());
                        return h.map(LeadStageHistory::getMovedAt).orElse(l.getCreatedAt());
                      }));

      List<KanbanLeadCard> cards =
          leads.stream()
              .map(l -> KanbanLeadCard.fromEntity(l, stageEnteredMap.get(l.getId())))
              .toList();

      columns.add(
          new KanbanColumnResponse(
              stage.getName(),
              stage.getDisplayName(),
              stage.getOrderIndex(),
              stage.getColor(),
              count,
              cards));
    }

    return new KanbanResponse(columns);
  }

  @Transactional(readOnly = true)
  public PipelineVelocityResponse getPipelineVelocity() {
    return getPipelineVelocity(null, null);
  }

  @Transactional(readOnly = true)
  public PipelineVelocityResponse getPipelineVelocity(java.time.Instant from, java.time.Instant to) {
    UUID tenantId = TenantContextHolder.getTenantId();
    List<PipelineStage> stages =
        stageRepository.findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByOrderIndex(tenantId);

    List<PipelineVelocityResponse.StageVelocity> velocities = new ArrayList<>();
    for (int i = 0; i < stages.size(); i++) {
      PipelineStage stage = stages.get(i);
      LeadStage leadStage;
      try {
        leadStage = LeadStage.valueOf(stage.getName());
      } catch (IllegalArgumentException e) {
        continue;
      }

      Double avgTime = (from != null && to != null)
          ? historyRepository.avgTimeInStageInRange(tenantId, stage.getName(), from, to)
          : historyRepository.avgTimeInStage(tenantId, stage.getName());
      long leadCount = leadRepository.countByTenantAndStage(tenantId, null, leadStage);

      BigDecimal conversionPct = BigDecimal.ZERO;
      if (i < stages.size() - 1) {
        long currentCount = historyRepository.countByTenantIdAndToStage(tenantId, stage.getName());
        if (i + 1 < stages.size()) {
          long nextCount =
              historyRepository.countByTenantIdAndToStage(tenantId, stages.get(i + 1).getName());
          if (currentCount > 0) {
            conversionPct =
                BigDecimal.valueOf(nextCount)
                    .multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(currentCount), 2, RoundingMode.HALF_UP);
          }
        }
      }

      velocities.add(
          new PipelineVelocityResponse.StageVelocity(
              stage.getName(),
              stage.getDisplayName(),
              avgTime != null ? avgTime.longValue() : null,
              leadCount,
              conversionPct));
    }

    return new PipelineVelocityResponse(velocities);
  }

  @Transactional(readOnly = true)
  public List<LossReasonResponse> listLossReasons() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return lossReasonRepository
        .findByTenantIdAndIsActiveTrueAndDeletedAtIsNullOrderByName(tenantId)
        .stream()
        .map(LossReasonResponse::fromEntity)
        .toList();
  }

  @Transactional
  public LossReasonResponse createLossReason(CreateLossReasonRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    LossReason reason = new LossReason();
    reason.setTenantId(tenantId);
    reason.setName(request.name());
    reason.setCategory(request.category());

    reason = lossReasonRepository.save(reason);
    return LossReasonResponse.fromEntity(reason);
  }
}
