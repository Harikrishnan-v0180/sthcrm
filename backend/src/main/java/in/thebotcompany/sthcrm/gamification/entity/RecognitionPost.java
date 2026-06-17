package in.thebotcompany.sthcrm.gamification.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "recognition_posts")
@Getter
@Setter
@NoArgsConstructor
public class RecognitionPost extends TenantAwareEntity {

  @Column(name = "executive_user_id", nullable = false)
  private UUID executiveUserId;

  @Column(name = "posted_by_user_id", nullable = false)
  private UUID postedByUserId;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String message;
}
