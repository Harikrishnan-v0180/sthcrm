package in.thebotcompany.sthcrm.cp.service;

import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.cp.dto.*;
import in.thebotcompany.sthcrm.cp.entity.*;
import in.thebotcompany.sthcrm.cp.repo.CPCommissionRepository;
import in.thebotcompany.sthcrm.cp.repo.CPCommissionStructureRepository;
import in.thebotcompany.sthcrm.cp.repo.ChannelPartnerRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.repo.LeadRepository;
import in.thebotcompany.sthcrm.projects.entity.Project;
import in.thebotcompany.sthcrm.projects.repo.ProjectRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChannelPartnerService {

  private final ChannelPartnerRepository cpRepository;
  private final CPCommissionStructureRepository structureRepository;
  private final CPCommissionRepository commissionRepository;
  private final ProjectRepository projectRepository;
  private final LeadRepository leadRepository;

  public ChannelPartnerService(
      ChannelPartnerRepository cpRepository,
      CPCommissionStructureRepository structureRepository,
      CPCommissionRepository commissionRepository,
      ProjectRepository projectRepository,
      LeadRepository leadRepository) {
    this.cpRepository = cpRepository;
    this.structureRepository = structureRepository;
    this.commissionRepository = commissionRepository;
    this.projectRepository = projectRepository;
    this.leadRepository = leadRepository;
  }

  // ── Channel Partner CRUD ───────────────────────────────────────

  @Transactional
  public ChannelPartnerResponse createPartner(
      CreateChannelPartnerRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    List<ChannelPartner> existing = cpRepository.findByPhone(tenantId, request.phone());
    if (!existing.isEmpty()) {
      throw new ChannelPartnerException("Channel partner with this phone already exists");
    }

    ChannelPartner cp = new ChannelPartner();
    cp.setName(request.name());
    cp.setCompanyName(request.companyName());
    cp.setContactPerson(request.contactPerson());
    cp.setPhone(request.phone());
    cp.setEmail(request.email());
    cp.setPan(request.pan());
    cp.setGstNumber(request.gstNumber());
    cp.setReraRegistration(request.reraRegistration());
    cp.setBankAccountJson(request.bankAccountJson());
    cp.setAgreementStartDate(request.agreementStartDate());
    cp.setAgreementEndDate(request.agreementEndDate());
    cp.setAgreementDocUrl(request.agreementDocUrl());
    cp.setAddress(request.address());
    cp.setCity(request.city());
    cp.setState(request.state());
    cp.setNotes(request.notes());

    cp = cpRepository.save(cp);
    return ChannelPartnerResponse.fromEntity(cp);
  }

  @Transactional
  public ChannelPartnerResponse updatePartner(UUID id, UpdateChannelPartnerRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));

    if (request.name() != null) cp.setName(request.name());
    if (request.companyName() != null) cp.setCompanyName(request.companyName());
    if (request.contactPerson() != null) cp.setContactPerson(request.contactPerson());
    if (request.phone() != null) cp.setPhone(request.phone());
    if (request.email() != null) cp.setEmail(request.email());
    if (request.pan() != null) cp.setPan(request.pan());
    if (request.gstNumber() != null) cp.setGstNumber(request.gstNumber());
    if (request.reraRegistration() != null) cp.setReraRegistration(request.reraRegistration());
    if (request.bankAccountJson() != null) cp.setBankAccountJson(request.bankAccountJson());
    if (request.agreementStartDate() != null)
      cp.setAgreementStartDate(request.agreementStartDate());
    if (request.agreementEndDate() != null) cp.setAgreementEndDate(request.agreementEndDate());
    if (request.agreementDocUrl() != null) cp.setAgreementDocUrl(request.agreementDocUrl());
    if (request.status() != null) cp.setStatus(request.status());
    if (request.address() != null) cp.setAddress(request.address());
    if (request.city() != null) cp.setCity(request.city());
    if (request.state() != null) cp.setState(request.state());
    if (request.notes() != null) cp.setNotes(request.notes());

    cp = cpRepository.save(cp);
    return ChannelPartnerResponse.fromEntity(cp);
  }

  @Transactional(readOnly = true)
  public ChannelPartnerResponse getPartner(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));
    return ChannelPartnerResponse.fromEntity(cp);
  }

  @Transactional(readOnly = true)
  public Page<ChannelPartnerResponse> listPartners(
      CPStatus status, String search, boolean archivedOnly, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return cpRepository
        .findByTenantFiltered(
            tenantId, status, search != null ? search : "", archivedOnly, pageable)
        .map(ChannelPartnerResponse::fromEntity);
  }

  @Transactional
  public ChannelPartnerResponse archivePartner(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));
    if (cp.getArchivedAt() == null) {
      cp.setArchivedAt(Instant.now());
      cp = cpRepository.save(cp);
    }
    return ChannelPartnerResponse.fromEntity(cp);
  }

  @Transactional
  public ChannelPartnerResponse unarchivePartner(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));
    if (cp.getArchivedAt() != null) {
      cp.setArchivedAt(null);
      cp = cpRepository.save(cp);
    }
    return ChannelPartnerResponse.fromEntity(cp);
  }

  @Transactional(readOnly = true)
  public List<ChannelPartnerSummaryResponse> listActivePartners() {
    UUID tenantId = TenantContextHolder.getTenantId();
    return cpRepository
        .findByTenantIdAndStatusAndDeletedAtIsNullOrderByNameAsc(tenantId, CPStatus.active)
        .stream()
        .map(ChannelPartnerSummaryResponse::fromEntity)
        .toList();
  }

  @Transactional
  public void deletePartner(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));
    cp.softDelete();
    cpRepository.save(cp);
  }

  // ── Commission Structures ──────────────────────────────────────

  @Transactional
  public CommissionStructureResponse createStructure(CreateCommissionStructureRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(request.channelPartnerId(), tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));

    Project project =
        projectRepository
            .findByIdAndTenantId(request.projectId(), tenantId)
            .orElseThrow(
                () -> new ChannelPartnerException("Project not found", HttpStatus.NOT_FOUND));

    CPCommissionStructure structure = new CPCommissionStructure();
    structure.setChannelPartnerId(request.channelPartnerId());
    structure.setProjectId(request.projectId());
    structure.setCommissionType(request.commissionType());
    structure.setCommissionValue(request.commissionValue());
    structure.setPayableOn(request.payableOn());
    structure.setEffectiveFrom(request.effectiveFrom());
    structure.setEffectiveTo(request.effectiveTo());

    structure = structureRepository.save(structure);
    return CommissionStructureResponse.fromEntity(structure, cp.getName(), project.getName());
  }

  @Transactional
  public CommissionStructureResponse updateStructure(
      UUID id, UpdateCommissionStructureRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    CPCommissionStructure structure =
        structureRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException(
                        "Commission structure not found", HttpStatus.NOT_FOUND));

    if (request.projectId() != null) structure.setProjectId(request.projectId());
    if (request.commissionType() != null) structure.setCommissionType(request.commissionType());
    if (request.commissionValue() != null) structure.setCommissionValue(request.commissionValue());
    if (request.payableOn() != null) structure.setPayableOn(request.payableOn());
    if (request.effectiveFrom() != null) structure.setEffectiveFrom(request.effectiveFrom());
    if (request.effectiveTo() != null) structure.setEffectiveTo(request.effectiveTo());

    structure = structureRepository.save(structure);
    return toStructureResponse(structure);
  }

  @Transactional
  public void deleteStructure(UUID id) {
    UUID tenantId = TenantContextHolder.getTenantId();
    CPCommissionStructure structure =
        structureRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException(
                        "Commission structure not found", HttpStatus.NOT_FOUND));
    structure.softDelete();
    structureRepository.save(structure);
  }

  @Transactional(readOnly = true)
  public List<CommissionStructureResponse> listStructuresByPartner(UUID cpId) {
    return structureRepository.findByChannelPartnerIdAndDeletedAtIsNull(cpId).stream()
        .map(this::toStructureResponse)
        .toList();
  }

  // ── Commissions ────────────────────────────────────────────────

  @Transactional
  public CommissionResponse createCommission(CreateCommissionRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();

    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(request.channelPartnerId(), tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException("Channel partner not found", HttpStatus.NOT_FOUND));

    Lead lead =
        leadRepository
            .findByIdAndTenantId(request.leadId(), tenantId)
            .orElseThrow(() -> new ChannelPartnerException("Lead not found", HttpStatus.NOT_FOUND));

    CPCommissionStructure structure =
        structureRepository
            .findByIdAndTenantId(request.structureId(), tenantId)
            .orElseThrow(
                () ->
                    new ChannelPartnerException(
                        "Commission structure not found", HttpStatus.NOT_FOUND));

    Project project =
        projectRepository
            .findByIdAndTenantId(structure.getProjectId(), tenantId)
            .orElseThrow(
                () -> new ChannelPartnerException("Project not found", HttpStatus.NOT_FOUND));

    CPCommission commission = new CPCommission();
    commission.setChannelPartnerId(request.channelPartnerId());
    commission.setLeadId(request.leadId());
    commission.setStructureId(request.structureId());
    commission.setBaseAmount(request.baseAmount());
    commission.setCommissionAmount(request.commissionAmount());
    commission.setTaxAmount(request.taxAmount() != null ? request.taxAmount() : 0L);
    commission.setNetAmount(request.netAmount());

    commission = commissionRepository.save(commission);
    return CommissionResponse.fromEntity(
        commission, cp.getName(), lead.getDisplayId(), lead.getFullName(), project.getName());
  }

  @Transactional
  public CommissionResponse updateCommissionStatus(UUID id, UpdateCommissionStatusRequest request) {
    UUID tenantId = TenantContextHolder.getTenantId();
    CPCommission commission =
        commissionRepository
            .findByIdAndTenantId(id, tenantId)
            .orElseThrow(
                () -> new ChannelPartnerException("Commission not found", HttpStatus.NOT_FOUND));

    commission.setStatus(request.status());
    if (request.paymentReference() != null) {
      commission.setPaymentReference(request.paymentReference());
    }
    if (request.status() == CommissionStatus.paid) {
      commission.setPaidAt(Instant.now());
    }

    commission = commissionRepository.save(commission);
    return toCommissionResponse(commission);
  }

  @Transactional(readOnly = true)
  public List<CommissionResponse> listCommissionsByPartner(UUID cpId) {
    return commissionRepository.findByChannelPartnerIdAndDeletedAtIsNull(cpId).stream()
        .map(this::toCommissionResponse)
        .toList();
  }

  // ── Leads by Partner ───────────────────────────────────────────

  @Transactional(readOnly = true)
  public Page<Lead> getLeadsByPartner(UUID cpId, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return leadRepository.findByChannelPartnerIdAndTenantIdAndDeletedAtIsNull(
        cpId, tenantId, pageable);
  }

  // ── Auto-accrual on booking ────────────────────────────────────

  /**
   * Hook the pipeline calls when a lead transitions to the {@code booked}
   * stage. If the lead has a channel_partner_id and there's an active
   * commission structure for that (CP, project), this creates an
   * {@code accrued} commission row using the lead's budget as the base
   * amount.
   *
   * <p>Caveat: there's no Booking entity yet (Phase 5 in the PRD), so we
   * don't have an authoritative "deal value." Using {@code budgetMax}
   * (falling back to {@code budgetMin}) as the base is the best
   * approximation available now and is captured in the
   * {@code base_amount} column so finance can reconcile later.
   *
   * <p>Idempotent: if a commission row already exists for this lead, no-op.
   */
  @Transactional
  public void accrueOnBookingIfApplicable(UUID leadId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    Lead lead = leadRepository.findById(leadId).orElse(null);
    if (lead == null || lead.getChannelPartnerId() == null) return;

    boolean alreadyAccrued =
        commissionRepository.findByChannelPartnerIdAndDeletedAtIsNull(lead.getChannelPartnerId())
            .stream()
            .anyMatch(c -> leadId.equals(c.getLeadId()) && c.getStatus() != CommissionStatus.cancelled);
    if (alreadyAccrued) return;

    UUID projectId = lead.getProjectId();
    if (projectId == null) return;

    java.time.LocalDate today = java.time.LocalDate.now();
    CPCommissionStructure structure =
        structureRepository.findByChannelPartnerIdAndDeletedAtIsNull(lead.getChannelPartnerId())
            .stream()
            .filter(s -> projectId.equals(s.getProjectId()))
            .filter(s -> s.getEffectiveFrom() == null || !s.getEffectiveFrom().isAfter(today))
            .filter(s -> s.getEffectiveTo() == null || !s.getEffectiveTo().isBefore(today))
            .findFirst()
            .orElse(null);
    if (structure == null) return;

    long baseAmount = 0L;
    if (lead.getBudgetMax() != null) baseAmount = lead.getBudgetMax();
    else if (lead.getBudgetMin() != null) baseAmount = lead.getBudgetMin();
    if (baseAmount <= 0) return; // can't accrue against an unknown deal

    long commissionAmount;
    if (structure.getCommissionType() == CommissionType.percentage) {
      // commission_value is a percent (e.g. 2.5 = 2.5%); base is in paise.
      commissionAmount =
          Math.round(baseAmount * structure.getCommissionValue().doubleValue() / 100.0);
    } else {
      commissionAmount = structure.getCommissionValue().longValue();
    }

    CPCommission c = new CPCommission();
    c.setChannelPartnerId(lead.getChannelPartnerId());
    c.setLeadId(leadId);
    c.setStructureId(structure.getId());
    c.setBaseAmount(baseAmount);
    c.setCommissionAmount(commissionAmount);
    c.setTaxAmount(0L);
    c.setNetAmount(commissionAmount);
    commissionRepository.save(c);
  }

  // ── Performance ────────────────────────────────────────────────

  /**
   * Aggregated stats for a single CP. Three DB hits regardless of how many
   * commission rows the CP has — small enough to render directly on the
   * detail page without further client-side math.
   */
  @Transactional(readOnly = true)
  public CpPerformanceResponse getPerformance(UUID cpId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    ChannelPartner cp =
        cpRepository
            .findByIdAndTenantId(cpId, tenantId)
            .orElseThrow(() -> new ChannelPartnerException("Partner not found", HttpStatus.NOT_FOUND));

    long total = leadRepository.countByChannelPartnerIdAndDeletedAtIsNull(cpId);
    long booked =
        leadRepository.countByChannelPartnerIdAndCurrentStageAndDeletedAtIsNull(
            cpId, in.thebotcompany.sthcrm.leads.entity.LeadStage.booked);
    long lost =
        leadRepository.countByChannelPartnerIdAndCurrentStageAndDeletedAtIsNull(
            cpId, in.thebotcompany.sthcrm.leads.entity.LeadStage.lost);
    long inPipeline = total - booked - lost;
    double conv = total == 0 ? 0.0 : (double) booked / (double) total;

    List<CPCommission> commissions =
        commissionRepository.findByChannelPartnerIdAndDeletedAtIsNull(cpId);
    long accrued = 0, payable = 0, paid = 0;
    for (CPCommission c : commissions) {
      switch (c.getStatus()) {
        case accrued -> accrued += c.getNetAmount();
        case payable -> payable += c.getNetAmount();
        case paid -> paid += c.getNetAmount();
        default -> {
          /* cancelled: ignore */
        }
      }
    }

    return new CpPerformanceResponse(
        cp.getId(),
        cp.getName(),
        total,
        Math.max(0, inPipeline),
        booked,
        lost,
        conv,
        accrued,
        payable,
        paid,
        commissions.size());
  }

  /**
   * Tenant-wide CP leaderboard, ordered by either lead volume or bookings.
   * Aggregates in two queries + one in-memory join.
   */
  @Transactional(readOnly = true)
  public List<CpLeaderboardRow> getLeaderboard(String orderBy, int limit) {
    UUID tenantId = TenantContextHolder.getTenantId();

    Map<UUID, Long> leadCounts = new HashMap<>();
    for (Object[] row : leadRepository.countLeadsByCp(tenantId)) {
      leadCounts.put((UUID) row[0], ((Number) row[1]).longValue());
    }
    Map<UUID, Long> bookingCounts = new HashMap<>();
    for (Object[] row : leadRepository.countBookingsByCp(tenantId)) {
      bookingCounts.put((UUID) row[0], ((Number) row[1]).longValue());
    }

    // Active CPs only; soft-deleted/inactive shouldn't crowd the board.
    List<ChannelPartner> active =
        cpRepository.findByTenantIdAndStatusAndDeletedAtIsNullOrderByNameAsc(
            tenantId, CPStatus.active);

    List<CpLeaderboardRow> out = new ArrayList<>();
    for (ChannelPartner cp : active) {
      long leads = leadCounts.getOrDefault(cp.getId(), 0L);
      long bookings = bookingCounts.getOrDefault(cp.getId(), 0L);
      double conv = leads == 0 ? 0.0 : (double) bookings / (double) leads;
      long earned =
          commissionRepository.findByChannelPartnerIdAndDeletedAtIsNull(cp.getId()).stream()
              .filter(c -> c.getStatus() != CommissionStatus.cancelled)
              .mapToLong(CPCommission::getNetAmount)
              .sum();
      out.add(new CpLeaderboardRow(cp.getId(), cp.getName(), leads, bookings, conv, earned));
    }

    java.util.Comparator<CpLeaderboardRow> cmp =
        "bookings".equalsIgnoreCase(orderBy)
            ? java.util.Comparator.comparingLong(CpLeaderboardRow::bookings).reversed()
            : "commission".equalsIgnoreCase(orderBy)
                ? java.util.Comparator.comparingLong(CpLeaderboardRow::commissionEarnedPaise)
                    .reversed()
                : java.util.Comparator.comparingLong(CpLeaderboardRow::totalLeads).reversed();
    out.sort(cmp);
    return out.stream().limit(Math.max(1, limit)).toList();
  }

  // ── Private helpers ────────────────────────────────────────────

  private CommissionStructureResponse toStructureResponse(CPCommissionStructure structure) {
    UUID tenantId = TenantContextHolder.getTenantId();
    String cpName =
        cpRepository
            .findByIdAndTenantId(structure.getChannelPartnerId(), tenantId)
            .map(ChannelPartner::getName)
            .orElse("Unknown");
    String projectName =
        projectRepository
            .findByIdAndTenantId(structure.getProjectId(), tenantId)
            .map(Project::getName)
            .orElse("Unknown");
    return CommissionStructureResponse.fromEntity(structure, cpName, projectName);
  }

  private CommissionResponse toCommissionResponse(CPCommission commission) {
    UUID tenantId = TenantContextHolder.getTenantId();
    String cpName =
        cpRepository
            .findByIdAndTenantId(commission.getChannelPartnerId(), tenantId)
            .map(ChannelPartner::getName)
            .orElse("Unknown");
    Lead lead = leadRepository.findByIdAndTenantId(commission.getLeadId(), tenantId).orElse(null);
    String leadDisplayId = lead != null ? lead.getDisplayId() : "Unknown";
    String leadName = lead != null ? lead.getFullName() : "Unknown";

    CPCommissionStructure structure =
        structureRepository.findByIdAndTenantId(commission.getStructureId(), tenantId).orElse(null);
    String projectName = "Unknown";
    if (structure != null) {
      projectName =
          projectRepository
              .findByIdAndTenantId(structure.getProjectId(), tenantId)
              .map(Project::getName)
              .orElse("Unknown");
    }

    return CommissionResponse.fromEntity(commission, cpName, leadDisplayId, leadName, projectName);
  }
}
