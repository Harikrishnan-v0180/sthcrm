package in.thebotcompany.sthcrm.auth.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "login_history")
@Getter
@Setter
@NoArgsConstructor
public class LoginHistory {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  @Column(updatable = false, nullable = false)
  private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "login_at", nullable = false)
  private Instant loginAt;

  @Column(name = "ip_address", length = 45)
  private String ipAddress;

  @Column(name = "user_agent")
  private String userAgent;

  @Column(nullable = false)
  private boolean success;

  @Column(name = "failure_reason", length = 100)
  private String failureReason;

  @PrePersist
  protected void onCreate() {
    if (this.loginAt == null) {
      this.loginAt = Instant.now();
    }
  }
}
