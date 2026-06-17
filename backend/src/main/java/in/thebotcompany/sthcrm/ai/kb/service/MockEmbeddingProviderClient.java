package in.thebotcompany.sthcrm.ai.kb.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Random;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
    name = "app.ai.embedding.provider",
    havingValue = "mock",
    matchIfMissing = true)
public class MockEmbeddingProviderClient implements EmbeddingProviderClient {

  private static final Logger log = LoggerFactory.getLogger(MockEmbeddingProviderClient.class);
  private static final int DIMENSION = 1536;

  @Override
  public float[] embed(String text) {
    log.info("Mock embedding for text ({} chars)", text.length());

    long seed = hashToSeed(text);
    Random rng = new Random(seed);

    float[] vector = new float[DIMENSION];
    float norm = 0f;
    for (int i = 0; i < DIMENSION; i++) {
      vector[i] = (float) rng.nextGaussian();
      norm += vector[i] * vector[i];
    }

    norm = (float) Math.sqrt(norm);
    for (int i = 0; i < DIMENSION; i++) {
      vector[i] /= norm;
    }

    return vector;
  }

  @Override
  public String getProvider() {
    return "mock";
  }

  private long hashToSeed(String text) {
    try {
      MessageDigest md = MessageDigest.getInstance("SHA-256");
      byte[] digest = md.digest(text.getBytes(StandardCharsets.UTF_8));
      long seed = 0;
      for (int i = 0; i < 8; i++) {
        seed = (seed << 8) | (digest[i] & 0xFF);
      }
      return seed;
    } catch (NoSuchAlgorithmException e) {
      return text.hashCode();
    }
  }
}
