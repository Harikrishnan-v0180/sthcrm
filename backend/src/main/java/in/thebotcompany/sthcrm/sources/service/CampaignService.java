package in.thebotcompany.sthcrm.sources.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.sources.dto.CampaignPerformanceResponse;
import in.thebotcompany.sthcrm.sources.dto.CampaignResponse;
import in.thebotcompany.sthcrm.sources.dto.CreateCampaignRequest;
import in.thebotcompany.sthcrm.sources.dto.UpdateCampaignRequest;
import in.thebotcompany.sthcrm.sources.entity.Campaign;
import in.thebotcompany.sthcrm.sources.entity.CampaignStatus;
import in.thebotcompany.sthcrm.sources.entity.LeadSource;
import in.thebotcompany.sthcrm.sources.repo.CampaignRepository;
import in.thebotcompany.sthcrm.sources.repo.LeadSourceRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampaignService {

  private final CampaignRepository campaignRepository;
  private final LeadSourceRepository sourceRepository;
  private final LeadRepository leadRepository;

  public CampaignService(
      CampaignRepository campaignRepository,
      LeadSourceRepository sourceRepository,
      LeadRepository leadRepository) {
    this.campaignRepository = campaignRepository;
    this.sourceRepository = sourceRepository;
    this.leadRepository = leadRepository;
  }

  @Transactional(readOnly = true)
  public Page<CampaignResponse> listCampaigns(
      UUID sourceId, CampaignStatus status, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Page<Campaign> page =
        campaignRepository.findByTenantFiltered(tenantId, sourceId, status, pageable);
    return page.map(
        c -> {
          String sourceName = resolveSourceName(c.getSourceId(), tenantId);
          return CampaignResponse.fromEntity(c, sourceName);
        });
  }

  @Transactional
  public CampaignResponse createCampaign(CreateCampaignRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    LeadSource source =
        sourceRepository
            .findByIdAndTenantId(request.sourceId(), tenantId)
            .orElseThrow(() -> new SourceException("Source not found", HttpStatus.NOT_FOUND));

    Campaign campaign = new Campaign();
    campaign.setTenantId(tenantId);
    campaign.setSourceId(request.sourceId());
    campaign.setName(request.name());
    campaign.setStartDate(request.startDate());
    campaign.setEndDate(request.endDate());
    campaign.setBudget(request.budget());
    campaign.setCostPerLeadEstimated(request.costPerLeadEstimated());
    campaign.setTargetLeadCount(request.targetLeadCount());
    campaign.setTargetConversionRate(request.targetConversionRate());
    campaign.setMetaDataJson(request.metaDataJson());
    if (request.status() != null) {
      campaign.setStatus(request.status());
    }

    campaign = campaignRepository.save(campaign);
    return CampaignResponse.fromEntity(campaign, source.getName());
  }

  @Transactional
  public CampaignResponse updateCampaign(UUID campaignId, UpdateCampaignRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Campaign campaign =
        campaignRepository
            .findByIdAndTenantId(campaignId, tenantId)
            .orElseThrow(() -> new SourceException("Campaign not found", HttpStatus.NOT_FOUND));

    if (request.name() != null) campaign.setName(request.name());
    if (request.startDate() != null) campaign.setStartDate(request.startDate());
    if (request.endDate() != null) campaign.setEndDate(request.endDate());
    if (request.budget() != null) campaign.setBudget(request.budget());
    if (request.costPerLeadEstimated() != null)
      campaign.setCostPerLeadEstimated(request.costPerLeadEstimated());
    if (request.targetLeadCount() != null) campaign.setTargetLeadCount(request.targetLeadCount());
    if (request.targetConversionRate() != null)
      campaign.setTargetConversionRate(request.targetConversionRate());
    if (request.metaDataJson() != null) campaign.setMetaDataJson(request.metaDataJson());
    if (request.status() != null) campaign.setStatus(request.status());

    campaign = campaignRepository.save(campaign);
    return CampaignResponse.fromEntity(campaign, resolveSourceName(campaign.getSourceId(), tenantId));
  }

  @Transactional(readOnly = true)
  public CampaignPerformanceResponse getCampaignPerformance(UUID campaignId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Campaign campaign =
        campaignRepository
            .findByIdAndTenantId(campaignId, tenantId)
            .orElseThrow(() -> new SourceException("Campaign not found", HttpStatus.NOT_FOUND));

    long totalLeads =
        leadRepository.countByTenantIdAndCampaignIdAndDeletedAtIsNull(tenantId, campaignId);
    long convertedLeads =
        leadRepository.countByTenantIdAndCampaignIdAndCurrentStageInAndDeletedAtIsNull(
            tenantId, campaignId, List.of(LeadStage.booking, LeadStage.booked));

    BigDecimal conversionRate = BigDecimal.ZERO;
    if (totalLeads > 0) {
      conversionRate =
          BigDecimal.valueOf(convertedLeads)
              .multiply(BigDecimal.valueOf(100))
              .divide(BigDecimal.valueOf(totalLeads), 2, RoundingMode.HALF_UP);
    }

    Long costPerConvertedLead = null;
    if (convertedLeads > 0 && campaign.getBudget() != null) {
      costPerConvertedLead = campaign.getBudget() / convertedLeads;
    }

    return new CampaignPerformanceResponse(
        campaignId,
        campaign.getName(),
        totalLeads,
        convertedLeads,
        conversionRate,
        costPerConvertedLead);
  }

  private String resolveSourceName(UUID sourceId, UUID tenantId) {
    return sourceRepository
        .findByIdAndTenantId(sourceId, tenantId)
        .map(LeadSource::getName)
        .orElse("Unknown");
  }
}
