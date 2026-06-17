package in.thebotcompany.sthcrm.partner.controller;

import in.thebotcompany.sthcrm.partner.dto.CreatePartnerKeyRequest;
import in.thebotcompany.sthcrm.partner.dto.PartnerApiKeyResponse;
import in.thebotcompany.sthcrm.partner.dto.PartnerApiKeyWithSecretResponse;
import in.thebotcompany.sthcrm.partner.service.PartnerApiKeyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/partner/api-keys")
@Tag(
    name = "Partner API keys",
    description = "Mint + revoke X-API-Key credentials for external integrations")
public class PartnerApiKeyController {

  private final PartnerApiKeyService service;

  public PartnerApiKeyController(PartnerApiKeyService service) {
    this.service = service;
  }

  @PostMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Mint a new partner API key (raw secret is returned once, then never again)")
  public ResponseEntity<PartnerApiKeyWithSecretResponse> create(
      @Valid @RequestBody CreatePartnerKeyRequest req,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(service.create(req, currentUserId));
  }

  @GetMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "List all live (non-revoked) partner API keys for the current tenant")
  public ResponseEntity<List<PartnerApiKeyResponse>> list() {
    return ResponseEntity.ok(service.list());
  }

  @DeleteMapping("/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD')")
  @Operation(summary = "Revoke a partner API key (irreversible)")
  public ResponseEntity<Void> revoke(@PathVariable UUID id) {
    service.revoke(id);
    return ResponseEntity.noContent().build();
  }
}
