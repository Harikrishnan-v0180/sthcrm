package in.thebotcompany.sthcrm.projects.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.projects.dto.CreateProjectRequest;
import in.thebotcompany.sthcrm.projects.dto.CreateTowerRequest;
import in.thebotcompany.sthcrm.projects.dto.ProjectKnowledgeRequest;
import in.thebotcompany.sthcrm.projects.dto.ProjectKnowledgeResponse;
import in.thebotcompany.sthcrm.projects.dto.ProjectResponse;
import in.thebotcompany.sthcrm.projects.dto.TowerResponse;
import in.thebotcompany.sthcrm.projects.dto.UpdateProjectRequest;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.entity.Tower;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.projects.repo.TowerRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProjectService {

  private final ProjectRepository projectRepository;
  private final TowerRepository towerRepository;

  public ProjectService(ProjectRepository projectRepository, TowerRepository towerRepository) {
    this.projectRepository = projectRepository;
    this.towerRepository = towerRepository;
  }

  @Transactional(readOnly = true)
  public Page<ProjectResponse> listProjects(
      ProjectStatus status, boolean archivedOnly, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return projectRepository
        .findAllByTenantIdAndOptionalStatus(tenantId, status, archivedOnly, pageable)
        .map(ProjectResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public ProjectResponse getProject(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
    return ProjectResponse.fromEntity(project);
  }

  @Transactional
  public ProjectResponse createProject(CreateProjectRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    projectRepository
        .findByTenantIdAndCode(tenantId, request.code())
        .ifPresent(
            existing -> {
              throw new ProjectException(
                  "A project with code '" + request.code() + "' already exists");
            });

    Project project = new Project();
    project.setTenantId(tenantId);
    project.setName(request.name());
    project.setCode(request.code());
    project.setReraNumber(request.reraNumber());
    project.setAddress(request.address());
    project.setCity(request.city());
    project.setState(request.state());
    project.setStatus(request.status() != null ? request.status() : ProjectStatus.planning);
    project.setLaunchDate(request.launchDate());
    project.setPossessionDate(request.possessionDate());
    project.setBrochureUrl(request.brochureUrl());
    project.setMasterPlanUrl(request.masterPlanUrl());
    project.setPricePerSqftMin(request.pricePerSqftMin());
    project.setPricePerSqftMax(request.pricePerSqftMax());

    project = projectRepository.save(project);
    return ProjectResponse.fromEntity(project);
  }

  @Transactional
  public ProjectResponse updateProject(UUID projectId, UpdateProjectRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));

    if (request.name() != null) project.setName(request.name());
    if (request.reraNumber() != null) project.setReraNumber(request.reraNumber());
    if (request.address() != null) project.setAddress(request.address());
    if (request.city() != null) project.setCity(request.city());
    if (request.state() != null) project.setState(request.state());
    if (request.status() != null) project.setStatus(request.status());
    if (request.launchDate() != null) project.setLaunchDate(request.launchDate());
    if (request.possessionDate() != null) project.setPossessionDate(request.possessionDate());
    if (request.brochureUrl() != null) project.setBrochureUrl(request.brochureUrl());
    if (request.masterPlanUrl() != null) project.setMasterPlanUrl(request.masterPlanUrl());
    if (request.pricePerSqftMin() != null) project.setPricePerSqftMin(request.pricePerSqftMin());
    if (request.pricePerSqftMax() != null) project.setPricePerSqftMax(request.pricePerSqftMax());

    project = projectRepository.save(project);
    return ProjectResponse.fromEntity(project);
  }

  @Transactional
  public ProjectResponse archiveProject(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
    if (project.getArchivedAt() == null) {
      project.setArchivedAt(Instant.now());
      project = projectRepository.save(project);
    }
    return ProjectResponse.fromEntity(project);
  }

  @Transactional
  public ProjectResponse unarchiveProject(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
    if (project.getArchivedAt() != null) {
      project.setArchivedAt(null);
      project = projectRepository.save(project);
    }
    return ProjectResponse.fromEntity(project);
  }

  /**
   * Reads the Sales Knowledge questionnaire blob for a project. Returns the
   * raw JSON string the frontend wrote in — the shape is the frontend's
   * concern, the backend just persists it.
   */
  @Transactional(readOnly = true)
  public ProjectKnowledgeResponse getKnowledge(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
    return new ProjectKnowledgeResponse(
        project.getId(),
        project.getSalesKnowledge(),
        project.getSalesKnowledgeUpdatedAt(),
        project.getSalesKnowledgeUpdatedByUserId());
  }

  @Transactional
  public ProjectKnowledgeResponse updateKnowledge(
      UUID projectId, ProjectKnowledgeRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));

    project.setSalesKnowledge(request.knowledgeJson());
    project.setSalesKnowledgeUpdatedAt(Instant.now());
    project.setSalesKnowledgeUpdatedByUserId(currentUserId);
    project = projectRepository.save(project);

    return new ProjectKnowledgeResponse(
        project.getId(),
        project.getSalesKnowledge(),
        project.getSalesKnowledgeUpdatedAt(),
        project.getSalesKnowledgeUpdatedByUserId());
  }

  @Transactional(readOnly = true)
  public List<TowerResponse> listTowers(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    verifyProjectExists(projectId, tenantId);
    return towerRepository.findAllByProjectIdAndTenantId(projectId, tenantId).stream()
        .map(TowerResponse::fromEntity)
        .toList();
  }

  @Transactional
  public TowerResponse createTower(UUID projectId, CreateTowerRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    verifyProjectExists(projectId, tenantId);

    Tower tower = new Tower();
    tower.setTenantId(tenantId);
    tower.setProjectId(projectId);
    tower.setName(request.name());
    tower.setTotalFloors(request.totalFloors());
    tower.setTotalUnits(request.totalUnits());
    tower.setStatus(request.status() != null ? request.status() : ProjectStatus.planning);

    tower = towerRepository.save(tower);
    return TowerResponse.fromEntity(tower);
  }

  private void verifyProjectExists(UUID projectId, UUID tenantId) {
    projectRepository
        .findByIdAndTenantId(projectId, tenantId)
        .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
  }
}
