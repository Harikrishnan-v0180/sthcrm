package in.thebotcompany.sthcrm.common;

import org.springframework.beans.BeansException;
import org.springframework.context.ApplicationContext;
import org.springframework.context.ApplicationContextAware;
import org.springframework.stereotype.Component;

/**
 * Static accessor for the Spring ApplicationContext. Used by JPA EntityListeners which are not
 * Spring-managed beans and cannot use @Autowired.
 */
@Component
public class SpringContextHolder implements ApplicationContextAware {

  private static ApplicationContext applicationContext;

  @Override
  public void setApplicationContext(ApplicationContext context) throws BeansException {
    applicationContext = context;
  }

  public static <T> T getBean(Class<T> beanClass) {
    if (applicationContext == null) {
      return null;
    }
    return applicationContext.getBean(beanClass);
  }
}
