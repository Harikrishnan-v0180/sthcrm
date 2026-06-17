package in.thebotcompany.sthcrm.sources.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "campaigns")
@Getter
@Setter
@NoArgsConstructor
public class Campaign extends TenantAwareEntity {

  @Column(name = "source_id", nullable = false)
  private UUID sourceId;

  @Column(nullable = false)
  private String name;

  @Column(name = "start_date")
  private LocalDate startDate;

  @Column(name = "end_date")
  private LocalDate endDate;

  @Column private Long budget;

  @Column(name = "cost_per_lead_estimated")
  private Long costPerLeadEstimated;

  @Column(name = "target_lead_count")
  private Integer targetLeadCount;

  @Column(name = "target_conversion_rate", precision = 5, scale = 2)
  private BigDecimal targetConversionRate;

  // JSONB column — without @JdbcTypeCode(SqlTypes.JSON) Hibernate binds the value as VARCHAR
  // and Postgres rejects the UPDATE because it won't implicitly cast varchar → jsonb.
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "meta_data_json", columnDefinition = "JSONB")
  private String metaDataJson;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CampaignStatus status = CampaignStatus.active;
}
