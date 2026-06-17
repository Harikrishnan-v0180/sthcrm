package in.thebotcompany.sthcrm.common.idempotency;

/** Cached response we replay on a duplicate POST with the same Idempotency-Key. */
public record IdempotencyRecord(int status, String contentType, String body) {}
