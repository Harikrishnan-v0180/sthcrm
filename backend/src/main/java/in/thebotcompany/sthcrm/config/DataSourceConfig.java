package in.thebotcompany.sthcrm.config;

import com.zaxxer.hikari.HikariDataSource;
import in.thebotcompany.sthcrm.common.tenant.SystemContext;
import in.thebotcompany.sthcrm.common.tenant.TenantAwareDataSource;
import javax.sql.DataSource;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.boot.autoconfigure.jdbc.JdbcConnectionDetails;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.datasource.LazyConnectionDataSourceProxy;

/**
 * Wraps the application's Hikari pool so every connection carries the
 * tenant-isolation GUCs used by Postgres RLS (see V42__row_level_security.sql).
 *
 * <p>Flyway runs against the same pool but with {@link SystemContext} active,
 * which sets {@code app.bypass_rls=on} so DDL can touch every tenant.
 */
@Configuration
public class DataSourceConfig {

  /**
   * The raw, un-wrapped pool. Bridges two sources of connection settings:
   *
   * <ul>
   *   <li><b>Prod / dev:</b> {@link DataSourceProperties} bound from
   *       {@code spring.datasource.*} YAML — always available because Spring
   *       Boot's {@code DataSourceAutoConfiguration} registers it
   *       unconditionally.
   *   <li><b>Tests with {@code @ServiceConnection}:</b> Testcontainers
   *       registers a {@link JdbcConnectionDetails} bean that overrides
   *       the YAML URL with the live container's host/port.
   * </ul>
   *
   * <p>{@code JdbcConnectionDetails} is injected via {@link ObjectProvider}
   * so it can be absent. When absent (prod path), we fall back to
   * {@code DataSourceProperties.initializeDataSourceBuilder()}, the original
   * working behaviour.
   *
   * <p><b>Why the indirection:</b> An earlier rewrite (commit {@code bbb077c},
   * reverted) tried to depend on {@code JdbcConnectionDetails} alone. That
   * worked in tests but crashed the prod context on startup because our
   * {@code @Primary DataSource} bean (below) disables {@code
   * DataSourceAutoConfiguration}'s {@code PropertiesJdbcConnectionDetails}
   * registration. {@code JdbcConnectionDetails} ends up unsatisfiable, which
   * cascades through {@code partnerApiKeyRepository → apiKeyAuthenticationFilter
   * → securityConfig}. The {@code ObjectProvider} guard avoids that trap.
   *
   * <p>{@code @ConfigurationProperties("spring.datasource.hikari")} still
   * applies on top of the constructed bean, so pool-tuning YAML keys
   * (maximumPoolSize, connectionTimeout, etc.) keep working in both modes.
   */
  @Bean(name = "rawDataSource", destroyMethod = "close")
  @ConfigurationProperties("spring.datasource.hikari")
  public HikariDataSource rawDataSource(
      DataSourceProperties properties,
      ObjectProvider<JdbcConnectionDetails> connectionDetailsProvider) {
    JdbcConnectionDetails details = connectionDetailsProvider.getIfAvailable();
    if (details != null) {
      return DataSourceBuilder.create()
          .type(HikariDataSource.class)
          .driverClassName(details.getDriverClassName())
          .url(details.getJdbcUrl())
          .username(details.getUsername())
          .password(details.getPassword())
          .build();
    }
    return properties.initializeDataSourceBuilder().type(HikariDataSource.class).build();
  }

  @Bean
  @Primary
  public DataSource dataSource(@Qualifier("rawDataSource") HikariDataSource raw) {
    // Lazy-acquire so Spring's tx manager doesn't grab a connection (and lock
    // in its GUCs) until the first JDBC call. That lets a service method open
    // its own SystemContext scope before any RLS-sensitive work runs.
    return new LazyConnectionDataSourceProxy(new TenantAwareDataSource(raw));
  }

  /**
   * Run Flyway with RLS bypass — migrations need to touch every tenant.
   * Flyway resolves the @Primary DataSource (our wrapped one) on its own; we
   * just open a system-context scope around the migrate() call.
   */
  @Bean
  public FlywayMigrationStrategy flywayMigrationStrategy() {
    return flyway -> SystemContext.runAsSystem(flyway::migrate);
  }

  /** Silences Flyway's check for migrations on a checksum mismatch (already disabled in YAML). */
  @Bean
  public FlywayConfigurationCustomizer flywayConfigurationCustomizer() {
    return (FluentConfiguration config) -> {};
  }
}
