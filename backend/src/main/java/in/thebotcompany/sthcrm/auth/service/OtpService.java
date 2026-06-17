package in.thebotcompany.sthcrm.auth.service;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Generates and validates OTPs. Uses in-memory ConcurrentHashMap for now. Will migrate to Redis
 * when Redis is integrated.
 */
@Service
public class OtpService {

  private static final Logger log = LoggerFactory.getLogger(OtpService.class);
  private static final SecureRandom RANDOM = new SecureRandom();

  private final int otpLength;
  private final long ttlMinutes;
  private final int maxAttempts;

  private final ConcurrentHashMap<String, OtpRecord> otpStore = new ConcurrentHashMap<>();

  public OtpService(
      @Value("${app.otp.length}") int otpLength,
      @Value("${app.otp.ttl-minutes}") long ttlMinutes,
      @Value("${app.otp.max-attempts}") int maxAttempts) {
    this.otpLength = otpLength;
    this.ttlMinutes = ttlMinutes;
    this.maxAttempts = maxAttempts;
  }

  /**
   * Generate an OTP for the given phone+tenantId key. In production, this would trigger an SMS
   * send. For now, the OTP is logged (dev only).
   */
  public String generateOtp(String phone, String tenantId) {
    String key = buildKey(phone, tenantId);
    int bound = (int) Math.pow(10, otpLength);
    String otp = String.format("%0" + otpLength + "d", RANDOM.nextInt(bound));
    Instant expiresAt = Instant.now().plus(ttlMinutes, ChronoUnit.MINUTES);
    otpStore.put(key, new OtpRecord(otp, expiresAt, 0));
    log.info("OTP generated for {}: {} (dev only — remove in production)", phone, otp);
    return otp;
  }

  /**
   * Validate an OTP. Returns true if valid. Increments attempt counter on each call. Removes OTP
   * after successful validation or max attempts reached.
   */
  public boolean validateOtp(String phone, String tenantId, String otp) {
    String key = buildKey(phone, tenantId);
    OtpRecord record = otpStore.get(key);

    if (record == null) {
      return false;
    }

    if (Instant.now().isAfter(record.expiresAt)) {
      otpStore.remove(key);
      return false;
    }

    int newAttempts = record.attempts + 1;

    if (newAttempts > maxAttempts) {
      otpStore.remove(key);
      return false;
    }

    if (record.otp.equals(otp)) {
      otpStore.remove(key);
      return true;
    }

    otpStore.put(key, new OtpRecord(record.otp, record.expiresAt, newAttempts));

    if (newAttempts >= maxAttempts) {
      otpStore.remove(key);
    }

    return false;
  }

  private String buildKey(String phone, String tenantId) {
    return phone + ":" + tenantId;
  }

  private record OtpRecord(String otp, Instant expiresAt, int attempts) {}
}
