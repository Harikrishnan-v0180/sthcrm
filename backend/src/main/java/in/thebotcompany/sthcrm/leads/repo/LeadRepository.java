package in.thebotcompany.sthcrm.leads.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.leads.entity.Lead;
import in.thebotcompany.sthcrm.leads.entity.LeadStage;
import in.thebotcompany.sthcrm.leads.entity.LeadTemperature;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface LeadRepository extends TenantAwareRepository<Lead> {

  // archivedOnly = FALSE → only active (archived_at IS NULL) — default for main pipeline view.
  // archivedOnly = TRUE  → only archived leads — for the collapsed "Archived" section.

  // q = optional search string. Matches full_name / phone / display_id / email
  // case-insensitively. Threshold: ILIKE is fine up to ~50K rows; past that
  // we'd add a pg_trgm GIN index. For now the EXPLAIN ANALYZE on tenant=sth
  // is <20ms so this is safe.
  @Query(
      value =
          "SELECT l.* FROM leads l WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))"
              + " AND (:q IS NULL OR :q = ''"
              + "      OR l.full_name ILIKE '%' || :q || '%'"
              + "      OR l.phone ILIKE '%' || :q || '%'"
              + "      OR l.display_id ILIKE '%' || :q || '%'"
              + "      OR (l.email IS NOT NULL AND l.email ILIKE '%' || :q || '%'))",
      countQuery =
          "SELECT COUNT(*) FROM leads l WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))"
              + " AND (:q IS NULL OR :q = ''"
              + "      OR l.full_name ILIKE '%' || :q || '%'"
              + "      OR l.phone ILIKE '%' || :q || '%'"
              + "      OR l.display_id ILIKE '%' || :q || '%'"
              + "      OR (l.email IS NOT NULL AND l.email ILIKE '%' || :q || '%'))",
      nativeQuery = true)
  Page<Lead> findByTenantFiltered(
      UUID tenantId,
      String stage,
      String source,
      UUID assignedTo,
      UUID projectId,
      String temperature,
      Instant createdFrom,
      Instant createdTo,
      boolean archivedOnly,
      String q,
      Pageable pageable);

  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId"
          + " AND l.phoneHash = :phoneHash AND l.deletedAt IS NULL")
  List<Lead> findByPhoneHash(UUID tenantId, String phoneHash);

  /**
   * Cross-tenant lookup used by the AiSensy inbound webhook to resolve which
   * tenant an incoming reply belongs to. Returns the most recently created
   * lead matching the phone; the webhook then derives tenant + lead from it.
   * Do NOT call from any flow that already has a tenant context — use the
   * tenant-scoped finders instead so RLS stays intact.
   */
  @Query(
      value =
          "SELECT * FROM leads WHERE phone = :phone AND deleted_at IS NULL"
              + " ORDER BY created_at DESC LIMIT 1",
      nativeQuery = true)
  java.util.Optional<Lead> findLatestByPhoneAcrossTenants(@Param("phone") String phone);

  @Query(
      value =
          "SELECT l.* FROM leads l WHERE l.tenant_id = :tenantId"
              + " AND (l.assigned_to_user_id = :userId OR l.assigned_to_user_id IS NULL)"
              + " AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      countQuery =
          "SELECT COUNT(*) FROM leads l WHERE l.tenant_id = :tenantId"
              + " AND (l.assigned_to_user_id = :userId OR l.assigned_to_user_id IS NULL)"
              + " AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<Lead> findAssignedOrUnassigned(
      UUID tenantId,
      UUID userId,
      String stage,
      String source,
      UUID projectId,
      String temperature,
      Instant createdFrom,
      Instant createdTo,
      boolean archivedOnly,
      Pageable pageable);

  @Query(
      value =
          "SELECT l.* FROM leads l WHERE l.tenant_id = :tenantId"
              + " AND l.owner_team_id = :teamId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      countQuery =
          "SELECT COUNT(*) FROM leads l WHERE l.tenant_id = :tenantId"
              + " AND l.owner_team_id = :teamId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<Lead> findByOwnerTeam(
      UUID tenantId,
      UUID teamId,
      String stage,
      String source,
      UUID assignedTo,
      UUID projectId,
      String temperature,
      Instant createdFrom,
      Instant createdTo,
      boolean archivedOnly,
      Pageable pageable);

  @Query(
      value =
          "SELECT l.* FROM leads l"
              + " JOIN user_project_access upa ON upa.project_id = l.project_id"
              + " WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND upa.user_id = :userId"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      countQuery =
          "SELECT COUNT(*) FROM leads l"
              + " JOIN user_project_access upa ON upa.project_id = l.project_id"
              + " WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND ((:archivedOnly = FALSE AND l.archived_at IS NULL)"
              + "      OR (:archivedOnly = TRUE AND l.archived_at IS NOT NULL))"
              + " AND upa.user_id = :userId"
              + " AND (:stage IS NULL OR l.current_stage = CAST(:stage AS VARCHAR))"
              + " AND (:source IS NULL OR l.source = :source)"
              + " AND (:assignedTo IS NULL OR l.assigned_to_user_id = :assignedTo)"
              + " AND (:projectId IS NULL OR l.project_id = :projectId)"
              + " AND (:temperature IS NULL OR l.temperature = CAST(:temperature AS VARCHAR))"
              + " AND (CAST(:createdFrom AS TIMESTAMPTZ) IS NULL OR l.created_at >= CAST(:createdFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:createdTo AS TIMESTAMPTZ) IS NULL OR l.created_at <= CAST(:createdTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<Lead> findByManagerProjects(
      UUID tenantId,
      UUID userId,
      String stage,
      String source,
      UUID assignedTo,
      UUID projectId,
      String temperature,
      Instant createdFrom,
      Instant createdTo,
      boolean archivedOnly,
      Pageable pageable);

  // Kanban always shows the active pipeline — archived leads are excluded outright.
  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.archivedAt IS NULL"
          + " AND (:projectId IS NULL OR l.projectId = :projectId)"
          + " AND l.currentStage = :stage"
          + " ORDER BY l.updatedAt DESC")
  List<Lead> findByTenantAndStage(
      UUID tenantId,
      UUID projectId,
      LeadStage stage,
      org.springframework.data.domain.Pageable pageable);

  @Query(
      "SELECT COUNT(l) FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.archivedAt IS NULL"
          + " AND (:projectId IS NULL OR l.projectId = :projectId)"
          + " AND l.currentStage = :stage")
  long countByTenantAndStage(UUID tenantId, UUID projectId, LeadStage stage);

  long countByTenantIdAndCampaignIdAndDeletedAtIsNull(UUID tenantId, UUID campaignId);

  long countByTenantIdAndCampaignIdAndCurrentStageInAndDeletedAtIsNull(
      UUID tenantId, UUID campaignId, Collection<LeadStage> stages);

  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.channelPartnerId = :channelPartnerId"
          + " ORDER BY l.createdAt DESC")
  Page<Lead> findByChannelPartnerIdAndTenantIdAndDeletedAtIsNull(
      UUID channelPartnerId, UUID tenantId, Pageable pageable);

  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.currentStage NOT IN ("
          + "in.thebotcompany.sthcrm.leads.entity.LeadStage.booked,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)")
  List<Lead> findActiveByTenantId(UUID tenantId);

  // ── Dashboard aggregation queries ──────────────────────────────────────

  @Query(
      "SELECT l.currentStage, COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.assignedToUserId = :userId"
          + " AND l.currentStage NOT IN"
          + " (in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)"
          + " GROUP BY l.currentStage")
  List<Object[]> countActiveLeadsByStageForUser(UUID tenantId, UUID userId);

  @Query(
      "SELECT l.currentStage, COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.currentStage NOT IN"
          + " (in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)"
          + " GROUP BY l.currentStage")
  List<Object[]> countLeadsByStageForTenant(UUID tenantId);

  @Query(
      "SELECT l.currentStage, COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.currentStage NOT IN"
          + " (in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)"
          + " AND l.createdAt >= :from AND l.createdAt <= :to"
          + " GROUP BY l.currentStage")
  List<Object[]> countLeadsByStageCreatedInRange(UUID tenantId, Instant from, Instant to);

  @Query(
      "SELECT l.source, COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.createdAt >= :from AND l.createdAt <= :to"
          + " GROUP BY l.source ORDER BY COUNT(l) DESC")
  List<Object[]> countBySourceInRange(UUID tenantId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.currentStage = in.thebotcompany.sthcrm.leads.entity.LeadStage.booked"
          + " AND l.updatedAt >= :from")
  long countBookedSince(UUID tenantId, Instant from);

  @Query(
      "SELECT COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.assignedToUserId = :userId"
          + " AND l.currentStage = in.thebotcompany.sthcrm.leads.entity.LeadStage.booked"
          + " AND l.updatedAt >= :from")
  long countBookedByUserSince(UUID tenantId, UUID userId, Instant from);

  @Query(
      "SELECT COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.createdAt >= :from")
  long countCreatedSince(UUID tenantId, Instant from);

  @Query(
      "SELECT COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.createdAt >= :from AND l.createdAt < :to")
  long countCreatedInRange(UUID tenantId, Instant from, Instant to);

  @Query(
      "SELECT COUNT(l) FROM Lead l"
          + " WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.assignedToUserId = :userId"
          + " AND l.createdAt >= :from")
  long countCreatedByUserSince(UUID tenantId, UUID userId, Instant from);

  @Query(
      value =
          "SELECT l.assigned_to_user_id, COUNT(*) AS total,"
              + " COUNT(*) FILTER (WHERE l.current_stage = 'booked') AS booked"
              + " FROM leads l WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND l.created_at >= :from AND l.assigned_to_user_id IS NOT NULL"
              + " GROUP BY l.assigned_to_user_id",
      nativeQuery = true)
  List<Object[]> conversionRateByExecutive(UUID tenantId, Instant from);

  // ── War Room queries ───────────────────────────────────────────────────

  @Query(
      value =
          "SELECT l.assigned_to_user_id, COUNT(*) AS cnt FROM leads l"
              + " WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " AND l.current_stage = 'booked' AND l.updated_at >= :from"
              + " AND l.assigned_to_user_id IS NOT NULL"
              + " GROUP BY l.assigned_to_user_id ORDER BY cnt DESC",
      nativeQuery = true)
  List<Object[]> countBookedByUserSinceGrouped(UUID tenantId, Instant from);

  // ── Morning Brief + Nudge queries ──────────────────────────────────────

  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.assignedToUserId = :userId"
          + " AND l.temperature = in.thebotcompany.sthcrm.leads.entity.LeadTemperature.hot"
          + " AND l.currentStage NOT IN ("
          + "in.thebotcompany.sthcrm.leads.entity.LeadStage.booked,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)"
          + " ORDER BY l.score DESC")
  List<Lead> findHotLeadsByUser(UUID tenantId, UUID userId, Pageable pageable);

  @Query(
      "SELECT l FROM Lead l WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL"
          + " AND l.assignedToUserId = :userId"
          + " AND l.updatedAt < :staleSince"
          + " AND l.currentStage NOT IN ("
          + "in.thebotcompany.sthcrm.leads.entity.LeadStage.booked,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.lost,"
          + " in.thebotcompany.sthcrm.leads.entity.LeadStage.junk)")
  List<Lead> findStaleLeads(UUID tenantId, UUID userId, Instant staleSince);

  // ── CP performance aggregates ─────────────────────────────────────────

  /** Count of all (non-deleted) leads attributed to this CP. */
  long countByChannelPartnerIdAndDeletedAtIsNull(UUID channelPartnerId);

  /** Count of leads attributed to this CP currently sitting in the given stage. */
  long countByChannelPartnerIdAndCurrentStageAndDeletedAtIsNull(
      UUID channelPartnerId, in.thebotcompany.sthcrm.leads.entity.LeadStage stage);

  /**
   * Tenant-wide CP leaderboard input: counts of leads-per-CP and bookings-per-CP.
   * Returns rows of (channelPartnerId, count). Used by the manager dashboard.
   */
  @Query(
      "SELECT l.channelPartnerId, COUNT(l) FROM Lead l "
          + "WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL "
          + "AND l.channelPartnerId IS NOT NULL "
          + "GROUP BY l.channelPartnerId")
  List<Object[]> countLeadsByCp(@Param("tenantId") UUID tenantId);

  @Query(
      "SELECT l.channelPartnerId, COUNT(l) FROM Lead l "
          + "WHERE l.tenantId = :tenantId AND l.deletedAt IS NULL "
          + "AND l.channelPartnerId IS NOT NULL "
          + "AND l.currentStage = in.thebotcompany.sthcrm.leads.entity.LeadStage.booked "
          + "GROUP BY l.channelPartnerId")
  List<Object[]> countBookingsByCp(@Param("tenantId") UUID tenantId);
}
