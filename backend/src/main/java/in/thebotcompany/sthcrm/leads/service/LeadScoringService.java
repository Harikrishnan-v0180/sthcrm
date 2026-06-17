package in.thebotcompany.sthcrm.leads.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.leads.dto.LeadScoreResponse;
import in.thebotcompany.sthcrm.leads.dto.ScoreFactorBreakdown;
import in.thebotcompany.sthcrm.leads.dto.ScoreFactorBreakdown.FactorDetail;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadScore;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadNoteRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.leads.repo.LeadScoreRepository;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.entity.SourceType;
import in.thebotcompany.sthcrm.sources.repo.LeadSourceRepository;
import in.thebotcompany.sthcrm.telephony.entity.CallDisposition;
import in.thebotcompany.sthcrm.telephony.entity.CallLog;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import in.thebotcompany.sthcrm.visits.entity.SiteVisit;
import in.thebotcompany.sthcrm.visits.entity.VisitStatus;
import in.thebotcompany.sthcrm.visits.repo.SiteVisitRepository;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.whatsapp.repo.WhatsAppMessageRepository;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NudgeService;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeadScoringService {

  private static final Logger log = LoggerFactory.getLogger(LeadScoringService.class);
  private static final String MODEL_VERSION = "rule_v1";

  private static final double W_SOURCE = 0.15;
  private static final double W_ENGAGEMENT = 0.30;
  private static final double W_RECENCY = 0.20;
  private static final double W_STAGE = 0.20;
  private static final double W_BUDGET = 0.15;

  private static final int HOT_THRESHOLD = 70;
  private static final int WARM_THRESHOLD = 40;

  private static final Map<SourceType, Integer> SOURCE_TYPE_SCORES =
      Map.of(
          SourceType.offline, 90,
          SourceType.referral, 85,
          SourceType.channel_partner, 75,
          SourceType.portal, 60,
          SourceType.organic, 55,
          SourceType.paid_ads, 50,
          SourceType.social_media, 45,
          SourceType.other, 40);

  private static final Map<LeadStage, Integer> STAGE_SCORES =
      Map.ofEntries(
          Map.entry(LeadStage.fresh, 10),
          Map.entry(LeadStage.contacted, 25),
          Map.entry(LeadStage.qualified, 45),
          Map.entry(LeadStage.site_visit_scheduled, 55),
          Map.entry(LeadStage.site_visited, 70),
          Map.entry(LeadStage.negotiation, 85),
          Map.entry(LeadStage.booking, 95),
          Map.entry(LeadStage.booked, 100),
          Map.entry(LeadStage.lost, 0),
          Map.entry(LeadStage.junk, 0));

  private static final int SCORE_JUMP_THRESHOLD = 15;

  private final LeadRepository leadRepository;
  private final LeadScoreRepository scoreRepository;
  private final CallLogRepository callLogRepository;
  private final WhatsAppMessageRepository whatsAppMessageRepository;
  private final SiteVisitRepository siteVisitRepository;
  private final LeadNoteRepository noteRepository;
  private final LeadSourceRepository leadSourceRepository;
  private final ProjectRepository projectRepository;
  private final ObjectMapper objectMapper;
  private final NudgeService nudgeService;

  public LeadScoringService(
      LeadRepository leadRepository,
      LeadScoreRepository scoreRepository,
      CallLogRepository callLogRepository,
      WhatsAppMessageRepository whatsAppMessageRepository,
      SiteVisitRepository siteVisitRepository,
      LeadNoteRepository noteRepository,
      LeadSourceRepository leadSourceRepository,
      ProjectRepository projectRepository,
      ObjectMapper objectMapper,
      NudgeService nudgeService) {
    this.leadRepository = leadRepository;
    this.scoreRepository = scoreRepository;
    this.callLogRepository = callLogRepository;
    this.whatsAppMessageRepository = whatsAppMessageRepository;
    this.siteVisitRepository = siteVisitRepository;
    this.noteRepository = noteRepository;
    this.leadSourceRepository = leadSourceRepository;
    this.projectRepository = projectRepository;
    this.objectMapper = objectMapper;
    this.nudgeService = nudgeService;
  }

  @Transactional
  public LeadScore calculateAndSave(UUID leadId, UUID tenantId) {
    Lead lead =
        leadRepository
            .findByIdAndTenantId(leadId, tenantId)
            .orElseThrow(
                () ->
                    new LeadException(
                        "Lead not found for scoring: " + leadId, HttpStatus.NOT_FOUND));

    // Terminal stage short-circuits
    if (lead.getCurrentStage() == LeadStage.booked) {
      return persistScore(lead, 100, LeadTemperature.hot, tenantId, terminalBreakdown("Booked"));
    }
    if (lead.getCurrentStage() == LeadStage.lost
        || lead.getCurrentStage() == LeadStage.junk) {
      return persistScore(lead, 0, LeadTemperature.cold, tenantId, terminalBreakdown("Lost/Junk"));
    }

    FactorDetail sourceDetail = computeSourceScore(lead, tenantId);
    FactorDetail engageDetail = computeEngagementScore(lead, tenantId);
    FactorDetail recencyDetail = computeRecencyScore(lead);
    FactorDetail stageDetail = computeStageScore(lead);
    FactorDetail budgetDetail = computeBudgetScore(lead, tenantId);

    int totalScore =
        sourceDetail.weightedScore()
            + engageDetail.weightedScore()
            + recencyDetail.weightedScore()
            + stageDetail.weightedScore()
            + budgetDetail.weightedScore();
    totalScore = Math.max(0, Math.min(100, totalScore));

    LeadTemperature tier = deriveTemperature(totalScore);

    ScoreFactorBreakdown breakdown =
        new ScoreFactorBreakdown(sourceDetail, engageDetail, recencyDetail, stageDetail, budgetDetail);

    return persistScore(lead, totalScore, tier, tenantId, breakdown);
  }

  @Transactional(readOnly = true)
  public List<LeadScoreResponse> getScoreHistory(UUID leadId) {
    return scoreRepository.findByLeadIdOrderByCalculatedAtDesc(leadId).stream()
        .map(LeadScoreResponse::fromEntity)
        .toList();
  }

  // ── Factor computations ──────────────────────────────────────────────

  private FactorDetail computeSourceScore(Lead lead, UUID tenantId) {
    int rawScore = 40; // default for unknown
    String reason = "No source data";

    if (lead.getSourceId() != null) {
      var sourceOpt = leadSourceRepository.findByIdAndTenantId(lead.getSourceId(), tenantId);
      if (sourceOpt.isPresent()) {
        LeadSource src = sourceOpt.get();
        rawScore = SOURCE_TYPE_SCORES.getOrDefault(src.getType(), 40);
        reason = src.getName() + " (" + src.getType().name() + ")";
      }
    } else if (lead.getSource() != null) {
      reason = lead.getSource();
      String lc = lead.getSource().toLowerCase();
      if (lc.contains("walk") || lc.contains("office")) rawScore = 90;
      else if (lc.contains("refer")) rawScore = 85;
      else if (lc.contains("channel") || lc.contains("cp")) rawScore = 75;
      else if (lc.contains("99acres") || lc.contains("magicbricks") || lc.contains("housing"))
        rawScore = 60;
      else if (lc.contains("google") || lc.contains("facebook") || lc.contains("meta"))
        rawScore = 50;
      else rawScore = 45;
    }

    int weighted = (int) Math.round(rawScore * W_SOURCE);
    return new FactorDetail("Source Quality", rawScore, W_SOURCE, weighted, reason);
  }

  private FactorDetail computeEngagementScore(Lead lead, UUID tenantId) {
    UUID leadId = lead.getId();

    long connectedCalls =
        callLogRepository.findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId).stream()
            .filter(c -> c.getDisposition() == CallDisposition.connected)
            .count();

    long inboundWhatsApp =
        whatsAppMessageRepository.findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(leadId)
            .stream()
            .filter(m -> m.getDirection() == MessageDirection.inbound)
            .count();

    long completedVisits =
        siteVisitRepository.findByLeadIdAndDeletedAtIsNullOrderByScheduledAtDesc(leadId).stream()
            .filter(v -> v.getStatus() == VisitStatus.done)
            .count();

    long noteCount =
        noteRepository.findByLeadIdAndTenantIdOrderByCreatedAtDesc(leadId, tenantId).size();

    int points =
        (int) (connectedCalls * 15 + inboundWhatsApp * 10 + completedVisits * 25 + noteCount * 5);
    int rawScore = Math.min(100, points);

    String reason =
        String.format(
            "%d calls, %d WhatsApp, %d visits, %d notes",
            connectedCalls, inboundWhatsApp, completedVisits, noteCount);

    int weighted = (int) Math.round(rawScore * W_ENGAGEMENT);
    return new FactorDetail("Engagement", rawScore, W_ENGAGEMENT, weighted, reason);
  }

  private FactorDetail computeRecencyScore(Lead lead) {
    Instant reference = lead.getLastContactedAt() != null
        ? lead.getLastContactedAt()
        : lead.getCreatedAt();

    long days = Duration.between(reference, Instant.now()).toDays();
    int rawScore;
    String reason;

    if (days <= 1) {
      rawScore = 100;
      reason = "Contacted today";
    } else if (days <= 3) {
      rawScore = 80;
      reason = days + " days since last contact";
    } else if (days <= 7) {
      rawScore = 60;
      reason = days + " days since last contact";
    } else if (days <= 14) {
      rawScore = 40;
      reason = days + " days since last contact";
    } else if (days <= 30) {
      rawScore = 20;
      reason = days + " days since last contact";
    } else {
      rawScore = 5;
      reason = days + " days since last contact (stale)";
    }

    int weighted = (int) Math.round(rawScore * W_RECENCY);
    return new FactorDetail("Recency", rawScore, W_RECENCY, weighted, reason);
  }

  private FactorDetail computeStageScore(Lead lead) {
    int rawScore = STAGE_SCORES.getOrDefault(lead.getCurrentStage(), 10);
    String reason = "Stage: " + lead.getCurrentStage().name();
    int weighted = (int) Math.round(rawScore * W_STAGE);
    return new FactorDetail("Pipeline Stage", rawScore, W_STAGE, weighted, reason);
  }

  private FactorDetail computeBudgetScore(Lead lead, UUID tenantId) {
    if (lead.getBudgetMax() == null || lead.getProjectId() == null) {
      int weighted = (int) Math.round(50 * W_BUDGET);
      return new FactorDetail("Budget Match", 50, W_BUDGET, weighted, "Insufficient data");
    }

    var projectOpt = projectRepository.findByIdAndTenantId(lead.getProjectId(), tenantId);
    if (projectOpt.isEmpty()
        || projectOpt.get().getPricePerSqftMin() == null
        || projectOpt.get().getPricePerSqftMax() == null) {
      int weighted = (int) Math.round(50 * W_BUDGET);
      return new FactorDetail("Budget Match", 50, W_BUDGET, weighted, "No project pricing data");
    }

    Project project = projectOpt.get();
    // Estimate unit price range: min sqft * min price to max sqft * max price
    // Assume typical units are 500-1500 sqft
    long estMinPrice = project.getPricePerSqftMin() * 500;
    long estMaxPrice = project.getPricePerSqftMax() * 1500;

    long budgetMin = lead.getBudgetMin() != null ? lead.getBudgetMin() : 0;
    long budgetMax = lead.getBudgetMax();

    int rawScore;
    String reason;
    if (budgetMax >= estMinPrice && budgetMin <= estMaxPrice) {
      rawScore = 100;
      reason = "Budget fits project pricing";
    } else if (budgetMax >= estMinPrice * 0.7 && budgetMin <= estMaxPrice * 1.3) {
      rawScore = 60;
      reason = "Budget partially overlaps";
    } else if (budgetMax >= estMinPrice * 0.5) {
      rawScore = 30;
      reason = "Budget is a near miss";
    } else {
      rawScore = 10;
      reason = "Budget far from project pricing";
    }

    int weighted = (int) Math.round(rawScore * W_BUDGET);
    return new FactorDetail("Budget Match", rawScore, W_BUDGET, weighted, reason);
  }

  // ── Helpers ──────────────────────────────────────────────────────────

  static LeadTemperature deriveTemperature(int score) {
    if (score >= HOT_THRESHOLD) return LeadTemperature.hot;
    if (score >= WARM_THRESHOLD) return LeadTemperature.warm;
    return LeadTemperature.cold;
  }

  private LeadScore persistScore(
      Lead lead,
      int totalScore,
      LeadTemperature tier,
      UUID tenantId,
      ScoreFactorBreakdown breakdown) {
    int previousScore = lead.getScore() != null ? lead.getScore() : 0;

    LeadScore record = new LeadScore();
    record.setTenantId(tenantId);
    record.setLeadId(lead.getId());
    record.setScore(totalScore);
    record.setTier(tier);
    record.setModelVersion(MODEL_VERSION);
    record.setCalculatedAt(Instant.now());
    try {
      record.setFactorsJson(objectMapper.writeValueAsString(breakdown));
    } catch (Exception e) {
      record.setFactorsJson("{}");
      log.error("Failed to serialize score factors for lead {}", lead.getId(), e);
    }
    record = scoreRepository.save(record);

    lead.setScore(totalScore);
    lead.setTemperature(tier);
    leadRepository.save(lead);

    // Fire score jump nudge if delta >= threshold
    int delta = totalScore - previousScore;
    if (delta >= SCORE_JUMP_THRESHOLD && lead.getAssignedToUserId() != null) {
      nudgeService.createNudge(
          tenantId,
          lead.getAssignedToUserId(),
          NotificationType.NUDGE_SCORE_JUMP,
          "Lead score jumped +" + delta,
          lead.getFullName()
              + " score increased from "
              + previousScore
              + " to "
              + totalScore
              + " ("
              + tier.name()
              + ")",
          "lead",
          lead.getId());
    }

    return record;
  }

  private ScoreFactorBreakdown terminalBreakdown(String stage) {
    return new ScoreFactorBreakdown(
        new FactorDetail("Source Quality", 0, 0, 0, stage + " — terminal"),
        new FactorDetail("Engagement", 0, 0, 0, stage + " — terminal"),
        new FactorDetail("Recency", 0, 0, 0, stage + " — terminal"),
        new FactorDetail("Pipeline Stage", 0, 0, 0, stage + " — terminal"),
        new FactorDetail("Budget Match", 0, 0, 0, stage + " — terminal"));
  }
}
