package in.thebotcompany.sthcrm.sources.controller;

import in.thebotcompany.sthcrm.sources.dto.CampaignPerformanceResponse;
import in.thebotcompany.sthcrm.sources.dto.CampaignResponse;
import in.thebotcompany.sthcrm.sources.dto.CreateCampaignRequest;
import in.thebotcompany.sthcrm.sources.dto.UpdateCampaignRequest;
import in.thebotcompany.sthcrm.sources.entity.CampaignStatus;
import in.thebotcompany.sthcrm.sources.service.CampaignService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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
@RequestMapping("/api/v1/campaigns")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
@Tag(name = "Campaigns", description = "Marketing campaign management")
public class CampaignController {

  private final CampaignService campaignService;

  public CampaignController(CampaignService campaignService) {
    this.campaignService = campaignService;
  }

  @GetMapping
  @Operation(summary = "List campaigns with optional filters")
  public Page<CampaignResponse> listCampaigns(
      @RequestParam(required = false) UUID sourceId,
      @RequestParam(required = false) CampaignStatus status,
      Pageable pageable) {
    return campaignService.listCampaigns(sourceId, status, pageable);
  }

  @PostMapping
  @Operation(summary = "Create a new campaign")
  public CampaignResponse createCampaign(@Valid @RequestBody CreateCampaignRequest request) {
    return campaignService.createCampaign(request);
  }

  @PatchMapping("/{id}")
  @Operation(summary = "Update an existing campaign")
  public CampaignResponse updateCampaign(
      @PathVariable UUID id, @RequestBody UpdateCampaignRequest request) {
    return campaignService.updateCampaign(id, request);
  }

  @GetMapping("/{id}/performance")
  @Operation(summary = "Get campaign performance metrics")
  public CampaignPerformanceResponse getCampaignPerformance(@PathVariable UUID id) {
    return campaignService.getCampaignPerformance(id);
  }
}
