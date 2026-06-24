package in.thebotcompany.p2crm.auth.repo;

import in.thebotcompany.p2crm.auth.entity.LoginHistory;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LoginHistoryRepository extends JpaRepository<LoginHistory, UUID> {

  Page<LoginHistory> findByUserIdOrderByLoginAtDesc(UUID userId, Pageable pageable);
}
