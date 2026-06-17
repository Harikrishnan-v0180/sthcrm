package in.thebotcompany.sthcrm.common.tenant;

/**
 * Marks a thread as running in "system" mode, which sets the
 * `app.bypass_rls` GUC on every DB connection acquired in that scope.
 *
 * <p>Use sparingly — only for code paths that legitimately need to touch rows
 * across tenants (background jobs, cross-tenant analytics, Flyway migrations).
 * Production code that handles a user request must NEVER bypass RLS.
 */
public final class SystemContext {

  private static final ThreadLocal<Boolean> SYSTEM = ThreadLocal.withInitial(() -> Boolean.FALSE);

  private SystemContext() {}

  public static boolean isSystem() {
    return Boolean.TRUE.equals(SYSTEM.get());
  }

  /** Run {@code task} with RLS bypass enabled on this thread. */
  public static <T> T runAsSystem(java.util.function.Supplier<T> task) {
    boolean prev = isSystem();
    SYSTEM.set(Boolean.TRUE);
    try {
      return task.get();
    } finally {
      SYSTEM.set(prev);
    }
  }

  public static void runAsSystem(Runnable task) {
    runAsSystem(
        () -> {
          task.run();
          return null;
        });
  }
}
