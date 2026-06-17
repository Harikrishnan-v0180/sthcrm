package in.thebotcompany.sthcrm.common.tenant;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a method or class as a "system boundary" — code that legitimately
 * needs to read or write rows across tenants. When applied, every invocation
 * runs inside {@link SystemContext#runAsSystem(java.util.function.Supplier)},
 * which flips {@code app.bypass_rls=on} on the JDBC connection so Postgres
 * row-level-security policies allow the call to see all tenants.
 *
 * <p>Use sparingly. Auth (cross-tenant user lookup before a tenant is known),
 * webhooks (resolving the tenant from a payload), and scheduled jobs (per-
 * tenant iteration that has to list tenants first) are the only legitimate
 * users — production request paths must never bypass RLS.
 */
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface SystemBoundary {}
