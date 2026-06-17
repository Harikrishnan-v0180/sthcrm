package in.thebotcompany.sthcrm.gamification.controller;

import in.thebotcompany.sthcrm.gamification.dto.GamificationSummaryResponse;
import in.thebotcompany.sthcrm.gamification.dto.LeaderboardRankingResponse;
import in.thebotcompany.sthcrm.gamification.dto.MyAchievementsResponse;
import in.thebotcompany.sthcrm.gamification.dto.StreakResponse;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardCycle;
import in.thebotcompany.sthcrm.gamification.enums.LeaderboardMetric;
import in.thebotcompany.sthcrm.gamification.service.AchievementService;
import in.thebotcompany.sthcrm.gamification.service.LeaderboardService;
import in.thebotcompany.sthcrm.gamification.service.StreakService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/gamification")
@Tag(name = "Gamification", description = "Leaderboards, achievements, and streaks")
public class LeaderboardController {

  private final LeaderboardService leaderboardService;
  private final AchievementService achievementService;
  private final StreakService streakService;

  public LeaderboardController(
      LeaderboardService leaderboardService,
      AchievementService achievementService,
      StreakService streakService) {
    this.leaderboardService = leaderboardService;
    this.achievementService = achievementService;
    this.streakService = streakService;
  }

  @GetMapping("/leaderboard")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE')")
  @Operation(summary = "Get leaderboard rankings for a metric and cycle")
  public ResponseEntity<List<LeaderboardRankingResponse>> getRankings(
      @RequestParam LeaderboardMetric metric,
      @RequestParam LeaderboardCycle cycle) {
    return ResponseEntity.ok(leaderboardService.getRankings(metric, cycle));
  }

  @GetMapping("/leaderboard/me")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE')")
  @Operation(summary = "Get my gamification summary (rank, achievements, streaks)")
  public ResponseEntity<GamificationSummaryResponse> getMySummary(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(leaderboardService.getMyGamificationSummary(currentUserId));
  }

  @GetMapping("/achievements")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE')")
  @Operation(summary = "Get my achievement progress")
  public ResponseEntity<MyAchievementsResponse> getMyAchievements(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(achievementService.getMyAchievements(currentUserId));
  }

  @GetMapping("/streaks")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE')")
  @Operation(summary = "Get my current streaks")
  public ResponseEntity<List<StreakResponse>> getMyStreaks(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(streakService.getMyStreaks(currentUserId));
  }
}
