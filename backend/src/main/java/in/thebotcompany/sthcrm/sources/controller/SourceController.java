package in.thebotcompany.sthcrm.sources.controller;

import in.thebotcompany.sthcrm.sources.dto.CreateSourceRequest;
import in.thebotcompany.sthcrm.sources.dto.SourceResponse;
import in.thebotcompany.sthcrm.sources.dto.UpdateSourceRequest;
import in.thebotcompany.sthcrm.sources.service.SourceService;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/lead-sources")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
@Tag(name = "Lead Sources", description = "Lead source configuration")
public class SourceController {

  private final SourceService sourceService;

  public SourceController(SourceService sourceService) {
    this.sourceService = sourceService;
  }

  @GetMapping
  @Operation(summary = "List all lead sources")
  public Page<SourceResponse> listSources(Pageable pageable) {
    return sourceService.listSources(pageable);
  }

  @GetMapping("/{id}")
  @Operation(summary = "Get lead source by ID")
  public SourceResponse getSource(@PathVariable UUID id) {
    return sourceService.getSource(id);
  }

  @PostMapping
  @Operation(summary = "Create a new lead source")
  public SourceResponse createSource(@Valid @RequestBody CreateSourceRequest request) {
    return sourceService.createSource(request);
  }

  @PatchMapping("/{id}")
  @Operation(summary = "Update a lead source")
  public SourceResponse updateSource(
      @PathVariable UUID id, @RequestBody UpdateSourceRequest request) {
    return sourceService.updateSource(id, request);
  }

  @PostMapping("/{id}/regenerate-token")
  @Operation(summary = "Regenerate webhook token for a source")
  public SourceResponse regenerateToken(@PathVariable UUID id) {
    return sourceService.regenerateWebhookToken(id);
  }
}
