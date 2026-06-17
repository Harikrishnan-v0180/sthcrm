package in.thebotcompany.sthcrm.cp;

import static org.assertj.core.api.Assertions.*;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.cp.entity.CPCommission;
import in.thebotcompany.sthcrm.cp.entity.CPCommissionStructure;
import in.thebotcompany.sthcrm.cp.entity.CPStatus;
import in.thebotcompany.sthcrm.cp.entity.ChannelPartner;
import in.thebotcompany.sthcrm.cp.entity.CommissionPayableOn;
import in.thebotcompany.sthcrm.cp.entity.CommissionStatus;
import in.thebotcompany.sthcrm.cp.entity.CommissionType;
import in.thebotcompany.sthcrm.cp.repo.CPCommissionRepository;
import in.thebotcompany.sthcrm.cp.repo.CPCommissionStructureRepository;
import in.thebotcompany.sthcrm.cp.repo.ChannelPartnerRepository;
import in.thebotcompany.sthcrm.cp.service.ChannelPartnerService;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.pipeline.dto.StageMoveRequest;
import in.thebotcompany.sthcrm.pipeline.service.PipelineService;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.entity.ProjectStatus;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * Covers the highest-revenue path in the CRM: lead is attributed to a CP, lead moves
 * to {@code booked}, a commission row gets written.
 *
 * <p>{@link ChannelPartnerService#accrueOnBookingIfApplicable(UUID)} runs inside the
 * same transaction as {@link PipelineService#moveStage}, so a failure here rolls
 * back the stage move too — better than half-booked-without-payout.
 *
 * <p>Tests exercise the service directly for unit-level assertions on the math, and
 * one end-to-end path through PipelineService.moveStage(booked) to verify the wiring
 * survives the @Transactional + AOP boundary.
 */
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class CommissionAccrualTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  // Outside the V22/V25/Auth/Lead/Visit/Task test phone ranges.
  static final String ACTOR_PHONE = "+919999999951";

  @Autowired private ChannelPartnerService channelPartnerService;
  @Autowired private PipelineService pipelineService;
  @Autowired private ChannelPartnerRepository cpRepository;
  @Autowired private CPCommissionStructureRepository structureRepository;
  @Autowired private CPCommissionRepository commissionRepository;
  @Autowired private ProjectRepository projectRepository;
  @Autowired private LeadRepository leadRepository;
  @Autowired private UserRepository userRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  // Seeded once per class — needs to be a real user so the FK on
  // lead_stage_history.moved_by_user_id passes when PipelineService.moveStage
  // writes the history row inside test #9.
  static UUID actorUserId;

  @BeforeAll
  static void seedActor(
      @Autowired UserRepository userRepository, @Autowired PasswordEncoder passwordEncoder) {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      actorUserId =
          userRepository
              .findByPhoneAndTenantId(ACTOR_PHONE, TENANT_ID)
              .orElseGet(
                  () -> {
                    User u = new User();
                    u.setTenantId(TENANT_ID);
                    u.setEmail("commission-actor@sth.in");
                    u.setPhone(ACTOR_PHONE);
                    u.setPasswordHash(passwordEncoder.encode("Actor@1234"));
                    u.setFullName("Commission Actor");
                    u.setRole(UserRole.SALES_HEAD);
                    u.setStatus(UserStatus.active);
                    return userRepository.save(u);
                  })
              .getId();
    } finally {
      TenantContextHolder.clear();
    }
  }

  private UUID projectId;
  private UUID cpId;

  @BeforeEach
  void setUp() {
    TenantContextHolder.setTenantId(TENANT_ID);

    Project project = new Project();
    project.setTenantId(TENANT_ID);
    project.setName("CP Commission Project");
    project.setCode("CPCOMM-" + UUID.randomUUID().toString().substring(0, 8));
    project.setStatus(ProjectStatus.planning);
    projectId = projectRepository.save(project).getId();

    ChannelPartner cp = new ChannelPartner();
    cp.setTenantId(TENANT_ID);
    cp.setName("Sky CP " + UUID.randomUUID().toString().substring(0, 6));
    cp.setPhone("+919800000099");
    cp.setStatus(CPStatus.active);
    cpId = cpRepository.save(cp).getId();
  }

  @AfterEach
  void clearTenant() {
    TenantContextHolder.clear();
  }

  // =========================================================
  // Happy path — percentage structure
  // budgetMax = ₹50,00,000 (50,00,000 paise as long), pct = 2.5
  // expected commission = 1,25,000
  // =========================================================
  @Test
  @Order(1)
  void accruesPercentageCommissionOnBooking() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("2.5"));

    UUID leadId = seedLeadWithBudget(/* budgetMax */ 50_00_000L);

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    List<CPCommission> rows = commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId);
    assertThat(rows).hasSize(1);
    CPCommission c = rows.getFirst();
    assertThat(c.getChannelPartnerId()).isEqualTo(cpId);
    assertThat(c.getBaseAmount()).isEqualTo(50_00_000L);
    assertThat(c.getCommissionAmount()).isEqualTo(1_25_000L); // 50,00,000 * 2.5 / 100
    assertThat(c.getTaxAmount()).isEqualTo(0L);
    assertThat(c.getNetAmount()).isEqualTo(1_25_000L);
    assertThat(c.getStatus()).isEqualTo(CommissionStatus.accrued);
    assertThat(c.getTenantId()).isEqualTo(TENANT_ID);
  }

  // =========================================================
  // Happy path — fixed structure
  // structure.commissionValue = 75,000 → commission stays 75,000
  // regardless of budgetMax
  // =========================================================
  @Test
  @Order(2)
  void accruesFixedCommissionOnBooking() {
    seedActiveStructure(CommissionType.fixed, new BigDecimal("75000"));

    UUID leadId = seedLeadWithBudget(40_00_000L);

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    List<CPCommission> rows = commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId);
    assertThat(rows).hasSize(1);
    assertThat(rows.getFirst().getCommissionAmount()).isEqualTo(75_000L);
    assertThat(rows.getFirst().getBaseAmount()).isEqualTo(40_00_000L);
  }

  // =========================================================
  // Idempotency — re-running is a no-op (covers the "stage flips
  // back to booked from a cancellation" path)
  // =========================================================
  @Test
  @Order(3)
  void doesNotDoubleAccrueWhenCalledTwice() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("2.0"));
    UUID leadId = seedLeadWithBudget(60_00_000L);

    channelPartnerService.accrueOnBookingIfApplicable(leadId);
    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    assertThat(commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId)).hasSize(1);
  }

  // =========================================================
  // No CP attributed to the lead → no commission row
  // (most leads are direct walk-ins, this is the common branch)
  // =========================================================
  @Test
  @Order(4)
  void doesNotAccrueWhenLeadHasNoChannelPartner() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("2.0"));

    Lead lead = baseLead();
    lead.setBudgetMax(50_00_000L);
    lead.setChannelPartnerId(null); // direct walk-in
    UUID leadId = leadRepository.save(lead).getId();

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    assertThat(commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId)).isEmpty();
  }

  // =========================================================
  // Lead has CP but no structure exists for (cp, project) → no-op
  // (CP signed up but hasn't been priced for this project yet)
  // =========================================================
  @Test
  @Order(5)
  void doesNotAccrueWhenNoActiveStructure() {
    UUID leadId = seedLeadWithBudget(50_00_000L);
    // intentionally no structure seeded

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    assertThat(commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId)).isEmpty();
  }

  // =========================================================
  // Structure exists but effective_to is in the past → no-op
  // (CP agreement lapsed — don't accrue against expired terms)
  // =========================================================
  @Test
  @Order(6)
  void doesNotAccrueWhenStructureExpired() {
    CPCommissionStructure s = new CPCommissionStructure();
    s.setTenantId(TENANT_ID);
    s.setChannelPartnerId(cpId);
    s.setProjectId(projectId);
    s.setCommissionType(CommissionType.percentage);
    s.setCommissionValue(new BigDecimal("2.0"));
    s.setPayableOn(CommissionPayableOn.booking);
    s.setEffectiveFrom(LocalDate.now().minusYears(2));
    s.setEffectiveTo(LocalDate.now().minusDays(1)); // expired yesterday
    structureRepository.save(s);

    UUID leadId = seedLeadWithBudget(50_00_000L);

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    assertThat(commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId)).isEmpty();
  }

  // =========================================================
  // Budget unknown → no-op (can't compute against a zero base)
  // =========================================================
  @Test
  @Order(7)
  void doesNotAccrueWhenBudgetUnknown() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("2.5"));

    Lead lead = baseLead();
    lead.setBudgetMin(null);
    lead.setBudgetMax(null);
    UUID leadId = leadRepository.save(lead).getId();

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    assertThat(commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId)).isEmpty();
  }

  // =========================================================
  // Falls back to budgetMin when budgetMax is null
  // =========================================================
  @Test
  @Order(8)
  void fallsBackToBudgetMinWhenMaxNull() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("2.0"));

    Lead lead = baseLead();
    lead.setBudgetMin(30_00_000L);
    lead.setBudgetMax(null);
    UUID leadId = leadRepository.save(lead).getId();

    channelPartnerService.accrueOnBookingIfApplicable(leadId);

    List<CPCommission> rows = commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId);
    assertThat(rows).hasSize(1);
    assertThat(rows.getFirst().getBaseAmount()).isEqualTo(30_00_000L);
    assertThat(rows.getFirst().getCommissionAmount()).isEqualTo(60_000L); // 30L * 2%
  }

  // =========================================================
  // End-to-end through PipelineService.moveStage(booked):
  // verifies the wiring survives the @Transactional / AOP boundary
  // and that the same-transaction promise from the comment holds —
  // a commission row exists after the stage move commits.
  // =========================================================
  @Test
  @Order(9)
  void pipelineMoveToBookedTriggersAccrual() {
    seedActiveStructure(CommissionType.percentage, new BigDecimal("3.0"));
    UUID leadId = seedLeadWithBudget(40_00_000L);

    pipelineService.moveStage(
        leadId, new StageMoveRequest(LeadStage.booked, "Customer signed AOA"), actorUserId);

    Lead reloaded = leadRepository.findByIdAndTenantId(leadId, TENANT_ID).orElseThrow();
    assertThat(reloaded.getCurrentStage()).isEqualTo(LeadStage.booked);

    List<CPCommission> rows = commissionRepository.findByLeadIdAndDeletedAtIsNull(leadId);
    assertThat(rows).hasSize(1);
    assertThat(rows.getFirst().getCommissionAmount()).isEqualTo(1_20_000L); // 40L * 3%
  }

  // ── helpers ────────────────────────────────────────────────────

  private void seedActiveStructure(CommissionType type, BigDecimal value) {
    CPCommissionStructure s = new CPCommissionStructure();
    s.setTenantId(TENANT_ID);
    s.setChannelPartnerId(cpId);
    s.setProjectId(projectId);
    s.setCommissionType(type);
    s.setCommissionValue(value);
    s.setPayableOn(CommissionPayableOn.booking);
    s.setEffectiveFrom(LocalDate.now().minusDays(30));
    s.setEffectiveTo(null); // open-ended
    structureRepository.save(s);
  }

  private Lead baseLead() {
    Lead lead = new Lead();
    lead.setTenantId(TENANT_ID);
    lead.setDisplayId("CPCOMM-" + UUID.randomUUID().toString().substring(0, 6));
    lead.setFullName("Commission Test Lead");
    lead.setPhone("+919000000099");
    lead.setPhoneHash("0".repeat(64));
    lead.setSource("cp-referral");
    lead.setCurrentStage(LeadStage.fresh);
    lead.setProjectId(projectId);
    lead.setChannelPartnerId(cpId);
    return lead;
  }

  private UUID seedLeadWithBudget(long budgetMax) {
    Lead lead = baseLead();
    lead.setBudgetMax(budgetMax);
    return leadRepository.save(lead).getId();
  }
}
