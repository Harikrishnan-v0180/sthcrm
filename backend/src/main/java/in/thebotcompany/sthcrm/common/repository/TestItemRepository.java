package in.thebotcompany.sthcrm.common.repository;

import in.thebotcompany.sthcrm.common.entity.TestItem;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public interface TestItemRepository extends TenantAwareRepository<TestItem> {

  List<TestItem> findByNameAndTenantIdAndDeletedAtIsNull(String name, UUID tenantId);
}
