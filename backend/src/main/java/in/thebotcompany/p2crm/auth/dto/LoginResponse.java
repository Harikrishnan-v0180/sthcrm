package in.thebotcompany.p2crm.auth.dto;

import java.time.Instant;

public record LoginResponse(
    String accessToken, String refreshToken, Instant expiresAt, UserResponse user) {}
