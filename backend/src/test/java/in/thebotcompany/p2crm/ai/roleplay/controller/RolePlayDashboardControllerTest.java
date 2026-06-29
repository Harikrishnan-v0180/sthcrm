package in.thebotcompany.p2crm.ai.roleplay.controller;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import in.thebotcompany.p2crm.ai.roleplay.dto.DashboardAnalyticsResponse;
import in.thebotcompany.p2crm.ai.roleplay.entity.RolePlayStatus;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayCategoryScoreRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayEvaluationRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayPersonaRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlayScenarioRepository;
import in.thebotcompany.p2crm.ai.roleplay.repo.RolePlaySessionRepository;
import in.thebotcompany.p2crm.auth.repo.UserRepository;
import in.thebotcompany.p2crm.common.tenant.TenantContextHolder;
import in.thebotcompany.p2crm.projects.repo.ProjectRepository;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

@ExtendWith(MockitoExtension.class)
@DisplayName("RolePlayDashboardController")
class RolePlayDashboardControllerTest {

    @Mock private RolePlaySessionRepository    sessionRepo;
    @Mock private RolePlayEvaluationRepository evalRepo;
    @Mock private RolePlayCategoryScoreRepository categoryRepo;
    @Mock private RolePlayScenarioRepository   scenarioRepo;
    @Mock private RolePlayPersonaRepository    personaRepo;
    @Mock private UserRepository               userRepo;
    @Mock private ProjectRepository            projectRepo;

    private RolePlayDashboardController controller;

    private static final UUID TENANT_ID    = UUID.randomUUID();
    private static final UUID MANAGER_ID   = UUID.randomUUID();
    private static final UUID EXEC_ID      = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        controller = new RolePlayDashboardController(
                sessionRepo, evalRepo, categoryRepo,
                scenarioRepo, personaRepo, userRepo, projectRepo);

