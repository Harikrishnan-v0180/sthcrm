package in.thebotcompany.sthcrm.notifications.repo;

import in.thebotcompany.sthcrm.notifications.entity.NotificationPreference;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationPreferenceRepository
    extends JpaRepository<NotificationPreference, UUID> {

  List<NotificationPreference> findByTenantIdAndUserId(UUID tenantId, UUID userId);

  Optional<NotificationPreference> findByTenantIdAndUserIdAndType(
      UUID tenantId, UUID userId, String type);
}
