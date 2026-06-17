package in.thebotcompany.sthcrm.projects.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.projects.dto.BulkUploadResponse;
import in.thebotcompany.sthcrm.projects.dto.BulkUploadResponse.RowError;
import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitFacing;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitType;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import in.thebotcompany.sthcrm.projects.repo.TowerRepository;
import in.thebotcompany.sthcrm.projects.repo.UnitRepository;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CsvBulkUploadService {

  private static final Logger log = LoggerFactory.getLogger(CsvBulkUploadService.class);

  private final UnitRepository unitRepository;
  private final ProjectRepository projectRepository;
  private final TowerRepository towerRepository;

  public CsvBulkUploadService(
      UnitRepository unitRepository,
      ProjectRepository projectRepository,
      TowerRepository towerRepository) {
    this.unitRepository = unitRepository;
    this.projectRepository = projectRepository;
    this.towerRepository = towerRepository;
  }

  @Transactional
  public BulkUploadResponse processUpload(UUID projectId, MultipartFile file) {
    UUID tenantId = TenantContextHolder.getTenantId();

    projectRepository
        .findByIdAndTenantId(projectId, tenantId)
        .orElseThrow(() -> new ProjectException("Project not found", HttpStatus.NOT_FOUND));

    Map<String, UUID> towerMap = new HashMap<>();
    towerRepository
        .findAllByProjectIdAndTenantId(projectId, tenantId)
        .forEach(t -> towerMap.put(t.getName().toLowerCase().trim(), t.getId()));

    List<RowError> errors = new ArrayList<>();
    List<Unit> validUnits = new ArrayList<>();
    int totalRows = 0;

    try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream()))) {
      String headerLine = reader.readLine();
      if (headerLine == null) {
        throw new ProjectException("CSV file is empty");
      }
      String[] headers = headerLine.split(",");

      String line;
      int rowNum = 1;
      while ((line = reader.readLine()) != null) {
        rowNum++;
        totalRows++;
        try {
          Unit unit = parseCsvRow(line, headers, projectId, tenantId, towerMap, rowNum, errors);
          if (unit != null) {
            validUnits.add(unit);
          }
        } catch (Exception e) {
          errors.add(new RowError(rowNum, "row", "Unexpected error: " + e.getMessage()));
        }
      }
    } catch (IOException e) {
      throw new ProjectException("Failed to read CSV file: " + e.getMessage());
    }

    if (!validUnits.isEmpty()) {
      unitRepository.saveAll(validUnits);
    }

    log.info(
        "CSV bulk upload for project {}: {} total, {} success, {} failed",
        projectId,
        totalRows,
        validUnits.size(),
        errors.size());

    return new BulkUploadResponse(totalRows, validUnits.size(), errors.size(), errors);
  }

  private Unit parseCsvRow(
      String line,
      String[] headers,
      UUID projectId,
      UUID tenantId,
      Map<String, UUID> towerMap,
      int rowNum,
      List<RowError> errors) {
    String[] values = line.split(",", -1);
    Map<String, String> rowMap = new HashMap<>();
    for (int i = 0; i < headers.length && i < values.length; i++) {
      rowMap.put(headers[i].trim().toLowerCase(), values[i].trim());
    }

    boolean hasError = false;

    String unitNumber = rowMap.get("unit_number");
    if (unitNumber == null || unitNumber.isBlank()) {
      errors.add(new RowError(rowNum, "unit_number", "Unit number is required"));
      hasError = true;
    }

    String typeStr = rowMap.get("type");
    UnitType unitType = null;
    if (typeStr == null || typeStr.isBlank()) {
      errors.add(new RowError(rowNum, "type", "Unit type is required"));
      hasError = true;
    } else {
      unitType = parseUnitType(typeStr);
      if (unitType == null) {
        errors.add(new RowError(rowNum, "type", "Invalid unit type: " + typeStr));
        hasError = true;
      }
    }

    UUID towerId = null;
    String towerName = rowMap.get("tower_name");
    if (towerName != null && !towerName.isBlank()) {
      towerId = towerMap.get(towerName.toLowerCase().trim());
      if (towerId == null) {
        errors.add(new RowError(rowNum, "tower_name", "Tower '" + towerName + "' not found"));
        hasError = true;
      }
    }

    Integer floor = parseInteger(rowMap.get("floor"), rowNum, "floor", errors);
    BigDecimal carpetArea =
        parseBigDecimal(rowMap.get("carpet_area_sqft"), rowNum, "carpet_area_sqft", errors);
    BigDecimal builtUp =
        parseBigDecimal(rowMap.get("built_up_sqft"), rowNum, "built_up_sqft", errors);
    BigDecimal superBuiltUp =
        parseBigDecimal(rowMap.get("super_built_up_sqft"), rowNum, "super_built_up_sqft", errors);
    Long basePrice = parseLong(rowMap.get("base_price"), rowNum, "base_price", errors);
    Long currentPrice = parseLong(rowMap.get("current_price"), rowNum, "current_price", errors);

    UnitFacing facing = null;
    String facingStr = rowMap.get("facing");
    if (facingStr != null && !facingStr.isBlank()) {
      try {
        facing = UnitFacing.valueOf(facingStr.toUpperCase().trim());
      } catch (IllegalArgumentException e) {
        errors.add(new RowError(rowNum, "facing", "Invalid facing: " + facingStr));
      }
    }

    if (hasError) {
      return null;
    }

    Unit unit = new Unit();
    unit.setProjectId(projectId);
    unit.setTenantId(tenantId);
    unit.setTowerId(towerId);
    unit.setUnitNumber(unitNumber);
    unit.setFloor(floor);
    unit.setType(unitType);
    unit.setCarpetAreaSqft(carpetArea);
    unit.setBuiltUpSqft(builtUp);
    unit.setSuperBuiltUpSqft(superBuiltUp);
    unit.setFacing(facing);
    unit.setBhkConfig(rowMap.get("bhk_config"));
    unit.setBasePrice(basePrice);
    unit.setCurrentPrice(currentPrice);
    unit.setStatus(UnitStatus.available);
    return unit;
  }

  private UnitType parseUnitType(String value) {
    for (UnitType t : UnitType.values()) {
      if (t.getDbValue().equalsIgnoreCase(value.trim())) {
        return t;
      }
    }
    return null;
  }

  private Integer parseInteger(String val, int row, String field, List<RowError> errors) {
    if (val == null || val.isBlank()) {
      return null;
    }
    try {
      return Integer.parseInt(val.trim());
    } catch (NumberFormatException e) {
      errors.add(new RowError(row, field, "Invalid integer: " + val));
      return null;
    }
  }

  private BigDecimal parseBigDecimal(String val, int row, String field, List<RowError> errors) {
    if (val == null || val.isBlank()) {
      return null;
    }
    try {
      return new BigDecimal(val.trim());
    } catch (NumberFormatException e) {
      errors.add(new RowError(row, field, "Invalid number: " + val));
      return null;
    }
  }

  private Long parseLong(String val, int row, String field, List<RowError> errors) {
    if (val == null || val.isBlank()) {
      return null;
    }
    try {
      return Long.parseLong(val.trim());
    } catch (NumberFormatException e) {
      errors.add(new RowError(row, field, "Invalid number: " + val));
      return null;
    }
  }
}
