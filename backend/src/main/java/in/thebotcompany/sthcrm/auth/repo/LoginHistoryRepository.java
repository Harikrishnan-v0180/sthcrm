package in.thebotcompany.sthcrm.auth.repo;

import in.thebotcompany.sthcrm.auth.entity.LoginHistory;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LoginHistoryRepository extends JpaRepository<LoginHistory, UUID> {

  Page<LoginHistory> findByUserIdOrderByLoginAtDesc(UUID userId, Pageable pageable);
}
