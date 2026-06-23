package in.thebotcompany.sthcrm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.sthcrm.ai.service.AiException;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Unit tests for {@link GeminiRolePlayTtsProvider}.
 *
 * <p>Tests provider configuration, per-language voice resolution, response parsing,
 * WAV structure validation, and security invariants — without making real HTTP calls.
 */
class GeminiRolePlayTtsProviderTest {

  private GeminiTtsProperties props;
  private PcmToWavConverter wavConverter;
  private RolePlayVoiceResolver voiceResolver;
  private GeminiRolePlayTtsProvider provider;
  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void setUp() {
    // Distinct voice names per language/gender so resolution tests are unambiguous
    props = new GeminiTtsProperties(
        "test-api-key",
        "gemini-2.5-flash-preview-tts",
        "EnMale",    // englishMaleVoice
        "EnFemale",  // englishFemaleVoice
        "TeMale",    // teluguMaleVoice
        "TeFemale",  // teluguFemaleVoice
        "HiMale",    // hindiMaleVoice
        "HiFemale",  // hindiFemaleVoice
        24000, 1, 16);

    wavConverter = new DefaultPcmToWavConverter();
    voiceResolver = new RolePlayVoiceResolver(props);
    provider = new GeminiRolePlayTtsProvider(props, wavConverter, objectMapper, voiceResolver);
  }

  // ── isConfigured ─────────────────────────────────────────────────────────────

  @Test
  void isConfigured_true_when_all_values_present() {
    assertThat(provider.isConfigured()).isTrue();
  }

  @Test
  void isConfigured_false_when_apiKey_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "", "model", "EnM", "EnF", "TeM", "TeF", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_model_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "", "EnM", "EnF", "TeM", "TeF", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_englishMaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "", "EnF", "TeM", "TeF", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_englishFemaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "EnM", "", "TeM", "TeF", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_teluguMaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "EnM", "EnF", "", "TeF", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_teluguFemaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "EnM", "EnF", "TeM", "", "HiM", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_hindiMaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "EnM", "EnF", "TeM", "TeF", "", "HiF", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  @Test
  void isConfigured_false_when_hindiFemaleVoice_blank() {
    GeminiTtsProperties blank = new GeminiTtsProperties(
        "key", "model", "EnM", "EnF", "TeM", "TeF", "HiM", "", 24000, 1, 16);
    assertThat(new GeminiRolePlayTtsProvider(blank, wavConverter, objectMapper,
        new RolePlayVoiceResolver(blank)).isConfigured()).isFalse();
  }

  // ── Voice resolution — all 6 combinations ────────────────────────────────────

  @Test
  void resolveVoice_english_male_returns_configured_voice() {
    assertThat(voiceResolver.resolve("en-IN", AvatarGender.MALE)).isEqualTo("EnMale");
  }

  @Test
  void resolveVoice_english_female_returns_configured_voice() {
    assertThat(voiceResolver.resolve("en-IN", AvatarGender.FEMALE)).isEqualTo("EnFemale");
  }

  @Test
  void resolveVoice_telugu_male_returns_configured_voice() {
    assertThat(voiceResolver.resolve("te-IN", AvatarGender.MALE)).isEqualTo("TeMale");
  }

  @Test
  void resolveVoice_telugu_female_returns_configured_voice() {
    assertThat(voiceResolver.resolve("te-IN", AvatarGender.FEMALE)).isEqualTo("TeFemale");
  }

  @Test
  void resolveVoice_hindi_male_returns_configured_voice() {
    assertThat(voiceResolver.resolve("hi-IN", AvatarGender.MALE)).isEqualTo("HiMale");
  }

  @Test
  void resolveVoice_hindi_female_returns_configured_voice() {
    assertThat(voiceResolver.resolve("hi-IN", AvatarGender.FEMALE)).isEqualTo("HiFemale");
  }

  @Test
  void resolveVoice_uses_configured_values_not_hardcoded() {
    GeminiTtsProperties custom = new GeminiTtsProperties(
        "key", "model", "Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", 24000, 1, 16);
    RolePlayVoiceResolver r = new RolePlayVoiceResolver(custom);
    assertThat(r.resolve("en-IN", AvatarGender.MALE)).isEqualTo("Alpha");
    assertThat(r.resolve("en-IN", AvatarGender.FEMALE)).isEqualTo("Beta");
    assertThat(r.resolve("te-IN", AvatarGender.MALE)).isEqualTo("Gamma");
    assertThat(r.resolve("te-IN", AvatarGender.FEMALE)).isEqualTo("Delta");
    assertThat(r.resolve("hi-IN", AvatarGender.MALE)).isEqualTo("Epsilon");
    assertThat(r.resolve("hi-IN", AvatarGender.FEMALE)).isEqualTo("Zeta");
  }

