package in.thebotcompany.sthcrm.dashboard.controller;

import in.thebotcompany.sthcrm.dashboard.dto.SpeedSummaryResponse;
import in.thebotcompany.sthcrm.dashboard.service.SpeedSummaryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/dashboard")
@Tag(name = "Dashboard", description = "Executive and manager dashboards")
public class SpeedSummaryController {

  private final SpeedSummaryService speedSummaryService;

  public SpeedSummaryController(SpeedSummaryService speedSummaryService) {
    this.speedSummaryService = speedSummaryService;
  }

  @GetMapping("/speed-summary")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(summary = "Aggregated bookings, collections, and construction data for Speed AI")
  public ResponseEntity<SpeedSummaryResponse> speedSummary(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(speedSummaryService.getSummary());
  }
}
