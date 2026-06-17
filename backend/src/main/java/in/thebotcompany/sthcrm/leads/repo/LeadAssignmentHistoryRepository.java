package in.thebotcompany.sthcrm.leads.repo;

import in.thebotcompany.sthcrm.leads.entity.LeadAssignmentHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadAssignmentHistoryRepository
    extends JpaRepository<LeadAssignmentHistory, UUID> {

  List<LeadAssignmentHistory> findByLeadIdAndTenantIdOrderByCreatedAtDesc(
      UUID leadId, UUID tenantId);
}
