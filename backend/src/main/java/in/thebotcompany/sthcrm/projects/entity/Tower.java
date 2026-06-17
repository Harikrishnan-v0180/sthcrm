package in.thebotcompany.sthcrm.projects.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "towers")
@Getter
@Setter
@NoArgsConstructor
public class Tower extends TenantAwareEntity {

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Column(nullable = false)
  private String name;

  @Column(name = "total_floors")
  private Integer totalFloors;

  @Column(name = "total_units")
  private Integer totalUnits;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private ProjectStatus status = ProjectStatus.planning;
}
