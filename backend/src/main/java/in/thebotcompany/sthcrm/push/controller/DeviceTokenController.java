package in.thebotcompany.sthcrm.push.controller;

import in.thebotcompany.sthcrm.push.dto.RegisterDeviceRequest;
import in.thebotcompany.sthcrm.push.service.DeviceTokenService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/devices")
@Tag(name = "Devices", description = "Per-user push notification device registry")
public class DeviceTokenController {

  private final DeviceTokenService deviceTokenService;

  public DeviceTokenController(DeviceTokenService deviceTokenService) {
    this.deviceTokenService = deviceTokenService;
  }

  @PostMapping("/register")
  @Operation(summary = "Register or refresh an FCM device token for the current user")
  public ResponseEntity<Void> register(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody RegisterDeviceRequest req) {
    deviceTokenService.register(userId, req);
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{token}")
  @Operation(summary = "Unregister a device token (logout, OS revocation)")
  public ResponseEntity<Void> unregister(
      @AuthenticationPrincipal UUID userId, @PathVariable String token) {
    deviceTokenService.unregister(userId, token);
    return ResponseEntity.noContent().build();
  }
}
