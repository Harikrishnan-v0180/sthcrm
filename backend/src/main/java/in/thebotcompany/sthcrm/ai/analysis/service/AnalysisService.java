package in.thebotcompany.sthcrm.ai.analysis.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.analysis.dto.CallAiAnalysisResponse;
import in.thebotcompany.sthcrm.ai.analysis.dto.LlmAnalysisResult;
import in.thebotcompany.sthcrm.ai.analysis.dto.UpdateAnalysisRequest;
import in.thebotcompany.sthcrm.ai.analysis.entity.CallAiAnalysis;
import in.thebotcompany.sthcrm.ai.analysis.entity.CustomerIntent;
import in.thebotcompany.sthcrm.ai.analysis.repo.CallAiAnalysisRepository;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.ai.transcription.entity.CallTranscript;
import in.thebotcompany.sthcrm.ai.transcription.repo.CallTranscriptRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.telephony.repo.CallLogRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalysisService {

  private static final Logger log = LoggerFactory.getLogger(AnalysisService.class);
  private static final ObjectMapper MAPPER = new ObjectMapper();

  private final CallAiAnalysisRepository analysisRepository;
  private final CallTranscriptRepository transcriptRepository;
  private final CallLogRepository callLogRepository;
  private final LlmProviderClient llmProviderClient;

  public AnalysisService(
      CallAiAnalysisRepository analysisRepository,
      CallTranscriptRepository transcriptRepository,
      CallLogRepository callLogRepository,
      LlmProviderClient llmProviderClient) {
    this.analysisRepository = analysisRepository;
    this.transcriptRepository = transcriptRepository;
    this.callLogRepository = callLogRepository;
    this.llmProviderClient = llmProviderClient;
  }

  @Transactional
  public CallAiAnalysis processAnalysis(UUID callLogId, UUID transcriptId, UUID tenantId) {
    Optional<CallAiAnalysis> existing =
        analysisRepository.findByCallLogIdAndDeletedAtIsNull(callLogId);
    if (existing.isPresent()) {
      log.info("Analysis already exists for callLogId={}", callLogId);
      return existing.get();
    }

    CallTranscript transcript =
        transcriptRepository
            .findById(transcriptId)
            .orElseThrow(() -> new AiException("Transcript not found", HttpStatus.NOT_FOUND));

    LlmAnalysisResult result =
        llmProviderClient.analyzeTranscript(
            transcript.getTranscriptText(), transcript.getLanguageDetected());

    CallAiAnalysis analysis = new CallAiAnalysis();
    analysis.setTenantId(tenantId);
    analysis.setCallLogId(callLogId);
    analysis.setTranscriptId(transcriptId);
    analysis.setSummaryText(result.summaryText());
    analysis.setCustomerIntent(result.customerIntent());
    analysis.setKeyQuestionsJson(toJson(result.keyQuestions()));
    analysis.setKeyObjectionsJson(toJson(result.keyObjections()));
    analysis.setAgreedNextStepsJson(toJson(result.agreedNextSteps()));
    analysis.setSuggestedDisposition(result.suggestedDisposition());
    analysis.setSuggestedNextAction(result.suggestedNextAction());
    analysis.setQualityScore(result.qualityScore());
    analysis.setQualityBreakdownJson(result.qualityBreakdownJson());
    analysis.setLlmProvider(llmProviderClient.getProvider());
    analysis.setLlmModel(result.model());
    analysis.setLlmCostPaise(result.costPaise());

    analysis = analysisRepository.save(analysis);
    log.info("Analysis completed for callLogId={}, qualityScore={}", callLogId, result.qualityScore());
    return analysis;
  }

  @Transactional(readOnly = true)
  public CallAiAnalysisResponse getAnalysisByCallId(UUID callId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    callLogRepository
        .findByIdAndTenantId(callId, tenantId)
        .orElseThrow(() -> new AiException("Call not found", HttpStatus.NOT_FOUND));

    CallAiAnalysis analysis =
        analysisRepository
            .findByCallLogIdAndDeletedAtIsNull(callId)
            .orElseThrow(
                () -> new AiException("Analysis not available", HttpStatus.NOT_FOUND));

    return CallAiAnalysisResponse.fromEntity(analysis);
  }

  @Transactional
  public CallAiAnalysisResponse updateAnalysis(
      UUID callId, UpdateAnalysisRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    callLogRepository
        .findByIdAndTenantId(callId, tenantId)
        .orElseThrow(() -> new AiException("Call not found", HttpStatus.NOT_FOUND));

    CallAiAnalysis analysis =
        analysisRepository
            .findByCallLogIdAndDeletedAtIsNull(callId)
            .orElseThrow(
                () -> new AiException("Analysis not available", HttpStatus.NOT_FOUND));

    analysis.setSummaryText(request.summaryText());
    if (request.customerIntent() != null) {
      analysis.setCustomerIntent(CustomerIntent.valueOf(request.customerIntent()));
    }
    if (request.keyObjections() != null) {
      analysis.setKeyObjectionsJson(toJson(request.keyObjections()));
    }
    if (request.agreedNextSteps() != null) {
      analysis.setAgreedNextStepsJson(toJson(request.agreedNextSteps()));
    }
    if (request.suggestedDisposition() != null) {
      analysis.setSuggestedDisposition(request.suggestedDisposition());
    }
    if (request.suggestedNextAction() != null) {
      analysis.setSuggestedNextAction(request.suggestedNextAction());
    }
    analysis.setEditedByUserId(currentUserId);
    analysis.setEditedAt(Instant.now());

    analysis = analysisRepository.save(analysis);
    return CallAiAnalysisResponse.fromEntity(analysis);
  }

  @Transactional(readOnly = true)
  public Double getAverageQualityForExecutive(UUID executiveUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return analysisRepository.findAverageQualityByExecutive(tenantId, executiveUserId);
  }

  private String toJson(List<String> list) {
    if (list == null) {
      return "[]";
    }
    try {
      return MAPPER.writeValueAsString(list);
    } catch (Exception e) {
      return "[]";
    }
  }
}
