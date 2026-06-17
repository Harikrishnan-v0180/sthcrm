package in.thebotcompany.sthcrm.auth.repo;

import in.thebotcompany.sthcrm.auth.entity.Team;
import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TeamRepository extends TenantAwareRepository<Team> {}
