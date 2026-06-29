package in.thebotcompany.p2crm.ai.roleplay.builder.controller;

import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderAnalyseRequest;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderAnalyseRequest.MeRequest;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderCustomiseRequest;
import in.thebotcompany.p2crm.ai.roleplay.builder.dto.BuilderRunResponse;
import in.thebotcompany.p2crm.ai.roleplay.builder.service.RolePlaySessionBuilderService;
import in.thebotcompany.p2crm.ai.roleplay.dto.SessionResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay/session-builder")
@Tag(name = "Session Builder", description = "AI-powered session builder that analyses performance and creates targeted role-play sessions")
public class RolePlaySessionBuilderController {

  private final RolePlaySessionBuilderService builderService;

  public RolePlaySessionBuilderController(RolePlaySessionBuilderService builderService) {
    this.builderService = builderService;
  }

  // ── Self-service /me/* endpoints (employee resolves from JWT — no client-supplied employeeId) ──

  @PostMapping("/me/analyse")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Analyse the authenticated employee's own performance (self-service)")
  public ResponseEntity<BuilderRunResponse> analyseMe(
      @RequestBody MeRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.analyseMe(request, currentUserId));
  }

  @GetMapping("/me/{builderRunId}")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get a builder run — only if it belongs to the authenticated employee")
  public ResponseEntity<BuilderRunResponse> getBuilderRunForMe(
      @PathVariable UUID builderRunId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.getBuilderRunForMe(builderRunId, currentUserId));
  }

  @PatchMapping("/me/{builderRunId}/recommendation")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Customise the authenticated employee's session recommendation")
  public ResponseEntity<BuilderRunResponse> customiseForMe(
      @PathVariable UUID builderRunId,
      @RequestBody BuilderCustomiseRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.customiseForMe(builderRunId, request, currentUserId));
  }

  @PostMapping("/me/{builderRunId}/create-session")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Create a role-play session for the authenticated employee")
  public ResponseEntity<SessionResponse> createSessionForMe(
      @PathVariable UUID builderRunId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.createSessionForMe(builderRunId, currentUserId));
  }

  // ── Manager/admin endpoints (keep for future team-training feature) ────────

  @PostMapping("/analyse")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Analyse employee performance and generate a session recommendation")
  public ResponseEntity<BuilderRunResponse> analyse(
      @RequestBody BuilderAnalyseRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.analyse(request, currentUserId));
  }

  @GetMapping("/{builderRunId}")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Get a builder run and its recommendation")
  public ResponseEntity<BuilderRunResponse> getBuilderRun(
      @PathVariable UUID builderRunId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.getBuilderRun(builderRunId, currentUserId));
  }

  @PatchMapping("/{builderRunId}/customise")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Customise a session recommendation")
  public ResponseEntity<BuilderRunResponse> customise(
      @PathVariable UUID builderRunId,
      @RequestBody BuilderCustomiseRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.customise(builderRunId, request, currentUserId));
  }

  @PostMapping("/{builderRunId}/create-session")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Create a role-play session from the recommendation")
  public ResponseEntity<SessionResponse> createSession(
      @PathVariable UUID builderRunId,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(builderService.createSession(builderRunId, currentUserId));
  }
}
