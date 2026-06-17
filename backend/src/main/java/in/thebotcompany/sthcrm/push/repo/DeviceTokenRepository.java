package in.thebotcompany.sthcrm.push.repo;

import in.thebotcompany.sthcrm.push.entity.DeviceToken;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface DeviceTokenRepository extends JpaRepository<DeviceToken, UUID> {

  Optional<DeviceToken> findByTenantIdAndUserIdAndTokenAndDeletedAtIsNull(
      UUID tenantId, UUID userId, String token);

  List<DeviceToken> findByTenantIdAndUserIdAndDeletedAtIsNull(UUID tenantId, UUID userId);

  @Modifying
  @Query(
      "UPDATE DeviceToken d SET d.deletedAt = CURRENT_TIMESTAMP "
          + "WHERE d.tenantId = :tenantId AND d.userId = :userId AND d.token = :token "
          + "AND d.deletedAt IS NULL")
  int softDelete(@Param("tenantId") UUID tenantId, @Param("userId") UUID userId, @Param("token") String token);
}
