package in.thebotcompany.sthcrm.leads.repo;

import in.thebotcompany.sthcrm.leads.entity.LeadNote;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadNoteRepository extends JpaRepository<LeadNote, UUID> {

  List<LeadNote> findByLeadIdAndTenantIdOrderByCreatedAtDesc(UUID leadId, UUID tenantId);
}
