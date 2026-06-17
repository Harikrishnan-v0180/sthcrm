package in.thebotcompany.sthcrm.ai.controller;

import in.thebotcompany.sthcrm.ai.analysis.dto.CallAiAnalysisResponse;
import in.thebotcompany.sthcrm.ai.analysis.dto.UpdateAnalysisRequest;
import in.thebotcompany.sthcrm.ai.analysis.service.AnalysisService;
import in.thebotcompany.sthcrm.ai.transcription.dto.CallTranscriptResponse;
import in.thebotcompany.sthcrm.ai.transcription.service.TranscriptionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/calls")
@PreAuthorize("isAuthenticated()")
@Tag(name = "Call AI", description = "Call transcription and AI analysis")
public class CallAiController {

  private final TranscriptionService transcriptionService;
  private final AnalysisService analysisService;

  public CallAiController(
      TranscriptionService transcriptionService, AnalysisService analysisService) {
    this.transcriptionService = transcriptionService;
    this.analysisService = analysisService;
  }

  @GetMapping("/{callId}/transcript")
  @Operation(summary = "Get transcript for a call")
  public ResponseEntity<CallTranscriptResponse> getTranscript(
      @PathVariable UUID callId, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(transcriptionService.getTranscriptByCallId(callId));
  }

  @GetMapping("/{callId}/analysis")
  @Operation(summary = "Get AI analysis for a call")
  public ResponseEntity<CallAiAnalysisResponse> getAnalysis(
      @PathVariable UUID callId, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(analysisService.getAnalysisByCallId(callId));
  }

  @PutMapping("/{callId}/analysis")
  @Operation(summary = "Edit AI analysis summary")
  public ResponseEntity<CallAiAnalysisResponse> updateAnalysis(
      @PathVariable UUID callId,
      @Valid @RequestBody UpdateAnalysisRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(analysisService.updateAnalysis(callId, request, currentUserId));
  }
}
