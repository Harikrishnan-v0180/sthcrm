package in.thebotcompany.sthcrm.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

/**
 * S3 client wiring. Passes credentials explicitly when {@code app.aws.access-key-id} and {@code
 * app.aws.secret-access-key} are set (loaded from {@code backend/.env} via spring-dotenv);
 * otherwise falls back to the SDK's {@link DefaultCredentialsProvider} so EC2/ECS instance roles
 * still work in production deployments.
 */
@Configuration
@ConditionalOnProperty(name = "app.aws.s3.enabled", havingValue = "true")
public class S3Config {

  private static final Logger log = LoggerFactory.getLogger(S3Config.class);

  @Value("${app.aws.s3.region:ap-south-1}")
  private String region;

  @Value("${app.aws.access-key-id:}")
  private String accessKeyId;

  @Value("${app.aws.secret-access-key:}")
  private String secretAccessKey;

  @Bean
  public S3Client s3Client() {
    return S3Client.builder()
        .region(Region.of(region))
        .credentialsProvider(credentialsProvider())
        .build();
  }

  @Bean
  public S3Presigner s3Presigner() {
    return S3Presigner.builder()
        .region(Region.of(region))
        .credentialsProvider(credentialsProvider())
        .build();
  }

  private AwsCredentialsProvider credentialsProvider() {
    if (accessKeyId != null
        && !accessKeyId.isBlank()
        && secretAccessKey != null
        && !secretAccessKey.isBlank()) {
      log.info("S3: using static credentials from app.aws.access-key-id (region={})", region);
      return StaticCredentialsProvider.create(
          AwsBasicCredentials.create(accessKeyId, secretAccessKey));
    }
    log.info(
        "S3: no static credentials configured — using default AWS credentials provider chain");
    return DefaultCredentialsProvider.create();
  }
}
