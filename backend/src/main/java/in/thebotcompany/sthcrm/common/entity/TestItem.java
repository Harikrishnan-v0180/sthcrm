package in.thebotcompany.sthcrm.common.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Test entity for validating infrastructure: audit logging, soft delete, tenant filtering. Will be
 * superseded by real module entities.
 */
@Entity
@Table(name = "test_items")
@Getter
@Setter
@NoArgsConstructor
public class TestItem extends TenantAwareEntity {

  @Column(nullable = false)
  private String name;

  @Column private String description;

  public TestItem(String name, String description) {
    this.name = name;
    this.description = description;
  }
}
