package in.thebotcompany.sthcrm.sources.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.config.RabbitMQConfig;
import in.thebotcompany.sthcrm.leads.dto.CreateLeadRequest;
import in.thebotcompany.sthcrm.leads.service.LeadService;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.entity.RawLeadIntake;
import in.thebotcompany.sthcrm.sources.repo.LeadSourceRepository;
import in.thebotcompany.sthcrm.sources.repo.RawLeadIntakeRepository;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LeadIntakeListener {

  private static final Logger log = LoggerFactory.getLogger(LeadIntakeListener.class);

  private final RawLeadIntakeRepository intakeRepository;
  private final LeadSourceRepository sourceRepository;
  private final LeadService leadService;
  private final ObjectMapper objectMapper;

  public LeadIntakeListener(
      RawLeadIntakeRepository intakeRepository,
      LeadSourceRepository sourceRepository,
      LeadService leadService,
      ObjectMapper objectMapper) {
    this.intakeRepository = intakeRepository;
    this.sourceRepository = sourceRepository;
    this.leadService = leadService;
    this.objectMapper = objectMapper;
  }

  @RabbitListener(queues = RabbitMQConfig.LEAD_INTAKE_QUEUE)
  @Transactional
  public void processLeadIntake(Map<String, String> message) {
    UUID intakeId = UUID.fromString(message.get("intakeId"));
    UUID sourceId = UUID.fromString(message.get("sourceId"));
    UUID tenantId = UUID.fromString(message.get("tenantId"));

    RawLeadIntake intake = intakeRepository.findById(intakeId).orElse(null);
    if (intake == null || intake.isProcessed()) {
      return;
    }

    try {
      TenantContextHolder.setTenantId(tenantId);

      LeadSource source = sourceRepository.findById(sourceId).orElse(null);
      if (source == null) {
        intake.setErrorMessage("Source not found: " + sourceId);
        intake.setProcessed(true);
        intakeRepository.save(intake);
        return;
      }

      JsonNode payload = objectMapper.readTree(intake.getRawPayloadJson());
      Map<String, String> fieldMapping = parseFieldMapping(source.getFieldMappingJson());

      String fullName = extractField(payload, fieldMapping, "fullName", "Unknown");
      String phone = extractField(payload, fieldMapping, "phone", null);
      String email = extractField(payload, fieldMapping, "email", null);

      if (phone == null || phone.isBlank()) {
        intake.setErrorMessage("Phone number is required but missing from payload");
        intake.setProcessed(true);
        intakeRepository.save(intake);
        return;
      }

      CreateLeadRequest request =
          new CreateLeadRequest(
              fullName,
              phone,
              email,
              null, // altPhone
              null, // projectId
              source.getName(), // source text
              source.getId(), // sourceId
              intake.getCampaignId(), // campaignId
              null, // budgetMin
              null, // budgetMax
              null, // preferredBhk
              null, // preferredFacing
              null, // possessionTimeline
              null, // temperature
              null, // nextFollowupAt
              null, // tags
              null // assignedToUserId — round-robin assignment happens via workflow rule
              );

      var leadResponse = leadService.createLead(request, null);
      intake.setLeadId(leadResponse.id());
      intake.setProcessed(true);
      intakeRepository.save(intake);

      log.info(
          "Webhook lead created: {} from source {}", leadResponse.displayId(), source.getName());

    } catch (Exception e) {
      log.error("Failed to process lead intake {}", intakeId, e);
      intake.setErrorMessage(e.getMessage());
      intake.setProcessed(true);
      intakeRepository.save(intake);
    } finally {
      TenantContextHolder.clear();
    }
  }

  @SuppressWarnings("unchecked")
  private Map<String, String> parseFieldMapping(String fieldMappingJson) {
    if (fieldMappingJson == null || fieldMappingJson.isBlank()) {
      return Map.of("fullName", "name", "phone", "phone", "email", "email");
    }
    try {
      return objectMapper.readValue(fieldMappingJson, Map.class);
    } catch (Exception e) {
      log.warn("Invalid field mapping JSON, using defaults", e);
      return Map.of("fullName", "name", "phone", "phone", "email", "email");
    }
  }

  private String extractField(
      JsonNode payload, Map<String, String> fieldMapping, String ourField, String defaultValue) {
    String sourceField = fieldMapping.get(ourField);
    if (sourceField == null) {
      return defaultValue;
    }
    JsonNode node = payload.get(sourceField);
    if (node == null || node.isNull() || node.asText().isBlank()) {
      return defaultValue;
    }
    return node.asText();
  }
}