        // Default: empty results for all repo calls to avoid NPEs
        lenient().when(sessionRepo.countByStatus(any(), any(), any(), any(), any(), any(), any(), any())).thenReturn(0L);
        lenient().when(sessionRepo.countDistinctParticipants(any(), any(), any(), any(), any(), any(), any(), any())).thenReturn(0L);
        lenient().when(sessionRepo.findTopScoreRows(any(), any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
        lenient().when(sessionRepo.findTeamSummary(any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
        lenient().when(sessionRepo.findRecentForDashboard(any(), any(), any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
        lenient().when(evalRepo.findAverageScoreInRange(any(), any(), any(), any(), any(), any(), any())).thenReturn(null);
        lenient().when(evalRepo.findScoreTrendDataWithParticipants(any(), any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
        lenient().when(evalRepo.findBandDistribution(any(), any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
        lenient().when(categoryRepo.findCategoryAverages(any(), any(), any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void setAuthority(String role) {
        var auth = new TestingAuthenticationToken(
                "user", "creds", List.of(new SimpleGrantedAuthority(role)));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    // ── RBAC ──────────────────────────────────────────────────────────────────

    @Nested
    @DisplayName("RBAC enforcement")
    class RbacTests {

        @Test
        @DisplayName("SALES_EXECUTIVE: employeeId is forced to caller's own ID")
        void salesExecutiveGetsOwnIdForced() {
            setAuthority("SALES_EXECUTIVE");

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);

                // Pass a different UUID as employeeId — it must be overridden
                UUID strangerEmployeeId = UUID.randomUUID();
                controller.getDashboard("30d", null, null, null, strangerEmployeeId, EXEC_ID);
            }

            // The repo must have been called with EXEC_ID, not strangerEmployeeId (30d fires current+prev)
            ArgumentCaptor<UUID> empCaptor = ArgumentCaptor.forClass(UUID.class);
            verify(sessionRepo, atLeastOnce()).countByStatus(
                    eq(TENANT_ID), eq(RolePlayStatus.COMPLETED),
                    empCaptor.capture(), isNull(), isNull(), isNull(), any(), any());
            assertThat(empCaptor.getAllValues()).allMatch(id -> EXEC_ID.equals(id));
        }

        @Test
        @DisplayName("SALES_MANAGER: caller-supplied employeeId is honoured")
        void salesManagerKeepsSuppliedEmployeeId() {
            setAuthority("SALES_MANAGER");
            UUID targetEmployee = UUID.randomUUID();

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                controller.getDashboard("30d", null, null, null, targetEmployee, MANAGER_ID);
            }

            ArgumentCaptor<UUID> empCaptor = ArgumentCaptor.forClass(UUID.class);
            verify(sessionRepo, atLeastOnce()).countByStatus(
                    eq(TENANT_ID), eq(RolePlayStatus.COMPLETED),
                    empCaptor.capture(), isNull(), isNull(), isNull(), any(), any());
            assertThat(empCaptor.getAllValues()).allMatch(id -> targetEmployee.equals(id));
        }

        @Test
        @DisplayName("SALES_MANAGER with no employeeId: null is passed (all employees)")
        void salesManagerWithNoEmployeeIdPassesNull() {
            setAuthority("SALES_MANAGER");

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                controller.getDashboard("30d", null, null, null, null, MANAGER_ID);
            }

            verify(sessionRepo, atLeastOnce()).countByStatus(
                    eq(TENANT_ID), eq(RolePlayStatus.COMPLETED),
                    isNull(), isNull(), isNull(), isNull(), any(), any());
        }
    }

    // ── Comparison period ─────────────────────────────────────────────────────

    @Nested
    @DisplayName("Comparison period")
    class ComparisonPeriodTests {

        @Test
        @DisplayName("range=all: comparison not available, no previous-period queries")
        void allRangeDisablesComparison() {
            setAuthority("SALES_HEAD");

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                ResponseEntity<DashboardAnalyticsResponse> resp =
                        controller.getDashboard("all", null, null, null, null, MANAGER_ID);

                assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
                assertThat(resp.getBody()).isNotNull();
                assertThat(resp.getBody().summary().comparisonAvailable()).isFalse();
                assertThat(resp.getBody().summary().sessionsChangePct()).isNull();
            }

            // countByStatus called exactly once (current period only, no previous)
            verify(sessionRepo, times(1)).countByStatus(
                    any(), any(), any(), any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("range=30d: comparison available, previous-period queries fired")
        void thirtyDayRangeEnablesComparison() {
            setAuthority("SALES_HEAD");
            when(sessionRepo.countByStatus(any(), any(), any(), any(), any(), any(), any(), any()))
                    .thenReturn(10L);

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                ResponseEntity<DashboardAnalyticsResponse> resp =
                        controller.getDashboard("30d", null, null, null, null, MANAGER_ID);

                assertThat(resp.getBody()).isNotNull();
                assertThat(resp.getBody().summary().comparisonAvailable()).isTrue();
            }

            // countByStatus called twice: once for current, once for previous period
            verify(sessionRepo, times(2)).countByStatus(any(), any(), any(), any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("range=7d: from-date is ~7 days before now")
        void sevenDayRangeComputesCorrectFromDate() {
            setAuthority("SALES_HEAD");
            Instant before = Instant.now().minusSeconds(7L * 86_400 + 10);

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                controller.getDashboard("7d", null, null, null, null, MANAGER_ID);
            }

            ArgumentCaptor<Instant> fromCaptor = ArgumentCaptor.forClass(Instant.class);
            verify(sessionRepo, atLeastOnce()).countByStatus(
                    any(), any(), any(), any(), any(), any(), fromCaptor.capture(), any());

            // The from-date captured in the first call (current period) should be after `before`
            Instant capturedFrom = fromCaptor.getAllValues().get(0);
            assertThat(capturedFrom).isAfter(before);
        }
    }

    // ── Response shape ────────────────────────────────────────────────────────

    @Nested
    @DisplayName("Response shape")
    class ResponseShapeTests {

        @Test
        @DisplayName("Empty repos produce a valid 200 response with zero KPIs")
        void emptyReposReturnZeroKpis() {
            setAuthority("SALES_HEAD");

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                ResponseEntity<DashboardAnalyticsResponse> resp =
                        controller.getDashboard("30d", null, null, null, null, MANAGER_ID);

                assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
                DashboardAnalyticsResponse body = resp.getBody();
                assertThat(body).isNotNull();
                assertThat(body.summary().sessionsCompleted()).isZero();
                assertThat(body.summary().participants()).isZero();
                assertThat(body.summary().topScore()).isNull();
                assertThat(body.scoreTrend()).isEmpty();
                assertThat(body.performanceBands()).isEmpty();
                assertThat(body.categoryPerformance()).isEmpty();
                assertThat(body.leaderboard()).isEmpty();
                assertThat(body.recentSessions()).isEmpty();
                assertThat(body.generatedAt()).isNotBlank();
            }
        }

        @Test
        @DisplayName("generatedAt is a valid ISO-8601 instant string")
        void generatedAtIsIso8601() {
            setAuthority("SALES_HEAD");

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                ResponseEntity<DashboardAnalyticsResponse> resp =
                        controller.getDashboard("30d", null, null, null, null, MANAGER_ID);

                String generatedAt = resp.getBody().generatedAt();
                assertThatCode(() -> Instant.parse(generatedAt)).doesNotThrowAnyException();
            }
        }

        @Test
        @DisplayName("Filter params are passed through to repo calls")
        void filterParamsPassedToRepo() {
            setAuthority("SALES_MANAGER");
            UUID projectId  = UUID.randomUUID();
            UUID scenarioId = UUID.randomUUID();

            try (MockedStatic<TenantContextHolder> ctx = mockStatic(TenantContextHolder.class)) {
                ctx.when(TenantContextHolder::getTenantId).thenReturn(TENANT_ID);
                controller.getDashboard("30d", projectId, scenarioId, "hi-IN", null, MANAGER_ID);
            }

            verify(sessionRepo, atLeastOnce()).countByStatus(
                    eq(TENANT_ID), any(), any(),
                    eq(projectId), eq(scenarioId), eq("hi-IN"), any(), any());
        }
    }
}
