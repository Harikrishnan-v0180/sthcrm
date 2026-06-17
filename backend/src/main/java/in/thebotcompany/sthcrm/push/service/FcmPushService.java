package in.thebotcompany.sthcrm.push.service;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.ApnsConfig;
import com.google.firebase.messaging.Aps;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;
import in.thebotcompany.sthcrm.common.tenant.SystemContext;
import in.thebotcompany.sthcrm.push.entity.DeviceToken;
import jakarta.annotation.PostConstruct;
import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * Sends FCM push notifications. Gated on whichever of these env vars is
 * present — checked in order:
 *
 * <ol>
 *   <li>{@code FCM_SERVICE_ACCOUNT_JSON} — raw JSON of the service-account
 *       key (preferred in production via AWS Secrets Manager).
 *   <li>{@code FCM_SERVICE_ACCOUNT_PATH} — filesystem path to the JSON file
 *       (for local dev / Docker volume mount).
 * </ol>
 *
 * <p>When neither is set, the service initialises in disabled mode and every
 * push call becomes a no-op — useful in dev and during phased rollout.
 */
@Service
public class FcmPushService {

  private static final Logger log = LoggerFactory.getLogger(FcmPushService.class);

  @Value("${app.push.fcm.service-account-json:}")
  private String serviceAccountJson;

  @Value("${app.push.fcm.service-account-path:}")
  private String serviceAccountPath;

  private final DeviceTokenService deviceTokenService;
  private FirebaseMessaging messaging;
  private boolean enabled = false;

  public FcmPushService(DeviceTokenService deviceTokenService) {
    this.deviceTokenService = deviceTokenService;
  }

  @PostConstruct
  public void init() {
    try (InputStream creds = openCredentials()) {
      if (creds == null) {
        log.info("FCM: no service-account configured — push delivery disabled");
        return;
      }
      FirebaseOptions options =
          FirebaseOptions.builder().setCredentials(GoogleCredentials.fromStream(creds)).build();
      FirebaseApp app =
          FirebaseApp.getApps().stream()
              .filter(a -> "sth-crm".equals(a.getName()))
              .findFirst()
              .orElseGet(() -> FirebaseApp.initializeApp(options, "sth-crm"));
      this.messaging = FirebaseMessaging.getInstance(app);
      this.enabled = true;
      log.info("FCM: Firebase Admin SDK initialised — push delivery enabled");
    } catch (Exception e) {
      log.warn(
          "FCM: failed to initialise Firebase Admin SDK ({}). Push delivery disabled.",
          e.getMessage());
    }
  }

  private InputStream openCredentials() throws Exception {
    if (serviceAccountJson != null && !serviceAccountJson.isBlank()) {
      return new ByteArrayInputStream(serviceAccountJson.getBytes(StandardCharsets.UTF_8));
    }
    if (serviceAccountPath != null && !serviceAccountPath.isBlank()) {
      return new FileInputStream(serviceAccountPath);
    }
    return null;
  }

  /**
   * Fire-and-forget push to every active device for {@code userId}.
   * Caller passes the same {@code tenantId} the notification belongs to so we
   * don't have to round-trip {@link in.thebotcompany.sthcrm.common.tenant.TenantContextHolder}
   * from the async thread.
   */
  @Async
  public void pushToUser(
      UUID tenantId, UUID userId, String title, String body, Map<String, String> data) {
    if (!enabled) return;
    // Async thread has no TenantContextHolder — read tokens in system scope.
    List<DeviceToken> tokens =
        SystemContext.runAsSystem(() -> deviceTokenService.activeTokens(tenantId, userId));
    if (tokens.isEmpty()) return;
    for (DeviceToken d : tokens) {
      sendOne(d, title, body, data);
    }
  }

  private void sendOne(DeviceToken d, String title, String body, Map<String, String> data) {
    Map<String, String> safeData = data == null ? new HashMap<>() : data;
    Message msg =
        Message.builder()
            .setToken(d.getToken())
            .setNotification(Notification.builder().setTitle(title).setBody(body).build())
            .putAllData(safeData)
            .setAndroidConfig(
                AndroidConfig.builder().setPriority(AndroidConfig.Priority.HIGH).build())
            .setApnsConfig(
                ApnsConfig.builder()
                    .setAps(Aps.builder().setContentAvailable(true).build())
                    .build())
            .build();
    try {
      messaging.send(msg);
    } catch (FirebaseMessagingException e) {
      // 'registration-token-not-registered' = device uninstalled/disabled the app.
      // Soft-delete the token so we don't keep retrying.
      String code = e.getErrorCode() == null ? "" : e.getErrorCode().name();
      if ("UNREGISTERED".equals(code) || "INVALID_ARGUMENT".equals(code)) {
        log.info("FCM: token for user={} is dead ({}), unregistering", d.getUserId(), code);
        SystemContext.runAsSystem(
            () -> deviceTokenService.unregister(d.getTenantId(), d.getUserId(), d.getToken()));
      } else {
        log.warn("FCM: send failed for user={} ({})", d.getUserId(), code);
      }
    }
  }
}
