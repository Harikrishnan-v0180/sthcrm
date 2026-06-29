package in.thebotcompany.p2crm.dashboard.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Refreshes lead_response_fact from source tables.
 * Runs every 15 minutes. Idempotent upsert — safe to run multiple times.
 */
@Service
public class LeadResponseFactRefreshJob {

    private static final Logger log = LoggerFactory.getLogger(LeadResponseFactRefreshJob.class);

    private final JdbcTemplate jdbc;

    public LeadResponseFactRefreshJob(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Scheduled(fixedDelay = 15 * 60 * 1000L, initialDelay = 60_000L)
    @Transactional
    public void refresh() {
        log.debug("lead_response_fact refresh started");
        try {
            int upserted = jdbc.update(UPSERT_SQL);
            log.info("lead_response_fact refresh complete: {} rows upserted", upserted);
        } catch (Exception e) {
            log.error("lead_response_fact refresh failed", e);
        }
    }

    // LeadStage (lowercase) values that indicate qualification or beyond
    private static final String UPSERT_SQL = """
            INSERT INTO lead_response_fact (
                id, tenant_id, lead_id, project_id, team_id, employee_id,
                lead_source, campaign_id, city, locality,
                lead_created_at, assigned_at,
                first_response_at, first_response_seconds, first_response_channel,
                contacted, qualified, site_visit_created, booked, missed_sla,
                created_day_of_week, created_hour,
                response_day_of_week, response_hour,
                fact_date, updated_at
            )
            SELECT
                gen_random_uuid(),
                l.tenant_id,
                l.id,
                l.project_id,
                l.owner_team_id,
                l.assigned_to_user_id,
                l.source,
                l.campaign_id,
                NULL,
                NULL,
                l.created_at,
                l.assigned_at,
                fr.first_response_at,
                CASE WHEN fr.first_response_at IS NOT NULL
                     THEN EXTRACT(EPOCH FROM (fr.first_response_at - l.created_at))::integer
                     ELSE NULL END,
                fr.channel,
                l.current_stage IN (
                    'contacted','qualified','site_visit_scheduled','site_visited',
                    'negotiation','booking','booked'
                ),
                l.current_stage IN (
                    'qualified','site_visit_scheduled','site_visited',
                    'negotiation','booking','booked'
                ),
                EXISTS (
                    SELECT 1 FROM site_visits sv
                    WHERE sv.lead_id = l.id AND sv.tenant_id = l.tenant_id
                ),
                l.current_stage IN ('booking','booked'),
                CASE
                    WHEN fr.first_response_at IS NULL
                         AND l.created_at < now() - INTERVAL '30 minutes' THEN true
                    WHEN fr.first_response_at IS NOT NULL
                         AND EXTRACT(EPOCH FROM (fr.first_response_at - l.created_at)) > 1800 THEN true
                    ELSE false
                END,
                EXTRACT(ISODOW FROM l.created_at AT TIME ZONE 'Asia/Kolkata')::smallint,
                EXTRACT(HOUR   FROM l.created_at AT TIME ZONE 'Asia/Kolkata')::smallint,
                EXTRACT(ISODOW FROM fr.first_response_at AT TIME ZONE 'Asia/Kolkata')::smallint,
                EXTRACT(HOUR   FROM fr.first_response_at AT TIME ZONE 'Asia/Kolkata')::smallint,
                (l.created_at AT TIME ZONE 'Asia/Kolkata')::date,
                now()
            FROM leads l
            LEFT JOIN LATERAL (
                SELECT first_at AS first_response_at, ch AS channel
                FROM (
                    SELECT MIN(cl.connected_at) AS first_at, 'CALL' AS ch
                    FROM call_logs cl
                    WHERE cl.lead_id = l.id
                      AND cl.direction = 'outbound'
                      AND cl.status = 'completed'
                      AND cl.tenant_id = l.tenant_id
                    UNION ALL
                    SELECT MIN(wm.sent_at), 'WHATSAPP'
                    FROM whatsapp_messages wm
                    WHERE wm.lead_id = l.id
                      AND wm.direction = 'outbound'
                      AND wm.tenant_id = l.tenant_id
                    UNION ALL
                    SELECT MIN(em.sent_at), 'EMAIL'
                    FROM emails em
                    WHERE em.lead_id = l.id
                      AND em.status IN ('sent','delivered','opened')
                      AND em.tenant_id = l.tenant_id
                ) sub
                ORDER BY first_at ASC NULLS LAST
                LIMIT 1
            ) fr ON true
            WHERE l.deleted_at IS NULL
            ON CONFLICT (tenant_id, lead_id)
            DO UPDATE SET
                project_id             = EXCLUDED.project_id,
                team_id                = EXCLUDED.team_id,
                employee_id            = EXCLUDED.employee_id,
                lead_source            = EXCLUDED.lead_source,
                campaign_id            = EXCLUDED.campaign_id,
                assigned_at            = EXCLUDED.assigned_at,
                first_response_at      = EXCLUDED.first_response_at,
                first_response_seconds = EXCLUDED.first_response_seconds,
                first_response_channel = EXCLUDED.first_response_channel,
                contacted              = EXCLUDED.contacted,
                qualified              = EXCLUDED.qualified,
                site_visit_created     = EXCLUDED.site_visit_created,
                booked                 = EXCLUDED.booked,
                missed_sla             = EXCLUDED.missed_sla,
                response_day_of_week   = EXCLUDED.response_day_of_week,
                response_hour          = EXCLUDED.response_hour,
                updated_at             = now()
            """;
}
