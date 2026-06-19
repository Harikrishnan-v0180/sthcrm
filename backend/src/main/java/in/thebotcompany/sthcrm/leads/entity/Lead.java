package in.thebotcompany.sthcrm.leads.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "leads")
@Getter
@Setter
@NoArgsConstructor
public class Lead extends TenantAwareEntity {

  @Column(name = "display_id", nullable = false, length = 20)
  private String displayId;

  @Column(name = "project_id")
  private UUID projectId;

  @Column(name = "full_name", nullable = false)
  private String fullName;

  @Column(nullable = false, length = 20)
  private String phone;

  @Column(name = "phone_hash", nullable = false, length = 64)
  private String phoneHash;

  @Column private String email;

  @Column(name = "alt_phone", length = 20)
  private String altPhone;

  @Column(length = 100)
  private String source;

  @Column(name = "source_id")
  private UUID sourceId;

  @Column(name = "campaign_id")
  private UUID campaignId;

  @Column(name = "budget_min")
  private Long budgetMin;

  @Column(name = "budget_max")
  private Long budgetMax;

  @Column(name = "preferred_bhk", length = 50)
  private String preferredBhk;

  @Column(name = "preferred_facing", length = 20)
  private String preferredFacing;

  @Column(name = "possession_timeline", length = 100)
  private String possessionTimeline;

  @Enumerated(EnumType.STRING)
  @Column(name = "current_stage", nullable = false, length = 30)
  private LeadStage currentStage = LeadStage.fresh;

  @Column(name = "lost_reason", columnDefinition = "TEXT")
  private String lostReason;

  @Column(name = "assigned_to_user_id")
  private UUID assignedToUserId;

  @Column(name = "assigned_at")
  private Instant assignedAt;

  @Column(name = "assigned_by_user_id")
  private UUID assignedByUserId;

  @Column(name = "owner_team_id")
  private UUID ownerTeamId;

  @Column(name = "channel_partner_id")
  private UUID channelPartnerId;

  @Column private Integer score;

  @Enumerated(EnumType.STRING)
  @Column(length = 10)
  private LeadTemperature temperature;

  @Column(name = "last_contacted_at")
  private Instant lastContactedAt;

  @Column(name = "next_followup_at")
  private Instant nextFollowupAt;

  @Column(name = "created_by_user_id")
  private UUID createdByUserId;

  @Column(name = "archived_at")
  private Instant archivedAt;

  /**
   * Lead has opted out of automated messaging (replied STOP / UNSUBSCRIBE).
   * Every outbound automation must check this before sending. Set by the
   * inbound webhook when intent=unsubscribe is detected.
   */
  @Column(name = "do_not_contact", nullable = false)
  private boolean doNotContact = false;

  @Column(name = "opted_out_at")
  private Instant optedOutAt;

  @Column(name = "consent_given", nullable = false)
  private boolean consentGiven = false;

  @Column(name = "consent_given_at")
  private Instant consentGivenAt;

  @Column(name = "erased_at")
  private Instant erasedAt;

  @Column(name = "erased_by_user_id")
  private UUID erasedByUserId;

  @ElementCollection(fetch = jakarta.persistence.FetchType.EAGER)
  @CollectionTable(name = "lead_tags", joinColumns = @JoinColumn(name = "lead_id"))
  @Column(name = "tag")
  private Set<String> tags = new HashSet<>();
}
