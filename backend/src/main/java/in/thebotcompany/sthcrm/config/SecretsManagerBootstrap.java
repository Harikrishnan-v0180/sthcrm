package in.thebotcompany.sthcrm.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;
import software.amazon.awssdk.services.secretsmanager.model.GetSecretValueRequest;

/**
 * Loads secrets from AWS Secrets Manager into Spring's {@code Environment}
 * before any other bean wires up.
 *
 * <p>Triggered by two env vars:
 * <ul>
 *   <li>{@code AWS_SECRETS_MANAGER_NAME} — e.g. {@code sth-crm/prod}. The
 *       secret payload must be a JSON object whose keys are dotted Spring
 *       property names (e.g. {@code spring.datasource.password},
 *       {@code anthropic.api-key}). They override anything in
 *       {@code application.yml} or {@code .env}.
 *   <li>{@code AWS_SECRETS_MANAGER_REGION} — defaults to {@code ap-south-1}.
 * </ul>
 *
 * <p>If {@code AWS_SECRETS_MANAGER_NAME} is unset or the lookup fails, this
 * post-processor returns silently — startup continues using {@code .env} and
 * {@code application.yml} the same way it does today. That's intentional so
 * the rollout is incremental: stand up the AWS pieces, then move secrets one
 * at a time.
 */
public class SecretsManagerBootstrap implements EnvironmentPostProcessor, Ordered {

  private static final Logger log = LoggerFactory.getLogger(SecretsManagerBootstrap.class);
  private static final String SOURCE_NAME = "aws-secrets-manager";
  private static final String ENV_SECRET = "AWS_SECRETS_MANAGER_NAME";
  private static final String ENV_REGION = "AWS_SECRETS_MANAGER_REGION";
  private static final String DEFAULT_REGION = "ap-south-1";

  private final ObjectMapper mapper = new ObjectMapper();

  @Override
  public int getOrder() {
    // Run before the bulk of Spring Boot's config-data post-processors so the
    // secrets become the highest-precedence source, beating .env + YAML.
    return Ordered.HIGHEST_PRECEDENCE + 10;
  }

  @Override
  public void postProcessEnvironment(
      ConfigurableEnvironment environment, SpringApplication application) {
    String secretName = environment.getProperty(ENV_SECRET, System.getenv(ENV_SECRET));
    if (secretName == null || secretName.isBlank()) {
      return;
    }

    String region = environment.getProperty(ENV_REGION, System.getenv(ENV_REGION));
    if (region == null || region.isBlank()) {
      region = DEFAULT_REGION;
    }

    try (SecretsManagerClient client =
        SecretsManagerClient.builder().region(Region.of(region)).build()) {
      String json =
          client
              .getSecretValue(GetSecretValueRequest.builder().secretId(secretName).build())
              .secretString();

      Map<String, Object> props = parsePayload(json);
      if (props.isEmpty()) {
        log.warn("AWS Secrets Manager secret '{}' is empty or not JSON; skipping", secretName);
        return;
      }
      environment
          .getPropertySources()
          .addFirst(new MapPropertySource(SOURCE_NAME, props));
      log.info(
          "Loaded {} keys from AWS Secrets Manager '{}' (region={})",
          props.size(),
          secretName,
          region);
    } catch (Exception e) {
      // Never fail startup just because Secrets Manager hiccupped — the app
      // is still bootable from .env / YAML.
      log.warn(
          "AWS Secrets Manager bootstrap failed (secret='{}', region='{}'): {}. "
              + "Falling back to .env / application.yml.",
          secretName,
          region,
          e.getMessage());
    }
  }

  private Map<String, Object> parsePayload(String json) {
    Map<String, Object> out = new HashMap<>();
    if (json == null || json.isBlank()) return out;
    try {
      JsonNode root = mapper.readTree(json);
      if (!root.isObject()) return out;
      Iterator<Map.Entry<String, JsonNode>> it = root.fields();
      while (it.hasNext()) {
        Map.Entry<String, JsonNode> entry = it.next();
        JsonNode value = entry.getValue();
        out.put(entry.getKey(), value.isTextual() ? value.asText() : value.toString());
      }
    } catch (Exception e) {
      log.warn("AWS Secrets Manager payload is not valid JSON: {}", e.getMessage());
    }
    return out;
  }
}
