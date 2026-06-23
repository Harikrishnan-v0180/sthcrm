package in.thebotcompany.sthcrm.ai.roleplay.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "roleplay_turns")
@Getter
@Setter
@NoArgsConstructor
public class RolePlayTurn {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "tenant_id", nullable = false, updatable = false)
  private UUID tenantId;

  @Column(name = "session_id", nullable = false, updatable = false)
  private UUID sessionId;

  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private Speaker speaker;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String text;

  @Column(name = "language_code", length = 10)
  private String languageCode;

  @Column(name = "idempotency_key", length = 64)
  private String idempotencyKey;

  @Column(name = "provider_item_id", length = 120)
  private String providerItemId;

  @Enumerated(EnumType.STRING)
  @Column(name = "customer_emotion", length = 30)
  private CustomerEmotion customerEmotion;

  @Enumerated(EnumType.STRING)
  @Column(name = "intent_level", length = 20)
  private IntentLevel intentLevel;

  @Enumerated(EnumType.STRING)
  @Column(name = "objection_type", length = 40)
  private ObjectionType objectionType;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @jakarta.persistence.PrePersist
  protected void onCreate() {
    this.createdAt = Instant.now();
  }
}
