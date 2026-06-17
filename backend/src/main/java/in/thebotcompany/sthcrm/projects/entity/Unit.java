package in.thebotcompany.sthcrm.projects.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "units")
@Getter
@Setter
@NoArgsConstructor
public class Unit extends TenantAwareEntity {

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Column(name = "tower_id")
  private UUID towerId;

  @Column(name = "unit_number", nullable = false, length = 50)
  private String unitNumber;

  @Column private Integer floor;

  @Convert(converter = UnitTypeConverter.class)
  @Column(nullable = false, length = 20)
  private UnitType type;

  @Column(name = "carpet_area_sqft", precision = 10, scale = 2)
  private BigDecimal carpetAreaSqft;

  @Column(name = "built_up_sqft", precision = 10, scale = 2)
  private BigDecimal builtUpSqft;

  @Column(name = "super_built_up_sqft", precision = 10, scale = 2)
  private BigDecimal superBuiltUpSqft;

  @Enumerated(EnumType.STRING)
  @Column(length = 20)
  private UnitFacing facing;

  @Column(name = "bhk_config", length = 50)
  private String bhkConfig;

  @Column(name = "base_price")
  private Long basePrice;

  @Column(name = "current_price")
  private Long currentPrice;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "price_breakdown_json", columnDefinition = "jsonb")
  private String priceBreakdownJson;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private UnitStatus status = UnitStatus.available;

  @Column(name = "held_by_user_id")
  private UUID heldByUserId;

  @Column(name = "held_until")
  private Instant heldUntil;

  @Column(name = "held_for_lead_id")
  private UUID heldForLeadId;

  @Version
  @Column(nullable = false)
  private Integer version = 0;
}
