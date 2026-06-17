package in.thebotcompany.sthcrm.leads.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.dto.LeadBulkImportResponse;
import in.thebotcompany.sthcrm.leads.dto.LeadBulkImportResponse.RowError;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class LeadBulkImportService {

  private static final Logger log = LoggerFactory.getLogger(LeadBulkImportService.class);

  private final LeadRepository leadRepository;
  private final LeadDisplayIdService displayIdService;

  public LeadBulkImportService(
      LeadRepository leadRepository, LeadDisplayIdService displayIdService) {
    this.leadRepository = leadRepository;
    this.displayIdService = displayIdService;
  }

  @Transactional
  public LeadBulkImportResponse processImport(MultipartFile file, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    List<RowError> errors = new ArrayList<>();
    List<Lead> validLeads = new ArrayList<>();
    int totalRows = 0;

    try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream()))) {
      String headerLine = reader.readLine();
      if (headerLine == null) {
        throw new LeadException("CSV file is empty");
      }
      String[] headers = headerLine.split(",");

      String line;
      int rowNum = 1;
      while ((line = reader.readLine()) != null) {
        rowNum++;
        totalRows++;
        try {
          Lead lead = parseCsvRow(line, headers, tenantId, currentUserId, rowNum, errors);
          if (lead != null) {
            validLeads.add(lead);
          }
        } catch (Exception e) {
          errors.add(new RowError(rowNum, "row", "Unexpected error: " + e.getMessage()));
        }
      }
    } catch (IOException e) {
      throw new LeadException("Failed to read CSV file: " + e.getMessage());
    }

    if (!validLeads.isEmpty()) {
      leadRepository.saveAll(validLeads);
    }

    log.info(
        "Lead CSV import: {} total, {} success, {} failed",
        totalRows,
        validLeads.size(),
        errors.size());

    return new LeadBulkImportResponse(totalRows, validLeads.size(), errors.size(), errors);
  }

  private Lead parseCsvRow(
      String line,
      String[] headers,
      UUID tenantId,
      UUID currentUserId,
      int rowNum,
      List<RowError> errors) {
    String[] values = line.split(",", -1);
    Map<String, String> rowMap = new HashMap<>();
    for (int i = 0; i < headers.length && i < values.length; i++) {
      rowMap.put(headers[i].trim().toLowerCase(), values[i].trim());
    }

    boolean hasError = false;

    String fullName = rowMap.get("full_name");
    if (fullName == null || fullName.isBlank()) {
      errors.add(new RowError(rowNum, "full_name", "Full name is required"));
      hasError = true;
    }

    String phone = rowMap.get("phone");
    if (phone == null || phone.isBlank()) {
      errors.add(new RowError(rowNum, "phone", "Phone is required"));
      hasError = true;
    }

    if (hasError) {
      return null;
    }

    String normalizedPhone = LeadService.normalizePhone(phone);
    String phoneHash = LeadService.computePhoneHash(normalizedPhone);
    String displayId = displayIdService.generateDisplayId(tenantId);

    Lead lead = new Lead();
    lead.setTenantId(tenantId);
    lead.setDisplayId(displayId);
    lead.setFullName(fullName);
    lead.setPhone(normalizedPhone);
    lead.setPhoneHash(phoneHash);
    lead.setEmail(getOrNull(rowMap, "email"));
    lead.setAltPhone(getOrNull(rowMap, "alt_phone"));
    lead.setSource(getOrNull(rowMap, "source"));
    lead.setCurrentStage(LeadStage.fresh);
    lead.setCreatedByUserId(currentUserId);

    String budgetMinStr = getOrNull(rowMap, "budget_min");
    if (budgetMinStr != null) {
      try {
        lead.setBudgetMin(Long.parseLong(budgetMinStr));
      } catch (NumberFormatException e) {
        errors.add(new RowError(rowNum, "budget_min", "Invalid number: " + budgetMinStr));
      }
    }

    String budgetMaxStr = getOrNull(rowMap, "budget_max");
    if (budgetMaxStr != null) {
      try {
        lead.setBudgetMax(Long.parseLong(budgetMaxStr));
      } catch (NumberFormatException e) {
        errors.add(new RowError(rowNum, "budget_max", "Invalid number: " + budgetMaxStr));
      }
    }

    lead.setPreferredBhk(getOrNull(rowMap, "preferred_bhk"));
    lead.setPreferredFacing(getOrNull(rowMap, "preferred_facing"));
    lead.setPossessionTimeline(getOrNull(rowMap, "possession_timeline"));

    String temperatureStr = getOrNull(rowMap, "temperature");
    if (temperatureStr != null) {
      try {
        lead.setTemperature(LeadTemperature.valueOf(temperatureStr.toLowerCase()));
      } catch (IllegalArgumentException e) {
        errors.add(new RowError(rowNum, "temperature", "Invalid temperature: " + temperatureStr));
      }
    }

    String tagsStr = getOrNull(rowMap, "tags");
    if (tagsStr != null) {
      String[] tagArray = tagsStr.split("\\|");
      lead.setTags(
          new HashSet<>(
              Arrays.stream(tagArray).map(String::trim).filter(s -> !s.isEmpty()).toList()));
    }

    return lead;
  }

  private String getOrNull(Map<String, String> map, String key) {
    String val = map.get(key);
    return (val != null && !val.isBlank()) ? val : null;
  }
}
