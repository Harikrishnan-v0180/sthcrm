package in.thebotcompany.p2crm.auth.entity;

import in.thebotcompany.p2crm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "teams")
@Getter
@Setter
@NoArgsConstructor
public class Team extends TenantAwareEntity {

  @Column(nullable = false)
  private String name;

  @Column(name = "manager_user_id")
  private UUID managerUserId;
}
