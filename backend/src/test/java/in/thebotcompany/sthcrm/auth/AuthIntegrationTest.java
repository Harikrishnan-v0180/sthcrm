package in.thebotcompany.sthcrm.auth;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.entity.UserRole;
import in.thebotcompany.sthcrm.auth.entity.UserStatus;
import in.thebotcompany.sthcrm.auth.repo.LoginHistoryRepository;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AuthIntegrationTest {

  @Container @ServiceConnection
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>(
          DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"));

  static final UUID TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
  static final String TENANT_CODE = "sth";
  static final String TEST_EMAIL = "testuser@sth.in";
  static final String TEST_PASSWORD = "Test@1234";
  // Avoid clashing with V22 admin (+919876543210), exec (...11), manager (...12),
  // V25 Amit (...13) / Deepa (...14). V26 enforces unique phone per tenant.
  static final String TEST_PHONE = "+919876543220";

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;
  @Autowired private UserRepository userRepository;
  @Autowired private LoginHistoryRepository loginHistoryRepository;
  @Autowired private PasswordEncoder passwordEncoder;

  private static UUID testUserId;

  @BeforeAll
  static void seedTestUser(
      @Autowired UserRepository userRepository, @Autowired PasswordEncoder passwordEncoder) {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      User user = new User();
      user.setTenantId(TENANT_ID);
      user.setEmail(TEST_EMAIL);
      user.setPhone(TEST_PHONE);
      user.setPasswordHash(passwordEncoder.encode(TEST_PASSWORD));
      user.setFullName("Test User");
      // Role chosen so adminCanCreateUser passes (POST /users needs SUPER_ADMIN/SALES_HEAD).
      // Other tests in this class don't depend on the role being SALES_EXECUTIVE.
      user.setRole(UserRole.SUPER_ADMIN);
      user.setStatus(UserStatus.active);
      user = userRepository.save(user);
      testUserId = user.getId();
    } finally {
      TenantContextHolder.clear();
    }
  }

  // =========================================================
  // Test 1: Valid credentials → JWT + refresh token
  // =========================================================
  @Test
  @Order(1)
  void validCredentialsReturnJwtAndRefreshToken() throws Exception {
    String body =
        """
        {"phone":"%s","password":"%s","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TEST_PASSWORD, TENANT_CODE);

    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty())
            .andExpect(jsonPath("$.refreshToken").isNotEmpty())
            .andExpect(jsonPath("$.expiresAt").isNotEmpty())
            .andExpect(jsonPath("$.user.id").value(testUserId.toString()))
            .andExpect(jsonPath("$.user.phone").value(TEST_PHONE))
            .andExpect(jsonPath("$.user.email").value(TEST_EMAIL))
            .andExpect(jsonPath("$.user.role").value("SUPER_ADMIN"))
            .andReturn();

    // Verify no password hash in response
    String json = result.getResponse().getContentAsString();
    assertThat(json).doesNotContain("passwordHash");
  }

  // =========================================================
  // Test 2: Wrong password → 401
  // =========================================================
  @Test
  @Order(2)
  void wrongPasswordReturns401() throws Exception {
    String body =
        """
        {"phone":"%s","password":"WrongPass@1","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TENANT_CODE);

    mockMvc
        .perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.title").value("Authentication Error"))
        .andExpect(jsonPath("$.detail").value("Invalid phone or password"));
  }

  // =========================================================
  // Test 3: 5 failed logins → lockout
  // =========================================================
  @Test
  @Order(3)
  void fiveFailedLoginsTriggersLockout() throws Exception {
    // Use a separate user to avoid polluting other tests
    TenantContextHolder.setTenantId(TENANT_ID);
    User lockUser;
    try {
      lockUser = new User();
      lockUser.setTenantId(TENANT_ID);
      lockUser.setEmail("locktest@sth.in");
      lockUser.setPhone("+919876543221");
      lockUser.setPasswordHash(passwordEncoder.encode("LockTest@1"));
      lockUser.setFullName("Lock Test User");
      lockUser.setRole(UserRole.SALES_EXECUTIVE);
      lockUser.setStatus(UserStatus.active);
      lockUser = userRepository.save(lockUser);
    } finally {
      TenantContextHolder.clear();
    }

    String badBody =
        """
        {"phone":"+919876543221","password":"BadPass@999","tenantCode":"%s"}
        """
            .formatted(TENANT_CODE);

    // Send 5 failed attempts
    for (int i = 0; i < 5; i++) {
      mockMvc
          .perform(
              post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(badBody))
          .andExpect(status().isUnauthorized());
    }

    // 6th attempt with correct password should still be locked
    String goodBody =
        """
        {"phone":"+919876543221","password":"LockTest@1","tenantCode":"%s"}
        """
            .formatted(TENANT_CODE);

    mockMvc
        .perform(
            post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(goodBody))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.detail").value("Account is temporarily locked. Try again later."));
  }

  // =========================================================
  // Test 4: Deactivated user cannot log in
  // =========================================================
  @Test
  @Order(4)
  void deactivatedUserCannotLogin() throws Exception {
    TenantContextHolder.setTenantId(TENANT_ID);
    try {
      User inactiveUser = new User();
      inactiveUser.setTenantId(TENANT_ID);
      inactiveUser.setEmail("inactive@sth.in");
      inactiveUser.setPhone("+919876543222");
      inactiveUser.setPasswordHash(passwordEncoder.encode("Inactive@1"));
      inactiveUser.setFullName("Inactive User");
      inactiveUser.setRole(UserRole.SALES_EXECUTIVE);
      inactiveUser.setStatus(UserStatus.inactive);
      userRepository.save(inactiveUser);
    } finally {
      TenantContextHolder.clear();
    }

    String body =
        """
        {"phone":"+919876543222","password":"Inactive@1","tenantCode":"%s"}
        """
            .formatted(TENANT_CODE);

    mockMvc
        .perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isUnauthorized())
        .andExpect(
            jsonPath("$.detail").value("Account is not active. Contact your administrator."));
  }

  // =========================================================
  // Test 5: Refresh token rotation
  // =========================================================
  @Test
  @Order(5)
  void refreshTokenReturnsNewTokenPair() throws Exception {
    // First, login to get a refresh token
    String loginBody =
        """
        {"phone":"%s","password":"%s","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TEST_PASSWORD, TENANT_CODE);

    MvcResult loginResult =
        mockMvc
            .perform(
                post("/api/v1/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
            .andExpect(status().isOk())
            .andReturn();

    JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
    String refreshToken = loginJson.get("refreshToken").asText();

    // Use the refresh token
    String refreshBody =
        """
        {"refreshToken":"%s"}
        """
            .formatted(refreshToken);

    mockMvc
        .perform(
            post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(refreshBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accessToken").isNotEmpty())
        .andExpect(jsonPath("$.refreshToken").isNotEmpty())
        .andExpect(jsonPath("$.user.id").value(testUserId.toString()));
  }

  // =========================================================
  // Test 6: Invalid JWT rejected on protected endpoint
  // =========================================================
  @Test
  @Order(6)
  void invalidJwtRejectedOnProtectedEndpoint() throws Exception {
    mockMvc
        .perform(
            get("/api/v1/users")
                .header("Authorization", "Bearer invalid.jwt.token")
                .contentType(MediaType.APPLICATION_JSON))
        .andExpect(status().isUnauthorized());
  }

  // =========================================================
  // Test 7: Valid JWT can access protected endpoints
  // =========================================================
  @Test
  @Order(7)
  void validJwtCanAccessProtectedEndpoints() throws Exception {
    // Login to get access token
    String loginBody =
        """
        {"phone":"%s","password":"%s","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TEST_PASSWORD, TENANT_CODE);

    MvcResult loginResult =
        mockMvc
            .perform(
                post("/api/v1/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
            .andExpect(status().isOk())
            .andReturn();

    JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
    String accessToken = loginJson.get("accessToken").asText();

    // Access /users/me with the token
    mockMvc
        .perform(
            get("/api/v1/users/me")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(testUserId.toString()))
        .andExpect(jsonPath("$.email").value(TEST_EMAIL));
  }

  // =========================================================
  // Test 8: Login attempts are logged
  // =========================================================
  @Test
  @Order(8)
  void allLoginAttemptsAreLogged() throws Exception {
    long countBefore = loginHistoryRepository.count();

    // Successful login
    String body =
        """
        {"phone":"%s","password":"%s","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TEST_PASSWORD, TENANT_CODE);

    mockMvc
        .perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isOk());

    long countAfter = loginHistoryRepository.count();
    assertThat(countAfter).isGreaterThan(countBefore);
  }

  // =========================================================
  // Test 9: Create user via admin endpoint
  // =========================================================
  @Test
  @Order(9)
  void adminCanCreateUser() throws Exception {
    // Login as test user to get token
    String loginBody =
        """
        {"phone":"%s","password":"%s","tenantCode":"%s"}
        """
            .formatted(TEST_PHONE, TEST_PASSWORD, TENANT_CODE);

    MvcResult loginResult =
        mockMvc
            .perform(
                post("/api/v1/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
            .andExpect(status().isOk())
            .andReturn();

    JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
    String accessToken = loginJson.get("accessToken").asText();

    // Create a new user
    String createBody =
        """
        {
          "fullName": "New User",
          "phone": "+919876543299",
          "role": "TELE_CALLER",
          "email": "newuser@sth.in"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/users")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(createBody))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.user.email").value("newuser@sth.in"))
        .andExpect(jsonPath("$.user.phone").value("+919876543299"))
        .andExpect(jsonPath("$.user.fullName").value("New User"))
        .andExpect(jsonPath("$.user.role").value("TELE_CALLER"))
        .andExpect(jsonPath("$.user.mustChangePassword").value(true))
        .andExpect(jsonPath("$.temporaryPassword").isNotEmpty());
  }

  // =========================================================
  // Test 10: Validation errors return RFC 7807 Problem Details
  // =========================================================
  @Test
  @Order(10)
  void validationErrorsReturnProblemDetails() throws Exception {
    String body =
        """
        {"phone":"","password":"","tenantCode":""}
        """;

    mockMvc
        .perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.title").value("Validation Error"))
        .andExpect(jsonPath("$.detail").isNotEmpty());
  }
}
