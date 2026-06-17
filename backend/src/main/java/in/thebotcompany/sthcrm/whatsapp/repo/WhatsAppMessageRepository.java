package in.thebotcompany.sthcrm.whatsapp.repo;

import in.thebotcompany.sthcrm.common.repository.TenantAwareRepository;
import in.thebotcompany.sthcrm.whatsapp.entity.MessageDirection;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessage;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface WhatsAppMessageRepository extends TenantAwareRepository<WhatsAppMessage> {

  // Native SQL with explicit CASTs: Hibernate 6 + Postgres can't infer the type
  // of a JPQL parameter when it's bound as null in `:p IS NULL OR col = :p`,
  // which used to make this query 500 whenever any optional filter was absent.
  @Query(
      value =
          "SELECT m.* FROM whatsapp_messages m"
              + " WHERE m.tenant_id = :tenantId AND m.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR m.lead_id = CAST(:leadId AS uuid))"
              + " AND (:direction IS NULL OR m.direction = CAST(:direction AS VARCHAR))"
              + " AND (:status IS NULL OR m.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR m.created_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR m.created_at <= CAST(:dateTo AS TIMESTAMPTZ))"
              + " ORDER BY m.created_at DESC",
      countQuery =
          "SELECT COUNT(*) FROM whatsapp_messages m"
              + " WHERE m.tenant_id = :tenantId AND m.deleted_at IS NULL"
              + " AND (CAST(:leadId AS uuid) IS NULL OR m.lead_id = CAST(:leadId AS uuid))"
              + " AND (:direction IS NULL OR m.direction = CAST(:direction AS VARCHAR))"
              + " AND (:status IS NULL OR m.status = CAST(:status AS VARCHAR))"
              + " AND (CAST(:dateFrom AS TIMESTAMPTZ) IS NULL OR m.created_at >= CAST(:dateFrom AS TIMESTAMPTZ))"
              + " AND (CAST(:dateTo AS TIMESTAMPTZ) IS NULL OR m.created_at <= CAST(:dateTo AS TIMESTAMPTZ))",
      nativeQuery = true)
  Page<WhatsAppMessage> findByTenantFiltered(
      UUID tenantId,
      UUID leadId,
      String direction,
      String status,
      Instant dateFrom,
      Instant dateTo,
      Pageable pageable);

  List<WhatsAppMessage> findByLeadIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID leadId);

  Optional<WhatsAppMessage> findByProviderMessageIdAndDeletedAtIsNull(String providerMessageId);

  List<WhatsAppMessage> findByCampaignIdAndDeletedAtIsNull(UUID campaignId);

  List<WhatsAppMessage> findByTenantIdAndCustomerPhoneAndDeletedAtIsNull(
      UUID tenantId, String customerPhone);

  /**
   * One row per lead with their most recent WhatsApp message — fuels the chat
   * inbox left rail. Picks the latest message per lead via DISTINCT ON, then
   * joins back to leads for the name/displayId/phone.
   */
  @Query(
      value =
          "SELECT l.id AS lead_id, l.full_name AS lead_name, l.display_id AS lead_display_id,"
              + " l.phone AS lead_phone, l.current_stage AS lead_stage,"
              + " latest.content AS last_message, latest.direction AS last_direction,"
              + " latest.created_at AS last_at"
              + " FROM ("
              + "   SELECT DISTINCT ON (m.lead_id) m.lead_id, m.content, m.direction, m.created_at"
              + "   FROM whatsapp_messages m"
              + "   WHERE m.tenant_id = :tenantId AND m.deleted_at IS NULL"
              + "   ORDER BY m.lead_id, m.created_at DESC"
              + " ) latest"
              + " JOIN leads l ON l.id = latest.lead_id"
              + " WHERE l.tenant_id = :tenantId AND l.deleted_at IS NULL"
              + " ORDER BY latest.created_at DESC",
      nativeQuery = true)
  List<Object[]> findConversationsForTenant(UUID tenantId);
}
