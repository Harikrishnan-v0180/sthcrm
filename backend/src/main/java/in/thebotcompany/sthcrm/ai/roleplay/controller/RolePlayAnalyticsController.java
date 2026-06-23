package in.thebotcompany.sthcrm.ai.roleplay.controller;

import in.thebotcompany.sthcrm.ai.roleplay.dto.CategoryScoreResponse;
import in.thebotcompany.sthcrm.ai.roleplay.dto.SessionResponse;
import in.thebotcompany.sthcrm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.sthcrm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay/analytics")
@Tag(name = "Role-Play Analytics", description = "Manager analytics for role-play sessions")
public class RolePlayAnalyticsController {

  private final RolePlaySessionRepository sessionRepository;
  private final RolePlayCategoryScoreRepository categoryScoreRepository;

  public RolePlayAnalyticsController(
      RolePlaySessionRepository sessionRepository,
      RolePlayCategoryScoreRepository categoryScoreRepository) {
    this.sessionRepository = sessionRepository;
    this.categoryScoreRepository = categoryScoreRepository;
  }

  @GetMapping("/overview")
  @PreAuthorize("hasAnyAuthority('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Get overview analytics: total sessions, average score, completion rate")
  public ResponseEntity<Map<String, Object>> getOverview(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {

    UUID tenantId = TenantContextHolder.getTenantId();

    long totalCompleted = sessionRepository.countByTenantIdAndStatusAndDeletedAtIsNull(
        tenantId, RolePlayStatus.COMPLETED);

    Double avgScore = sessionRepository.findAverageScore(tenantId, employeeId, projectId, from, to);

    Map<String, Object> overview = new HashMap<>();
    overview.put("totalCompleted", totalCompleted);
    overview.put("averageScore", avgScore != null ? Math.round(avgScore) : 0);
    return ResponseEntity.ok(overview);
  }

  @GetMapping("/sessions")
  @PreAuthorize("hasAnyAuthority('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "List all sessions with filters (manager view)")
  public ResponseEntity<Page<SessionResponse>> listSessions(
      @RequestParam(required = false) UUID employeeId,
      @RequestParam(required = false) UUID projectId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
      @AuthenticationPrincipal UUID currentUserId,
      Pageable pageable) {

    UUID tenantId = TenantContextHolder.getTenantId();
    return ResponseEntity.ok(
        sessionRepository.findFiltered(tenantId, employeeId, projectId, from, to, pageable)
            .map(session -> {
              var turns = List.<in.thebotcompany.sthcrm.ai.roleplay.dto.TurnResponse>of();
              return SessionResponse.fromEntity(session, "", "", turns);
            }));
  }

  @GetMapping("/category-scores")
  @PreAuthorize("hasAnyAuthority('SUPER_ADMIN','SALES_HEAD','SALES_MANAGER','TEAM_LEAD','AUDITOR')")
  @Operation(summary = "Get category scores for a session (manager view)")
  public ResponseEntity<List<CategoryScoreResponse>> getCategoryScores(
      @RequestParam UUID sessionId) {
    return ResponseEntity.ok(
        categoryScoreRepository.findBySessionId(sessionId)
            .stream().map(cs -> CategoryScoreResponse.fromEntity(cs, List.of())).toList());
  }
}
