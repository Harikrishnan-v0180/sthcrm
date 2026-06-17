package in.thebotcompany.sthcrm.telephony.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResult;
import in.thebotcompany.sthcrm.telephony.entity.TelephonyProvider;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "app.telephony.provider", havingValue = "exotel")
public class ExotelTelephonyProviderClient implements TelephonyProviderClient {

  private static final Logger log = LoggerFactory.getLogger(ExotelTelephonyProviderClient.class);

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final String callerId;

  public ExotelTelephonyProviderClient(
      @Value("${app.telephony.exotel.sid}") String sid,
      @Value("${app.telephony.exotel.token}") String token,
      @Value("${app.telephony.exotel.subdomain}") String subdomain,
      @Value("${app.telephony.exotel.caller-id}") String callerId,
      ObjectMapper objectMapper) {
    this.callerId = callerId;
    this.objectMapper = objectMapper;

    String credentials = Base64.getEncoder().encodeToString((sid + ":" + token).getBytes());
    this.restClient =
        RestClient.builder()
            .baseUrl("https://" + subdomain + ".exotel.com/v1/Accounts/" + sid)
            .defaultHeader("Authorization", "Basic " + credentials)
            .build();

    log.info("Exotel telephony provider initialized (subdomain={})", subdomain);
  }

  @Override
  public ClickToCallResult initiateCall(String fromPhone, String toPhone, String callbackUrl) {
    try {
      MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
      formData.add("From", fromPhone);
      formData.add("To", toPhone);
      formData.add("CallerId", callerId);
      if (callbackUrl != null && !callbackUrl.isBlank()) {
        formData.add("StatusCallback", callbackUrl);
        formData.add("StatusCallbackEvents[0]", "terminal");
      }

      String responseBody =
          restClient
              .post()
              .uri("/Calls/connect.json")
              .contentType(MediaType.APPLICATION_FORM_URLENCODED)
              .body(formData)
              .retrieve()
              .body(String.class);

      JsonNode root = objectMapper.readTree(responseBody);
      JsonNode call = root.path("Call");
      String providerCallId = call.path("Sid").asText("");

      log.info("Exotel call initiated: {} -> {}, callSid={}", fromPhone, toPhone, providerCallId);
      return new ClickToCallResult(providerCallId, true, "Call initiated successfully");

    } catch (Exception e) {
      log.error("Exotel call failed: {} -> {}: {}", fromPhone, toPhone, e.getMessage());
      throw new TelephonyException(
          "Failed to initiate call via Exotel: " + e.getMessage(), HttpStatus.BAD_GATEWAY);
    }
  }

  @Override
  public TelephonyProvider getProvider() {
    return TelephonyProvider.exotel;
  }
}
