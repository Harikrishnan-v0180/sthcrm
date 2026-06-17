package in.thebotcompany.sthcrm.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeIn;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Contact;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.servers.Server;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(
    info =
        @Info(
            title = "STH-CRM Partner API",
            version = "v1",
            description =
                "Public REST API for STH-CRM — Sri Tirumala Housing's sales CRM. "
                    + "Authenticate with either a user JWT (Authorization: Bearer …) "
                    + "or a partner API key (X-API-Key: sth_live_…). Partner keys are "
                    + "minted under /api/v1/partner/api-keys and impersonate a chosen "
                    + "user for audit-trail purposes.",
            contact = @Contact(name = "The Bot Company", email = "hello@thebotcompany.in")),
    servers = @Server(url = "/", description = "Current"),
    // Both auth schemes apply globally; Swagger UI's "Authorize" button lets
    // a developer pick which one to send for a given call.
    security = {@SecurityRequirement(name = "bearer-jwt"), @SecurityRequirement(name = "apiKey")})
@SecurityScheme(
    name = "bearer-jwt",
    type = SecuritySchemeType.HTTP,
    scheme = "bearer",
    bearerFormat = "JWT",
    description = "User access token from POST /api/v1/auth/login")
@SecurityScheme(
    name = "apiKey",
    type = SecuritySchemeType.APIKEY,
    in = SecuritySchemeIn.HEADER,
    paramName = "X-API-Key",
    description =
        "Partner API key (sth_live_…). Mint via POST /api/v1/partner/api-keys (SUPER_ADMIN only).")
public class OpenApiConfig {}