  @Test
  void resolveVoice_throws_BAD_REQUEST_for_unsupported_language() {
    assertThatThrownBy(() -> voiceResolver.resolve("ta-IN", AvatarGender.MALE))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.BAD_REQUEST));
  }

  // ── Unconfigured provider ─────────────────────────────────────────────────────

  @Test
  void synthesise_throws_SERVICE_UNAVAILABLE_when_not_configured() {
    GeminiTtsProperties empty = new GeminiTtsProperties(
        "", "model", "EnM", "EnF", "TeM", "TeF", "HiM", "HiF", 24000, 1, 16);
    var p = new GeminiRolePlayTtsProvider(empty, wavConverter, objectMapper,
        new RolePlayVoiceResolver(empty));

    assertThatThrownBy(() ->
        p.synthesise("Hello", "en-IN", AvatarGender.MALE, UUID.randomUUID(), UUID.randomUUID()))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
  }

  // ── WAV converter integration ─────────────────────────────────────────────────

  @Test
  void wav_starts_with_RIFF() {
    byte[] pcm = new byte[4800];
    byte[] wav = wavConverter.convert(pcm, 24000, 1, 16);
    assertThat(wav[0]).isEqualTo((byte) 'R');
    assertThat(wav[1]).isEqualTo((byte) 'I');
    assertThat(wav[2]).isEqualTo((byte) 'F');
    assertThat(wav[3]).isEqualTo((byte) 'F');
  }

  @Test
  void wav_contains_WAVE_identifier() {
    byte[] pcm = new byte[4800];
    byte[] wav = wavConverter.convert(pcm, 24000, 1, 16);
    assertThat(wav[8]).isEqualTo((byte) 'W');
    assertThat(wav[9]).isEqualTo((byte) 'A');
    assertThat(wav[10]).isEqualTo((byte) 'V');
    assertThat(wav[11]).isEqualTo((byte) 'E');
  }

  @Test
  void wav_response_is_nonempty_and_longer_than_44_bytes() {
    byte[] pcm = new byte[4800];
    byte[] wav = wavConverter.convert(pcm, 24000, 1, 16);
    assertThat(wav.length).isGreaterThan(44);
  }

  @Test
  void data_chunk_size_matches_pcm_length() {
    byte[] pcm = new byte[4800];
    byte[] wav = wavConverter.convert(pcm, 24000, 1, 16);
    int dataSizeInHeader =
        (wav[40] & 0xFF)
        | ((wav[41] & 0xFF) << 8)
        | ((wav[42] & 0xFF) << 16)
        | ((wav[43] & 0xFF) << 24);
    assertThat(dataSizeInHeader).isEqualTo(pcm.length);
  }

  // ── extractPcm response parsing ───────────────────────────────────────────────

  @Test
  void extractPcm_throws_BAD_GATEWAY_on_invalid_json() {
    assertThatThrownBy(() -> provider.extractPcm("not-valid-json"))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.BAD_GATEWAY));
  }

  @Test
  void extractPcm_throws_BAD_GATEWAY_when_no_candidates() {
    assertThatThrownBy(() -> provider.extractPcm("{\"candidates\":[]}"))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.BAD_GATEWAY));
  }

  @Test
  void extractPcm_returns_decoded_bytes_from_valid_response() {
    byte[] fakePcm = new byte[200];
    String base64 = Base64.getEncoder().encodeToString(fakePcm);
    String body = String.format(
        "{\"candidates\":[{\"content\":{\"parts\":"
        + "[{\"inlineData\":{\"data\":\"%s\"}}]}}]}", base64);
    byte[] result = provider.extractPcm(body);
    assertThat(result).hasSize(200);
  }

  @Test
  void extractPcm_throws_BAD_GATEWAY_when_inlineData_missing() {
    String body =
        "{\"candidates\":[{\"content\":{\"parts\":"
        + "[{\"text\":\"no audio here\"}]}}]}";
    assertThatThrownBy(() -> provider.extractPcm(body))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(((AiException) ex).getStatus())
            .isEqualTo(HttpStatus.BAD_GATEWAY));
  }

  // ── Security: toString and exception messages never expose the API key ────────

  @Test
  void properties_toString_does_not_contain_api_key() {
    assertThat(props.toString()).doesNotContain("test-api-key");
    assertThat(props.toString()).contains("<redacted>");
  }

  @Test
  void exception_message_on_missing_config_does_not_expose_api_key() {
    GeminiTtsProperties empty = new GeminiTtsProperties(
        "super-secret-key", "model", "EnM", "EnF", "", "TeF", "HiM", "HiF", 24000, 1, 16);
    // isConfigured() returns false because teluguMaleVoice is blank
    var p = new GeminiRolePlayTtsProvider(empty, wavConverter, objectMapper,
        new RolePlayVoiceResolver(empty));

    assertThatThrownBy(() ->
        p.synthesise("text", "en-IN", AvatarGender.MALE, UUID.randomUUID(), UUID.randomUUID()))
        .isInstanceOf(AiException.class)
        .satisfies(ex -> assertThat(ex.getMessage()).doesNotContain("super-secret-key"));
  }
}
