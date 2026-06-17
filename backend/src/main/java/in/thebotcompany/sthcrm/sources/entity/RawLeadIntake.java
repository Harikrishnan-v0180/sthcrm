package in.thebotcompany.sthcrm.sources.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "raw_lead_intake")
@Getter
@Setter
@NoArgsConstructor
public class RawLeadIntake {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "source_id", nullable = false)
  private UUID sourceId;

  @Column(name = "campaign_id")
  private UUID campaignId;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "raw_payload_json", columnDefinition = "JSONB", nullable = false)
  private String rawPayloadJson;

  @Column(nullable = false)
  private boolean processed = false;

  @Column(name = "lead_id")
  private UUID leadId;

  @Column(name = "error_message", columnDefinition = "TEXT")
  private String errorMessage;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
