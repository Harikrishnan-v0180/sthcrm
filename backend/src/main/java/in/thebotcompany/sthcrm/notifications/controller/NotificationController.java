package in.thebotcompany.sthcrm.notifications.controller;

import in.thebotcompany.sthcrm.notifications.dto.NotificationPreferenceResponse;
import in.thebotcompany.sthcrm.notifications.dto.NotificationResponse;
import in.thebotcompany.sthcrm.notifications.dto.SnoozeRequest;
import in.thebotcompany.sthcrm.notifications.dto.UnreadCountResponse;
import in.thebotcompany.sthcrm.notifications.dto.UpdatePreferencesRequest;
import in.thebotcompany.sthcrm.notifications.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notifications")
@PreAuthorize("isAuthenticated()")
@Tag(name = "Notifications", description = "User notifications and preferences")
public class NotificationController {

  private final NotificationService notificationService;

  public NotificationController(NotificationService notificationService) {
    this.notificationService = notificationService;
  }

  @GetMapping
  @Operation(summary = "List notifications for current user")
  public ResponseEntity<Page<NotificationResponse>> list(
      @AuthenticationPrincipal UUID currentUserId,
      @PageableDefault(size = 20) Pageable pageable) {
    return ResponseEntity.ok(notificationService.list(currentUserId, pageable));
  }

  @GetMapping("/unread-count")
  @Operation(summary = "Get unread notification count")
  public ResponseEntity<UnreadCountResponse> unreadCount(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(notificationService.unreadCount(currentUserId));
  }

  @PutMapping("/{id}/read")
  @Operation(summary = "Mark a notification as read")
  public ResponseEntity<Void> markAsRead(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    notificationService.markAsRead(id, currentUserId);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/read-all")
  @Operation(summary = "Mark all notifications as read")
  public ResponseEntity<Void> markAllAsRead(@AuthenticationPrincipal UUID currentUserId) {
    notificationService.markAllAsRead(currentUserId);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{id}/snooze")
  @Operation(summary = "Snooze a notification")
  public ResponseEntity<Void> snooze(
      @PathVariable UUID id,
      @AuthenticationPrincipal UUID currentUserId,
      @Valid @RequestBody SnoozeRequest request) {
    notificationService.snooze(id, currentUserId, request.duration());
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{id}/dismiss")
  @Operation(summary = "Dismiss a notification")
  public ResponseEntity<Void> dismiss(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    notificationService.dismiss(id, currentUserId);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/preferences")
  @Operation(summary = "Get notification preferences")
  public ResponseEntity<List<NotificationPreferenceResponse>> getPreferences(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(notificationService.getPreferences(currentUserId));
  }

  @PutMapping("/preferences")
  @Operation(summary = "Update notification preferences")
  public ResponseEntity<List<NotificationPreferenceResponse>> updatePreferences(
      @AuthenticationPrincipal UUID currentUserId,
      @Valid @RequestBody UpdatePreferencesRequest request) {
    return ResponseEntity.ok(notificationService.updatePreferences(currentUserId, request));
  }
}
