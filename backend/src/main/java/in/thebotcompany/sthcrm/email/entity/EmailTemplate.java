package in.thebotcompany.sthcrm.email.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "email_templates")
@Getter
@Setter
@NoArgsConstructor
public class EmailTemplate extends TenantAwareEntity {

  @Column(nullable = false, length = 255)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private EmailTemplateCategory category;

  @Column(name = "subject_template", nullable = false, length = 998)
  private String subjectTemplate;

  @Column(name = "html_body_template", nullable = false, columnDefinition = "TEXT")
  private String htmlBodyTemplate;

  @Column(name = "text_body_template", columnDefinition = "TEXT")
  private String textBodyTemplate;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "variables_json", columnDefinition = "JSONB")
  private String variablesJson;

  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;
}
