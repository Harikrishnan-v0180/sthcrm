package in.thebotcompany.sthcrm.telephony.service;

import java.io.InputStream;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

@Service
public class S3Service {

  private static final Logger log = LoggerFactory.getLogger(S3Service.class);

  private final S3Client s3Client;
  private final S3Presigner s3Presigner;
  private final String bucket;
  private final String recordingsPrefix;
  private final boolean enabled;

  public S3Service(
      @Autowired(required = false) S3Client s3Client,
      @Autowired(required = false) S3Presigner s3Presigner,
      @Value("${app.aws.s3.bucket:sth-crm-uploads}") String bucket,
      @Value("${app.aws.s3.recordings-prefix:call-recordings/}") String recordingsPrefix,
      @Value("${app.aws.s3.enabled:false}") boolean enabled) {
    this.s3Client = s3Client;
    this.s3Presigner = s3Presigner;
    this.bucket = bucket;
    this.recordingsPrefix = recordingsPrefix;
    this.enabled = enabled;
  }

  public boolean isEnabled() {
    return enabled && s3Client != null;
  }

  public String getRecordingKey(String callId) {
    return recordingsPrefix + callId + ".mp3";
  }

  public String getRecordingKey(String callId, String extension) {
    return recordingsPrefix + callId + "." + extension;
  }

  public String getBucket() {
    return bucket;
  }

  public String uploadRecording(String callId, String extension, byte[] fileBytes,
      String contentType) {
    if (!isEnabled()) {
      throw new IllegalStateException("S3 is not enabled");
    }
    String key = getRecordingKey(callId, extension);
    PutObjectRequest putRequest =
        PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType).build();
    s3Client.putObject(putRequest, RequestBody.fromBytes(fileBytes));
    log.info("Uploaded recording to S3: bucket={}, key={}, size={}KB", bucket, key,
        fileBytes.length / 1024);
    return key;
  }

  public String getPresignedDownloadUrl(String s3Key) {
    if (!isEnabled() || s3Presigner == null) {
      throw new IllegalStateException("S3 presigner is not available");
    }
    GetObjectPresignRequest presignRequest =
        GetObjectPresignRequest.builder()
            .signatureDuration(Duration.ofHours(1))
            .getObjectRequest(
                GetObjectRequest.builder().bucket(bucket).key(s3Key).build())
            .build();
    return s3Presigner.presignGetObject(presignRequest).url().toString();
  }

  public String resolveRecordingUrl(String recordingUrl) {
    if (recordingUrl != null && recordingUrl.startsWith("s3://") && isEnabled()) {
      String key = recordingUrl.substring(recordingUrl.indexOf("/", 5) + 1);
      return getPresignedDownloadUrl(key);
    }
    return recordingUrl;
  }

  /**
   * Generic upload — used by the KB module to drop document bytes under
   * a different prefix than call-recordings.
   */
  public String uploadObject(String key, byte[] bytes, String contentType) {
    if (!isEnabled()) {
      throw new IllegalStateException("S3 is not enabled");
    }
    PutObjectRequest req =
        PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType).build();
    s3Client.putObject(req, RequestBody.fromBytes(bytes));
    log.info("Uploaded object to S3: bucket={}, key={}, size={}KB", bucket, key, bytes.length / 1024);
    return key;
  }

  /**
   * Fetch an object's bytes as a stream. Accepts either a raw S3 key
   * ("kb-documents/foo.pdf") or a full s3:// URL. Caller must close the
   * returned stream.
   */
  public InputStream getObjectStream(String keyOrUrl) {
    if (!isEnabled()) {
      throw new IllegalStateException("S3 is not enabled");
    }
    String key = keyOrUrl;
    if (keyOrUrl.startsWith("s3://")) {
      key = keyOrUrl.substring(keyOrUrl.indexOf("/", 5) + 1);
    }
    GetObjectRequest req = GetObjectRequest.builder().bucket(bucket).key(key).build();
    ResponseInputStream<GetObjectResponse> response = s3Client.getObject(req);
    log.debug("Streaming S3 object bucket={}, key={}", bucket, key);
    return response;
  }
}
