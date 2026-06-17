package in.thebotcompany.sthcrm.cp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.cp.entity.CPStatus;
import in.thebotcompany.sthcrm.cp.entity.ChannelPartner;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface ChannelPartnerRepository extends TenantAwareRepository<ChannelPartner> {

  @Query(
      "SELECT cp FROM ChannelPartner cp WHERE cp.tenantId = :tenantId AND cp.deletedAt IS NULL"
          + " AND ((:archivedOnly = FALSE AND cp.archivedAt IS NULL)"
          + "      OR (:archivedOnly = TRUE AND cp.archivedAt IS NOT NULL))"
          + " AND (:status IS NULL OR cp.status = :status)"
          + " AND (:search = '' OR LOWER(cp.name) LIKE LOWER(CONCAT('%', :search, '%'))"
          + "      OR LOWER(cp.companyName) LIKE LOWER(CONCAT('%', :search, '%'))"
          + "      OR cp.phone LIKE CONCAT('%', :search, '%'))"
          + " ORDER BY cp.name ASC")
  Page<ChannelPartner> findByTenantFiltered(
      UUID tenantId, CPStatus status, String search, boolean archivedOnly, Pageable pageable);

  List<ChannelPartner> findByTenantIdAndStatusAndDeletedAtIsNullOrderByNameAsc(
      UUID tenantId, CPStatus status);

  @Query(
      "SELECT cp FROM ChannelPartner cp WHERE cp.tenantId = :tenantId AND cp.deletedAt IS NULL"
          + " AND cp.phone = :phone")
  List<ChannelPartner> findByPhone(UUID tenantId, String phone);
}
