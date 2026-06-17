package in.thebotcompany.sthcrm.auth.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Tracks failed login attempts and enforces account lockout. Uses in-memory ConcurrentHashMap for
 * now. Will migrate to Redis when Redis is integrated.
 */
@Service
public class LoginAttemptService {

  private final int maxFailedAttempts;
  private final long lockoutMinutes;

  private final ConcurrentHashMap<String, AttemptRecord> attempts = new ConcurrentHashMap<>();

  public LoginAttemptService(
      @Value("${app.login.max-failed-attempts}") int maxFailedAttempts,
      @Value("${app.login.lockout-minutes}") long lockoutMinutes) {
    this.maxFailedAttempts = maxFailedAttempts;
    this.lockoutMinutes = lockoutMinutes;
  }

  /** Check if the given key (email+tenantId) is currently locked out. */
  public boolean isLocked(String key) {
    AttemptRecord record = attempts.get(key);
    if (record == null) {
      return false;
    }
    if (record.failedCount >= maxFailedAttempts) {
      if (record.lockedUntil != null && Instant.now().isBefore(record.lockedUntil)) {
        return true;
      }
      // Lockout expired, reset
      attempts.remove(key);
      return false;
    }
    return false;
  }

  /** Record a failed login attempt. Returns true if account is now locked. */
  public boolean recordFailedAttempt(String key) {
    AttemptRecord record =
        attempts.compute(
            key,
            (k, existing) -> {
              if (existing == null) {
                return new AttemptRecord(1, null);
              }
              int newCount = existing.failedCount + 1;
              Instant lockedUntil = null;
              if (newCount >= maxFailedAttempts) {
                lockedUntil = Instant.now().plus(lockoutMinutes, ChronoUnit.MINUTES);
              }
              return new AttemptRecord(newCount, lockedUntil);
            });
    return record.failedCount >= maxFailedAttempts;
  }

  /** Reset attempts after successful login. */
  public void resetAttempts(String key) {
    attempts.remove(key);
  }

  /** Build a lookup key from email and tenant ID. */
  public String buildKey(String email, String tenantId) {
    return email + ":" + tenantId;
  }

  private record AttemptRecord(int failedCount, Instant lockedUntil) {}
}
