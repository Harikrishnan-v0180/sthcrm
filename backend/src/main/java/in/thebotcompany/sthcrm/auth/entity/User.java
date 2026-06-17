package in.thebotcompany.sthcrm.auth.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User extends TenantAwareEntity {

  @Column private String email;

  @Column private String phone;

  @JsonIgnore
  @Column(name = "password_hash", nullable = false)
  private String passwordHash;

  @Column(name = "full_name", nullable = false)
  private String fullName;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private UserRole role;

  @Column(name = "team_id")
  private UUID teamId;

  @Column(name = "reporting_manager_id")
  private UUID reportingManagerId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private UserStatus status = UserStatus.active;

  @Column(name = "last_login_at")
  private Instant lastLoginAt;

  @Column(length = 500)
  private String address;

  @Column(name = "date_of_birth")
  private LocalDate dateOfBirth;

  @Enumerated(EnumType.STRING)
  @Column(length = 20)
  private Gender gender;

  @Column(name = "must_change_password", nullable = false)
  private boolean mustChangePassword = false;

  @Column(name = "temp_password_issued_at")
  private Instant tempPasswordIssuedAt;
}
