package in.thebotcompany.sthcrm.sources.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.sources.dto.CreateSourceRequest;
import in.thebotcompany.sthcrm.sources.dto.SourceResponse;
import in.thebotcompany.sthcrm.sources.dto.UpdateSourceRequest;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.repo.LeadSourceRepository;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SourceService {

  private final LeadSourceRepository sourceRepository;
  private final ObjectMapper objectMapper;
  private final String baseUrl;

  public SourceService(
      LeadSourceRepository sourceRepository,
      ObjectMapper objectMapper,
      @Value("${app.webhook.base-url:http://localhost:8080}") String baseUrl) {
    this.sourceRepository = sourceRepository;
    this.objectMapper = objectMapper;
    this.baseUrl = baseUrl;
  }

  @Transactional(readOnly = true)
  public Page<SourceResponse> listSources(Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return sourceRepository
        .findAllByTenantIdPaged(tenantId, pageable)
        .map(s -> SourceResponse.fromEntity(s, baseUrl));
  }

  @Transactional(readOnly = true)
  public SourceResponse getSource(UUID sourceId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    LeadSource source =
        sourceRepository
            .findByIdAndTenantId(sourceId, tenantId)
            .orElseThrow(() -> new SourceException("Source not found", HttpStatus.NOT_FOUND));
    return SourceResponse.fromEntity(source, baseUrl);
  }

  @Transactional
  public SourceResponse createSource(CreateSourceRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    if (request.fieldMappingJson() != null) {
      validateJson(request.fieldMappingJson());
    }

    LeadSource source = new LeadSource();
    source.setTenantId(tenantId);
    source.setName(request.name());
    source.setType(request.type());
    source.setActive(request.isActive() != null ? request.isActive() : true);
    if (request.fieldMappingJson() != null) {
      source.setFieldMappingJson(request.fieldMappingJson());
    }
    if (request.defaultAssigneeRule() != null) {
      source.setDefaultAssigneeRule(request.defaultAssigneeRule());
    }

    source = sourceRepository.save(source);
    return SourceResponse.fromEntity(source, baseUrl);
  }

  @Transactional
  public SourceResponse updateSource(UUID sourceId, UpdateSourceRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    LeadSource source =
        sourceRepository
            .findByIdAndTenantId(sourceId, tenantId)
            .orElseThrow(() -> new SourceException("Source not found", HttpStatus.NOT_FOUND));

    if (request.name() != null) {
      source.setName(request.name());
    }
    if (request.type() != null) {
      source.setType(request.type());
    }
    if (request.isActive() != null) {
      source.setActive(request.isActive());
    }
    if (request.fieldMappingJson() != null) {
      validateJson(request.fieldMappingJson());
      source.setFieldMappingJson(request.fieldMappingJson());
    }
    if (request.defaultAssigneeRule() != null) {
      source.setDefaultAssigneeRule(request.defaultAssigneeRule());
    }

    source = sourceRepository.save(source);
    return SourceResponse.fromEntity(source, baseUrl);
  }

  @Transactional
  public SourceResponse regenerateWebhookToken(UUID sourceId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    LeadSource source =
        sourceRepository
            .findByIdAndTenantId(sourceId, tenantId)
            .orElseThrow(() -> new SourceException("Source not found", HttpStatus.NOT_FOUND));
    source.setWebhookToken(UUID.randomUUID());
    source = sourceRepository.save(source);
    return SourceResponse.fromEntity(source, baseUrl);
  }

  @Transactional(readOnly = true)
  public LeadSource findByWebhookToken(UUID token) {
    return sourceRepository.findByWebhookToken(token).orElse(null);
  }

  private void validateJson(String json) {
    try {
      objectMapper.readTree(json);
    } catch (Exception e) {
      throw new SourceException("Invalid JSON: " + e.getMessage());
    }
  }
}
