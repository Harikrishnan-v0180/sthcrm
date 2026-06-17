package in.thebotcompany.sthcrm.common.tenant;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.jdbc.datasource.DelegatingDataSource;

/**
 * Wraps the application's main {@link DataSource} so every pooled connection
 * carries Postgres session GUCs that drive row-level security:
 *
 * <ul>
 *   <li>{@code app.current_tenant} — set to the request's tenant UUID when
 *       {@link TenantContextHolder} has one.
 *   <li>{@code app.bypass_rls} — set to {@code on} when {@link SystemContext}
 *       is active (background jobs, migrations).
 * </ul>
 *
 * <p>Both GUCs are reset when the wrapped connection is returned to the pool,
 * so a connection cannot leak the previous request's tenant scope to the next
 * request that borrows it.
 */
public class TenantAwareDataSource extends DelegatingDataSource {

  public TenantAwareDataSource(DataSource target) {
    super(target);
  }

  @Override
  public Connection getConnection() throws SQLException {
    return prepare(super.getConnection());
  }

  @Override
  public Connection getConnection(String username, String password) throws SQLException {
    return prepare(super.getConnection(username, password));
  }

  private Connection prepare(Connection conn) throws SQLException {
    applyContext(conn);
    return wrap(conn);
  }

  private static void applyContext(Connection conn) throws SQLException {
    UUID tenantId = TenantContextHolder.getTenantIdOrNull();
    boolean system = SystemContext.isSystem();
    try (Statement stmt = conn.createStatement()) {
      // set_config(name, value, false) sets for the session (until reset).
      // We reset both on connection close so the next borrower starts clean.
      stmt.execute(
          "SELECT set_config('app.current_tenant', "
              + (tenantId == null ? "''" : "'" + tenantId + "'")
              + ", false), set_config('app.bypass_rls', "
              + (system ? "'on'" : "''")
              + ", false)");
    }
  }

  private static void resetContext(Connection conn) {
    // Best-effort reset; we don't want a failure here to mask the real call.
    try (Statement stmt = conn.createStatement()) {
      stmt.execute("SELECT set_config('app.current_tenant', '', false), "
          + "set_config('app.bypass_rls', '', false)");
    } catch (SQLException ignored) {
      // Connection may already be invalid/closed by the pool; nothing to do.
    }
  }

  private static Connection wrap(Connection target) {
    return (Connection)
        Proxy.newProxyInstance(
            TenantAwareDataSource.class.getClassLoader(),
            new Class<?>[] {Connection.class},
            new ResettingHandler(target));
  }

  /** Resets the GUCs on close() before returning the underlying connection to the pool. */
  private static final class ResettingHandler implements InvocationHandler {
    private final Connection target;

    ResettingHandler(Connection target) {
      this.target = target;
    }

    @Override
    public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
      if ("close".equals(method.getName()) && !target.isClosed()) {
        resetContext(target);
      }
      try {
        return method.invoke(target, args);
      } catch (java.lang.reflect.InvocationTargetException e) {
        throw e.getCause();
      }
    }
  }
}
