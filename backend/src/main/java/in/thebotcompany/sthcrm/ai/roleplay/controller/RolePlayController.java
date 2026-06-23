package in.thebotcompany.sthcrm.ai.roleplay.controller;

import in.thebotcompany.sthcrm.ai.roleplay.dto.CreateSessionRequest;
import in.thebotcompany.sthcrm.ai.roleplay.dto.EvaluationResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.PersonaResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.ScenarioResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SubmitTurnRequest;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnPairResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.TurnResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.EvaluationStatus;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayConversationOrchestrator;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayEvaluationService;
import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlaySessionService;
import in.thebotcompany.sthcrm.ai.service.AiException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay")
@Tag(name = "Role-Play Mentor", description = "AI-powered sales role-play training with live voice conversation")
public class RolePlayController {

  private final RolePlaySessionService sessionService;
  private final RolePlayConversationOrchestrator orchestrator;
  private final RolePlayEvaluationService evaluationService;

  public RolePlayController(
      RolePlaySessionService sessionService,
      RolePlayConversationOrchestrator orchestrator,
      RolePlayEvaluationService evaluationService) {
    this.sessionService = sessionService;
    this.orchestrator = orchestrator;
    this.evaluationService = evaluationService;
  }

  // ── Setup data ──────────────────────────────────────────────────────────────

  @GetMapping("/scenarios")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "List available role-play scenarios")
  public ResponseEntity<List<ScenarioResponse>> listScenarios() {
    return ResponseEntity.ok(sessionService.listScenarios());
  }

  @GetMapping("/personas")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "List available buyer personas")
  public ResponseEntity<List<PersonaResponse>> listPersonas() {
    return ResponseEntity.ok(sessionService.listPersonas());
  }

  // ── Session lifecycle ────────────────────────────────────────────────────────

  @PostMapping("/sessions")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Create a new role-play session")
  public ResponseEntity<SessionResponse> createSession(
      @Valid @RequestBody CreateSessionRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(sessionService.createSession(request, currentUserId));
  }

  @PostMapping("/sessions/{sessionId}/start")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Start a session and optionally generate the AI opening turn")
  public ResponseEntity<SessionResponse> startSession(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(sessionService.startSession(sessionId, currentUserId));
  }

  @PostMapping("/sessions/{sessionId}/opening")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Generate the AI opening customer turn (AI-starts sessions)")
  public ResponseEntity<TurnResponse> generateOpening(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    sessionService.getSession(sessionId, currentUserId);
    return ResponseEntity.ok(orchestrator.generateOpeningTurn(sessionId));
  }

  @PostMapping("/sessions/{sessionId}/turns")
  @PreAuthorize("isAuthenticated()")
  @Operation(
      summary = "Submit employee turn and receive AI customer reply",
      description = "Idempotency key prevents duplicate Gemini calls for the same employee speech.")
  public ResponseEntity<TurnPairResponse> submitTurn(
      @PathVariable UUID sessionId,
      @Valid @RequestBody SubmitTurnRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(orchestrator.handleEmployeeTurn(sessionId, currentUserId, request));
  }

  @PostMapping("/sessions/{sessionId}/pause")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Pause a session")
  public ResponseEntity<SessionResponse> pauseSession(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(sessionService.pauseSession(sessionId, currentUserId));
  }

  @PostMapping("/sessions/{sessionId}/resume")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Resume a paused session")
  public ResponseEntity<SessionResponse> resumeSession(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(sessionService.resumeSession(sessionId, currentUserId));
  }

  @PostMapping("/sessions/{sessionId}/complete")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Complete a session and trigger evaluation")
  public ResponseEntity<SessionResponse> completeSession(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    orchestrator.completeAndEvaluate(sessionId, currentUserId);
    return ResponseEntity.ok(sessionService.getSession(sessionId, currentUserId));
  }

  @GetMapping("/sessions/{sessionId}")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get session details with full transcript")
  public ResponseEntity<SessionResponse> getSession(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(sessionService.getSession(sessionId, currentUserId));
  }

  @GetMapping("/sessions")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "List my role-play sessions")
  public ResponseEntity<Page<SessionResponse>> listMySessions(
      @AuthenticationPrincipal UUID currentUserId,
      Pageable pageable) {
    return ResponseEntity.ok(sessionService.listMySessions(currentUserId, pageable));
  }

  // ── Evaluation ───────────────────────────────────────────────────────────────

  @GetMapping("/sessions/{sessionId}/evaluation")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get the evaluation report for a completed session")
  public ResponseEntity<?> getEvaluation(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    SessionResponse session = sessionService.getSession(sessionId, currentUserId);
    try {
      return ResponseEntity.ok(evaluationService.getEvaluation(sessionId));
    } catch (AiException ex) {
      if (ex.getStatus() == HttpStatus.NOT_FOUND) {
        EvaluationStatus evalStatus = session.evaluationStatus();
        if (evalStatus == EvaluationStatus.QUEUED
            || evalStatus == EvaluationStatus.IN_PROGRESS
            || evalStatus == EvaluationStatus.PENDING) {
          return ResponseEntity.accepted()
              .body(Map.of("evaluationStatus", evalStatus.name(),
                  "message", "Evaluation is being processed"));
        }
      }
      throw ex;
    }
  }

  @PostMapping("/sessions/{sessionId}/evaluation/retry")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Re-queue evaluation for a completed session whose evaluation failed")
  public ResponseEntity<Map<String, Object>> retryEvaluation(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    sessionService.getSession(sessionId, currentUserId);
    evaluationService.retryEvaluation(sessionId);
    return ResponseEntity.ok(
        Map.of("message", "Evaluation retry queued", "evaluationStatus", "QUEUED"));
  }
}
