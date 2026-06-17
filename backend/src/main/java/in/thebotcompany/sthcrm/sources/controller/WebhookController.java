package in.thebotcompany.sthcrm.sources.controller;

import in.thebotcompany.sthcrm.common.tenant.SystemBoundary;
import in.thebotcompany.sthcrm.sources.service.WebhookIntakeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/webhooks")
@Tag(name = "Webhooks", description = "External lead intake webhooks")
@SystemBoundary
public class WebhookController {

  private final WebhookIntakeService webhookIntakeService;

  public WebhookController(WebhookIntakeService webhookIntakeService) {
    this.webhookIntakeService = webhookIntakeService;
  }

  @PostMapping("/leads/{sourceToken}")
  @Operation(summary = "Receive lead data from external source")
  public ResponseEntity<Map<String, String>> receiveLeadWebhook(
      @PathVariable UUID sourceToken, @RequestBody String rawPayload) {
    UUID intakeId = webhookIntakeService.ingestWebhook(sourceToken, rawPayload);
    return ResponseEntity.ok(Map.of("status", "accepted", "intakeId", intakeId.toString()));
  }
}
