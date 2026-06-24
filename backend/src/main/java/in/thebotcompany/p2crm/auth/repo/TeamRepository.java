package in.thebotcompany.p2crm.auth.repo;

import in.thebotcompany.p2crm.auth.entity.Team;
import in.thebotcompany.p2crm.common.repository.TenantAwareRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TeamRepository extends TenantAwareRepository<Team> {}
