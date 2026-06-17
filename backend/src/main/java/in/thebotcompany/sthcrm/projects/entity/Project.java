package in.thebotcompany.sthcrm.projects.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "projects")
@Getter
@Setter
@NoArgsConstructor
public class Project extends TenantAwareEntity {

  @Column(nullable = false)
  private String name;

  @Column(nullable = false, length = 50)
  private String code;

  @Column(name = "rera_number", length = 100)
  private String reraNumber;

  @Column(columnDefinition = "TEXT")
  private String address;

  @Column(length = 100)
  private String city;

  @Column(length = 100)
  private String state;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private ProjectStatus status = ProjectStatus.planning;

  @Column(name = "launch_date")
  private LocalDate launchDate;

  @Column(name = "possession_date")
  private LocalDate possessionDate;

  @Column(name = "brochure_url", columnDefinition = "TEXT")
  private String brochureUrl;

  @Column(name = "master_plan_url", columnDefinition = "TEXT")
  private String masterPlanUrl;

  @Column(name = "price_per_sqft_min")
  private Long pricePerSqftMin;

  @Column(name = "price_per_sqft_max")
  private Long pricePerSqftMax;

  @Column(name = "archived_at")
  private Instant archivedAt;

  /**
   * Free-form Sales Knowledge questionnaire — 10 sections matching
   * docs/PROJECT_ONBOARDING_QUESTIONNAIRE.md (projectDetails, customerProfile,
   * salesProcess, commonQuestions, commonObjections, siteVisitConversion,
   * competitorComparison, whatsappTemplates, aiMentorBehavior,
   * trainingMaterialsStatus). The AI Mentor reads this directly when a
   * trainee asks project-specific questions.
   */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "sales_knowledge", columnDefinition = "JSONB")
  private String salesKnowledge;

  @Column(name = "sales_knowledge_updated_at")
  private Instant salesKnowledgeUpdatedAt;

  @Column(name = "sales_knowledge_updated_by_user_id")
  private UUID salesKnowledgeUpdatedByUserId;

  /**
   * Hint to the inventory-map UI on how many unit tiles to render per row.
   * Stored on the project so changes survive across users. Defaults to 10.
   */
  @Column(name = "layout_cols", nullable = false)
  private int layoutCols = 10;
}
