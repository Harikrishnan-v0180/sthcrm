package in.thebotcompany.sthcrm.common.tenant;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Wraps every invocation of an {@link SystemBoundary}-annotated method (or
 * any method on an {@link SystemBoundary}-annotated class) in
 * {@link SystemContext#runAsSystem}. Combined with
 * {@code LazyConnectionDataSourceProxy}, this means the JDBC connection is
 * borrowed only after the system flag is on, so RLS bypass is in effect
 * for every query the wrapped method makes.
 *
 * <p>Runs at {@code HIGHEST_PRECEDENCE} so it wraps around Spring's
 * transactional advice — the {@code @Transactional} method gets its
 * connection while we're already inside a system scope.
 */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SystemBoundaryAspect {

  @Around(
      "@within(in.thebotcompany.sthcrm.common.tenant.SystemBoundary)"
          + " || @annotation(in.thebotcompany.sthcrm.common.tenant.SystemBoundary)")
  public Object aroundSystemBoundary(ProceedingJoinPoint pjp) throws Throwable {
    Throwable[] caught = new Throwable[1];
    Object result =
        SystemContext.runAsSystem(
            () -> {
              try {
                return pjp.proceed();
              } catch (Throwable t) {
                caught[0] = t;
                return null;
              }
            });
    if (caught[0] != null) {
      throw caught[0];
    }
    return result;
  }
}
