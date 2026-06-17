package in.thebotcompany.sthcrm.projects.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.projects.dto.BulkCreateUnitsRequest;
import in.thebotcompany.sthcrm.projects.dto.ChangeUnitStatusRequest;
import in.thebotcompany.sthcrm.projects.dto.HoldUnitRequest;
import in.thebotcompany.sthcrm.projects.dto.InventorySummaryResponse;
import in.thebotcompany.sthcrm.projects.dto.UnitResponse;
import in.thebotcompany.sthcrm.projects.dto.UnitStatusHistoryResponse;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitStatusHistory;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitStatusHistoryRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UnitService {

  private static final Logger log = LoggerFactory.getLogger(UnitService.class);
  private static final int DEFAULT_HOLD_DURATION_MINUTES = 60;

  private final UnitRepository unitRepository;
  private final UnitStatusHistoryRepository statusHistoryRepository;
  private final ProjectRepository projectRepository;

  public UnitService(
      UnitRepository unitRepository,
      UnitStatusHistoryRepository statusHistoryRepository,
      ProjectRepository projectRepository) {
    this.unitRepository = unitRepository;
    this.statusHistoryRepository = statusHistoryRepository;
    this.projectRepository = projectRepository;
  }

  @Transactional(readOnly = true)
  public Page<UnitResponse> listUnits(
      UUID projectId, UUID towerId, UnitStatus status, Integer floor, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    verifyProjectExists(projectId, tenantId);
    return unitRepository
        .findByProjectFiltered(projectId, tenantId, towerId, status, floor, pageable)
        .map(UnitResponse::fromEntity);
  }

  @Transactional(readOnly = true)
  public InventorySummaryResponse getInventorySummary(UUID projectId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    verifyProjectExists(projectId, tenantId);

    List<Object[]> rows = unitRepository.countByStatusForProject(projectId, tenantId);
    Map<String, Long> countByStatus = new LinkedHashMap<>();
    long total = 0;
    for (Object[] row : rows) {
      String statusValue = (String) row[0];
      long count = ((Number) row[1]).longValue();
      countByStatus.put(statusValue, count);
      total += count;
    }
    return new InventorySummaryResponse((int) total, countByStatus);
  }

  @Transactional
  public UnitResponse holdUnit(UUID unitId, HoldUnitRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    int durationMinutes =
        request.durationMinutes() != null
            ? request.durationMinutes()
            : DEFAULT_HOLD_DURATION_MINUTES;
    Instant heldUntil = Instant.now().plus(durationMinutes, ChronoUnit.MINUTES);

    int updated =
        unitRepository.atomicHold(
            unitId, tenantId, currentUserId, heldUntil, request.heldForLeadId());

    if (updated == 0) {
      Unit existing = unitRepository.findByIdAndTenantId(unitId, tenantId).orElse(null);
      if (existing == null) {
        throw new ProjectException("Unit not found", HttpStatus.NOT_FOUND);
      }
      throw new ProjectException(
          "Unit cannot be held — current status is '" + existing.getStatus() + "'",
          HttpStatus.CONFLICT);
    }

    Unit unit =
        unitRepository
            .findByIdAndTenantId(unitId, tenantId)
            .orElseThrow(() -> new ProjectException("Unit not found", HttpStatus.NOT_FOUND));

    logStatusChange(
        unit,
        UnitStatus.available.name(),
        UnitStatus.held.name(),
        currentUserId,
        "Hold requested for lead " + request.heldForLeadId());

    return UnitResponse.fromEntity(unit);
  }

  @Transactional
  public UnitResponse releaseHold(UUID unitId, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Unit unit =
        unitRepository
            .findByIdAndTenantId(unitId, tenantId)
            .orElseThrow(() -> new ProjectException("Unit not found", HttpStatus.NOT_FOUND));

    if (unit.getStatus() != UnitStatus.held) {
      throw new ProjectException("Unit is not currently held", HttpStatus.BAD_REQUEST);
    }

    String previousStatus = unit.getStatus().name();
    unit.setStatus(UnitStatus.available);
    unit.setHeldByUserId(null);
    unit.setHeldUntil(null);
    unit.setHeldForLeadId(null);
    unitRepository.save(unit);

    logStatusChange(
        unit, previousStatus, UnitStatus.available.name(), currentUserId, "Hold released manually");

    return UnitResponse.fromEntity(unit);
  }

  @Transactional
  public UnitResponse changeStatus(
      UUID unitId, ChangeUnitStatusRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Unit unit =
        unitRepository
            .findByIdAndTenantId(unitId, tenantId)
            .orElseThrow(() -> new ProjectException("Unit not found", HttpStatus.NOT_FOUND));

    validateStatusTransition(unit.getStatus(), request.status());

    String previousStatus = unit.getStatus().name();
    unit.setStatus(request.status());

    if (request.status() != UnitStatus.held) {
      unit.setHeldByUserId(null);
      unit.setHeldUntil(null);
      unit.setHeldForLeadId(null);
    }

    unitRepository.save(unit);

    logStatusChange(unit, previousStatus, request.status().name(), currentUserId, request.reason());

    return UnitResponse.fromEntity(unit);
  }

  private void validateStatusTransition(UnitStatus from, UnitStatus to) {
    Set<UnitStatus> allowed =
        switch (from) {
          case available -> Set.of(UnitStatus.blocked, UnitStatus.held, UnitStatus.booked);
          case held -> Set.of(UnitStatus.available, UnitStatus.booked);
          case blocked -> Set.of(UnitStatus.available);
          case booked -> Set.of(UnitStatus.registered, UnitStatus.cancelled);
          case registered -> Set.of();
          case cancelled -> Set.of(UnitStatus.available);
        };

    if (!allowed.contains(to)) {
      throw new ProjectException(
          "Invalid status transition from '" + from + "' to '" + to + "'", HttpStatus.BAD_REQUEST);
    }
  }

  private void logStatusChange(
      Unit unit, String fromStatus, String toStatus, UUID changedBy, String reason) {
    UnitStatusHistory history = new UnitStatusHistory();
    history.setUnitId(unit.getId());
    history.setTenantId(unit.getTenantId());
    history.setFromStatus(fromStatus);
    history.setToStatus(toStatus);
    history.setChangedBy(changedBy);
    history.setReason(reason);
    statusHistoryRepository.save(history);
  }

  private void verifyProjectExists(UUID projectId, UUID tenantId) {
    projectRepository
        .findByIdAndTenantId(projectId, tenantId)
        .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));
  }

  /**
   * Seed a flat batch of units onto a project. Returns the number actually
   * created (existing unit_numbers are skipped, so re-running with the same
   * prefix + startNumber is a safe no-op). Also persists the requested
   * layoutCols on the project so the inventory map renders the right grid.
   */
  @Transactional
  public BulkCreateResult bulkCreate(
      UUID projectId, BulkCreateUnitsRequest req, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Project project =
        projectRepository
            .findByIdAndTenantId(projectId, tenantId)
            .orElseThrow(
                () -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));

    if (req.layoutCols() != null && req.layoutCols() != project.getLayoutCols()) {
      project.setLayoutCols(req.layoutCols());
      projectRepository.save(project);
    }

    String prefix = req.unitNumberPrefix() == null ? "" : req.unitNumberPrefix();
    int start = req.startNumber() == null ? 1 : req.startNumber();
    int count = req.count();

    // Pull existing unit_numbers in this project so we don't trip the unique
    // constraint and so the call is idempotent.
    Set<String> existing =
        new java.util.HashSet<>(
            unitRepository.findUnitNumbersByProject(projectId, tenantId));

    int created = 0;
    for (int i = 0; i < count; i++) {
      String unitNumber = prefix + (start + i);
      if (existing.contains(unitNumber)) continue;

      Unit unit = new Unit();
      unit.setTenantId(tenantId);
      unit.setProjectId(projectId);
      unit.setTowerId(req.towerId());
      unit.setUnitNumber(unitNumber);
      unit.setType(req.defaultType());
      unit.setStatus(UnitStatus.available);
      if (req.defaultBasePrice() != null) {
        unit.setBasePrice(req.defaultBasePrice());
        unit.setCurrentPrice(req.defaultBasePrice());
      }
      // saveAndFlush is required here: the initial history row below
      // references unit.getId(), and a plain save() defers the insert
      // until commit, leaving the generated UUID null.
      unit = unitRepository.saveAndFlush(unit);

      // Record initial status in history for audit completeness.
      UnitStatusHistory history = new UnitStatusHistory();
      history.setUnitId(unit.getId());
      history.setTenantId(tenantId);
      history.setFromStatus(UnitStatus.available.name());
      history.setToStatus(UnitStatus.available.name());
      history.setChangedBy(currentUserId);
      history.setReason("Seeded via bulk-create");
      statusHistoryRepository.save(history);

      created++;
    }

    log.info(
        "Bulk-created {} units on project {} (asked for {}, {} already existed)",
        created,
        projectId,
        count,
        count - created);

    return new BulkCreateResult(created, count - created, project.getLayoutCols());
  }

  /** Result row for the bulk-create endpoint. */
  public record BulkCreateResult(int created, int skipped, int layoutCols) {}

  /**
   * Audit timeline for one unit. Tenant-checked via the unit lookup so a
   * caller from tenant A can't read tenant B's history even if they guess
   * an id.
   */
  @Transactional(readOnly = true)
  public List<UnitStatusHistoryResponse> getStatusHistory(UUID unitId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    unitRepository
        .findByIdAndTenantId(unitId, tenantId)
        .orElseThrow(() -> new ProjectException("Unit not found", HttpStatus.NOT_FOUND));
    return statusHistoryRepository.findByUnitIdOrderByChangedAtDesc(unitId).stream()
        .map(UnitStatusHistoryResponse::fromEntity)
        .toList();
  }
}
