package in.thebotcompany.sthcrm.email.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.email.entity.Email;
import in.thebotcompany.sthcrm.email.entity.EmailStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface EmailRepository extends TenantAwareRepository<Email> {

  // Native — JPQL `:p IS NULL` against a null enum makes Postgres unable to
  // infer the parameter type.
  @Query(
      value =
          "SELECT e.* FROM emails e"
              + " WHERE e.tenant_id = :tenantId AND e.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR e.lead_id = CAST(:leadId AS uuid))"
              + " AND (:status IS NULL OR e.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR e.created_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR e.created_at <= CAST(:dateTo AS TIMESTAMPTZ))"
              + " ORDER BY e.created_at DESC",
      countQuery =
          "SELECT COUNT(*) FROM emails e"
              + " WHERE e.tenant_id = :tenantId AND e.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR e.lead_id = CAST(:leadId AS uuid))"
              + " AND (:status IS NULL OR e.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR e.created_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR e.created_at <= CAST(:dateTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<Email> findByTenantFiltered(
      UUID tenantId,
      UUID leadId,
      String status,
      Instant dateFrom,
      Instant dateTo,
      Pageable pageable);

  List<Email> findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID leadId);

  Optional<Email> findByProviderMessageIdAndDeletedAtIsNull(String providerMessageId);
}
