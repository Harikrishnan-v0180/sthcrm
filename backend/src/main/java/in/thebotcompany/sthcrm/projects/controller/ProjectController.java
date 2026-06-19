package in.thebotcompany.sthcrm.projects.controller;

import in.thebotcompany.sthcrm.projects.dto.CreateProjectRequest;
import in.thebotcompany.sthcrm.projects.dto.CreateTowerRequest;
import in.thebotcompany.sthcrm.projects.dto.InventorySummaryResponse;
import in.thebotcompany.sthcrm.projects.dto.ProjectKnowledgeRequest;
import in.thebotcompany.sthcrm.projects.dto.ProjectKnowledgeResponse;
import in.thebotcompany.sthcrm.projects.dto.ProjectResponse;
import in.thebotcompany.sthcrm.projects.dto.TowerResponse;
import in.thebotcompany.sthcrm.projects.dto.UnitResponse;
import in.thebotcompany.sthcrm.projects.dto.UpdateProjectRequest;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.service.ProjectService;
import in.thebotcompany.sthcrm.projects.service.UnitService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/projects")
@Tag(name = "Projects", description = "Project and tower management")
public class ProjectController {

  private final ProjectService projectService;
  private final UnitService unitService;

  public ProjectController(ProjectService projectService, UnitService unitService) {
    this.projectService = projectService;
    this.unitService = unitService;
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE')")
  @Operation(summary = "List projects with optional status filter")
  public ResponseEntity<Page<ProjectResponse>> listProjects(
      @RequestParam(required = false) ProjectStatus status,
      @RequestParam(required = false, defaultValue = "false") boolean archived,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(projectService.listProjects(status, archived, pageable));
  }

  @PostMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a new project")
  public ResponseEntity<ProjectResponse> createProject(
      @Valid @RequestBody CreateProjectRequest request) {
    ProjectResponse response = projectService.createProject(request);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @GetMapping("/{id}")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'PORTAL_SERVICE')")
  @Operation(summary = "Get project by ID")
  public ResponseEntity<ProjectResponse> getProject(@PathVariable UUID id) {
    return ResponseEntity.ok(projectService.getProject(id));
  }

  @PatchMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Update an existing project")
  public ResponseEntity<ProjectResponse> updateProject(
      @PathVariable UUID id, @RequestBody UpdateProjectRequest request) {
    return ResponseEntity.ok(projectService.updateProject(id, request));
  }

  @PostMapping("/{id}/archive")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Archive a project — hides it from the active list but preserves history")
  public ResponseEntity<ProjectResponse> archiveProject(@PathVariable UUID id) {
    return ResponseEntity.ok(projectService.archiveProject(id));
  }

  @PostMapping("/{id}/unarchive")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Restore a previously archived project")
  public ResponseEntity<ProjectResponse> unarchiveProject(@PathVariable UUID id) {
    return ResponseEntity.ok(projectService.unarchiveProject(id));
  }

  @GetMapping("/{id}/knowledge")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'TELE_CALLER', 'CP_MANAGER', 'PORTAL_SERVICE')")
  @Operation(summary = "Get the Sales Knowledge questionnaire for a project")
  public ResponseEntity<ProjectKnowledgeResponse> getKnowledge(@PathVariable UUID id) {
    return ResponseEntity.ok(projectService.getKnowledge(id));
  }

  @org.springframework.web.bind.annotation.PutMapping("/{id}/knowledge")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(
      summary = "Save the Sales Knowledge questionnaire for a project",
      description =
          "Free-form JSON blob — the frontend owns the shape. Persisted in the"
              + " projects.sales_knowledge JSONB column. AI Mentor reads this"
              + " when answering project-specific questions.")
  public ResponseEntity<ProjectKnowledgeResponse> updateKnowledge(
      @PathVariable UUID id,
      @jakarta.validation.Valid @org.springframework.web.bind.annotation.RequestBody
          ProjectKnowledgeRequest request,
      @org.springframework.security.core.annotation.AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(projectService.updateKnowledge(id, request, currentUserId));
  }

  @GetMapping("/{projectId}/towers")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'PORTAL_SERVICE')")
  @Operation(summary = "List towers for a project")
  public ResponseEntity<List<TowerResponse>> listTowers(@PathVariable UUID projectId) {
    return ResponseEntity.ok(projectService.listTowers(projectId));
  }

  @PostMapping("/{projectId}/towers")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Create a tower in a project")
  public ResponseEntity<TowerResponse> createTower(
      @PathVariable UUID projectId, @Valid @RequestBody CreateTowerRequest request) {
    TowerResponse response = projectService.createTower(projectId, request);
    return ResponseEntity.status(HttpStatus.CREATED).body(response);
  }

  @GetMapping("/{projectId}/inventory-summary")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'PORTAL_SERVICE')")
  @Operation(summary = "Get inventory summary for a project")
  public ResponseEntity<InventorySummaryResponse> getInventorySummary(
      @PathVariable UUID projectId) {
    return ResponseEntity.ok(unitService.getInventorySummary(projectId));
  }

  @GetMapping("/{projectId}/units")
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD',"
          + " 'SALES_EXECUTIVE', 'PORTAL_SERVICE')")
  @Operation(summary = "List units for a project with filters")
  public ResponseEntity<Page<UnitResponse>> listUnits(
      @PathVariable UUID projectId,
      @RequestParam(required = false) UUID towerId,
      @RequestParam(required = false) UnitStatus status,
      @RequestParam(required = false) Integer floor,
      @PageableDefault(size = 50) Pageable pageable) {
    return ResponseEntity.ok(unitService.listUnits(projectId, towerId, status, floor, pageable));
  }
}
