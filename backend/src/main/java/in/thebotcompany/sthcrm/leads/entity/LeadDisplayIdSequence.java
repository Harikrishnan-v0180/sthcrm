package in.thebotcompany.sthcrm.leads.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "lead_display_id_sequences")
@IdClass(LeadDisplayIdSequence.LeadDisplayIdSequenceId.class)
@Getter
@Setter
@NoArgsConstructor
public class LeadDisplayIdSequence {

  @Id
  @Column(name = "tenant_id", nullable = false)
  private UUID tenantId;

  @Id
  @Column(nullable = false)
  private int year;

  @Column(name = "next_val", nullable = false)
  private long nextVal = 1;

  @Getter
  @Setter
  @NoArgsConstructor
  @AllArgsConstructor
  @EqualsAndHashCode
  public static class LeadDisplayIdSequenceId implements Serializable {
    private UUID tenantId;
    private int year;
  }
}
