package in.thebotcompany.sthcrm.common.tenant;

import java.util.UUID;

/**
 * Holds the current tenant ID for the request thread. Set by the security filter after JWT
 * extraction. Cleared at the end of the request.
 */
public final class TenantContextHolder {

  private static final ThreadLocal<UUID> CURRENT_TENANT = new ThreadLocal<>();

  private TenantContextHolder() {}

  public static void setTenantId(UUID tenantId) {
    CURRENT_TENANT.set(tenantId);
  }

  public static UUID getTenantId() {
    UUID tenantId = CURRENT_TENANT.get();
    if (tenantId == null) {
      throw new IllegalStateException("Tenant context not set for current request");
    }
    return tenantId;
  }

  public static UUID getTenantIdOrNull() {
    return CURRENT_TENANT.get();
  }

  public static void clear() {
    CURRENT_TENANT.remove();
  }
}
