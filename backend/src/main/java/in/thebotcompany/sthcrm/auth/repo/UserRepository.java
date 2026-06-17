package in.thebotcompany.sthcrm.auth.repo;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends TenantAwareRepository<User> {

  @Query(
      "SELECT u FROM User u WHERE u.email = :email AND u.tenantId = :tenantId AND u.deletedAt IS NULL")
  Optional<User> findByEmailAndTenantId(String email, UUID tenantId);

  @Query(
      "SELECT u FROM User u WHERE u.phone = :phone AND u.tenantId = :tenantId AND u.deletedAt IS NULL")
  Optional<User> findByPhoneAndTenantId(String phone, UUID tenantId);

  @Query("SELECT u FROM User u WHERE u.tenantId = :tenantId AND u.deletedAt IS NULL")
  Page<User> findAllByTenantId(UUID tenantId, Pageable pageable);

  @Query(
      "SELECT u FROM User u WHERE u.tenantId = :tenantId AND u.deletedAt IS NULL"
          + " AND (:query = '' OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%'))"
          + " OR LOWER(u.email) LIKE LOWER(CONCAT('%', :query, '%'))"
          + " OR u.phone LIKE CONCAT('%', :query, '%'))"
          + " AND (:role IS NULL OR u.role = :role)"
          + " AND (:status IS NULL OR u.status = :status)"
          + " AND (:teamId IS NULL OR u.teamId = :teamId)")
  Page<User> searchUsers(
      UUID tenantId,
      String query,
      UserRole role,
      UserStatus status,
      UUID teamId,
      Pageable pageable);

  @Query(
      "SELECT u FROM User u WHERE u.tenantId = :tenantId AND u.deletedAt IS NULL"
          + " AND u.status = in.thebotcompany.sthcrm.auth.entity.UserStatus.active"
          + " AND u.role IN :roles")
  List<User> findActiveByTenantIdAndRoleIn(UUID tenantId, Collection<UserRole> roles);
}
