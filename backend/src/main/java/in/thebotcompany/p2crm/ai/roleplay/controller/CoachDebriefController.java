package in.thebotcompany.p2crm.ai.roleplay.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.dto.CoachReflectionRequest;
import in.thebotcompany.p2crm.ai.roleplay.dto.DebriefSessionResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.DebriefTurnResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.RetryAttemptRequest;
import in.thebotcompany.p2crm.ai.roleplay.dto.RetryAttemptResponse;
import in.thebotcompany.p2crm.ai.roleplay.dto.WeakTurnResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefSession;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachDebriefTurn;
import in.thebotcompany.p2crm.ai.roleplay.entity.CoachRetryAttempt;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachDebriefService;
import in.thebotcompany.p2crm.ai.roleplay.service.CoachDebriefService.DebriefState;
import in.thebotcompany.p2crm.ai.roleplay.tts.CoachDebriefTtsService;
import in.thebotcompany.p2crm.ai.roleplay.tts.GeneratedAudio;
import in.thebotcompany.p2crm.ai.service.AiException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/roleplay")
@Tag(name = "Coach Debrief", description = "AI Coach post-session coaching conversations")
public class CoachDebriefController {

  private static final Logger log = LoggerFactory.getLogger(CoachDebriefController.class);

  private final CoachDebriefService debriefService;
  private final CoachDebriefTtsService ttsService;
  private final ObjectMapper objectMapper;

  public CoachDebriefController(
      CoachDebriefService debriefService,
      CoachDebriefTtsService ttsService,
      ObjectMapper objectMapper) {
    this.debriefService = debriefService;
    this.ttsService = ttsService;
    this.objectMapper = objectMapper;
  }

  @PostMapping("/sessions/{sessionId}/debrief")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Create or retrieve the AI Coach Debrief for a completed session")
  public ResponseEntity<DebriefSessionResponse> createOrGetDebrief(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    DebriefState state = debriefService.createOrGetDebrief(sessionId, currentUserId);
    return ResponseEntity.ok(DebriefSessionResponse.fromState(state, objectMapper));
  }

  @GetMapping("/sessions/{sessionId}/debrief")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get the existing AI Coach Debrief for a session")
  public ResponseEntity<DebriefSessionResponse> getDebrief(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    DebriefState state = debriefService.getDebrief(sessionId, currentUserId);
    return ResponseEntity.ok(DebriefSessionResponse.fromState(state, objectMapper));
  }

  @GetMapping("/sessions/{sessionId}/weak-turns")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "List weak turns detected from the evaluation")
  public ResponseEntity<List<WeakTurnResponse>> getWeakTurns(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {
    List<WeakTurnResponse> turns = debriefService.getWeakTurns(sessionId, currentUserId)
        .stream().map(WeakTurnResponse::fromWeakTurn).toList();
    return ResponseEntity.ok(turns);
  }

  @PostMapping("/debriefs/{debriefId}/turns")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Submit an employee reflection and receive the AI coach response")
  public ResponseEntity<List<DebriefTurnResponse>> submitReflection(
      @PathVariable UUID debriefId,
      @Valid @RequestBody CoachReflectionRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    List<CoachDebriefTurn> turns = debriefService.processReflection(
        debriefId, currentUserId, request.text(),
        request.requestedCategory(), request.idempotencyKey());
    List<DebriefTurnResponse> response = turns.stream()
        .map(DebriefTurnResponse::fromEntity).toList();
    return ResponseEntity.ok(response);
  }

  @PostMapping("/debriefs/{debriefId}/retry")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Submit an improved retry response for scoring")
  public ResponseEntity<RetryAttemptResponse> submitRetry(
      @PathVariable UUID debriefId,
      @Valid @RequestBody RetryAttemptRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    CoachRetryAttempt attempt = debriefService.submitRetry(
        debriefId, currentUserId,
        request.originalRoleplayTurnId(),
        request.improvedResponse(),
        request.idempotencyKey());
    return ResponseEntity.ok(RetryAttemptResponse.fromEntity(attempt, objectMapper));
  }

  /**
   * Synthesises a stored COACH turn and returns the audio.
   *
   * <p>POST /api/v1/roleplay/debriefs/{debriefId}/turns/{turnId}/tts
   * <br>Response: {@code audio/wav} binary, no JSON wrapper.
   *
   * <p>Security: text and voice profile are loaded from persisted rows — the browser
   * cannot supply or override them.  The Sarvam API key is never returned.
   */
  @PostMapping(value = "/debriefs/{debriefId}/turns/{turnId}/tts",
      produces = {"audio/wav", "audio/mpeg"})
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Synthesise a stored AI Coach turn via Sarvam TTS")
  public ResponseEntity<byte[]> synthesiseCoachTurn(
      @PathVariable UUID debriefId,
      @PathVariable UUID turnId,
      @AuthenticationPrincipal UUID currentUserId) {
    try {
      GeneratedAudio audio = ttsService.generate(debriefId, turnId, currentUserId);
      return ResponseEntity.ok()
          .contentType(MediaType.parseMediaType(audio.mimeType()))
          .cacheControl(CacheControl.noStore().mustRevalidate())
          .header("Content-Disposition", "inline; filename=\"coach-turn.wav\"")
          .header("X-TTS-Provider", "SARVAM")
          .contentLength(audio.bytes().length)
          .body(audio.bytes());
    } catch (AiException ex) {
      log.warn("[COACH-TTS] debriefId={} turnId={} failed: {}", debriefId, turnId, ex.getMessage());
      throw new ResponseStatusException(ex.getStatus(), ex.getMessage());
    }
  }

  @PostMapping("/debriefs/{debriefId}/complete")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Complete the coaching debrief session")
  public ResponseEntity<DebriefSessionResponse> completeDebrief(
      @PathVariable UUID debriefId,
      @AuthenticationPrincipal UUID currentUserId) {
    CoachDebriefSession debrief = debriefService.completeDebrief(debriefId, currentUserId);
    DebriefState state = debriefService.getDebrief(debrief.getRoleplaySessionId(), currentUserId);
    return ResponseEntity.ok(DebriefSessionResponse.fromState(state, objectMapper));
  }
}
