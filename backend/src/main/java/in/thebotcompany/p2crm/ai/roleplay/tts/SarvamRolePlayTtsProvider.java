package in.thebotcompany.p2crm.ai.roleplay.tts;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import in.thebotcompany.p2crm.ai.service.AiException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Sarvam AI Bulbul v3 TTS provider for role-play customer speech synthesis.
 *
 * <p>Calls {@code POST https://api.sarvam.ai/text-to-speech} and returns
 * the decoded WAV bytes as a {@link GeneratedAudio}.
 *
 * <p>Security invariants:
 * <ul>
 *   <li>API key is sent only in the {@code api-subscription-key} request header —
 *       never logged, never returned to the browser.</li>
 *   <li>Text comes from the persisted AI turn, not the frontend request body.</li>
 *   <li>Speaker is resolved server-side from language + gender — frontend cannot override.</li>
 * </ul>
 */
@Service
public class SarvamRolePlayTtsProvider {

    private static final Logger log = LoggerFactory.getLogger(SarvamRolePlayTtsProvider.class);

    private static final String SARVAM_TTS_PATH = "/text-to-speech";
    private static final int    MAX_CHARACTERS   = 2000;

    @Value("${app.ai.tts.sarvam.api-key:}")
    private String apiKey;

    @Value("${app.ai.tts.sarvam.base-url:https://api.sarvam.ai}")
    private String baseUrl;

    @Value("${app.ai.tts.sarvam.model:bulbul:v3}")
    private String model;

    @Value("${app.ai.tts.sarvam.sample-rate:24000}")
    private int sampleRate;

    @Value("${app.ai.tts.sarvam.output-codec:wav}")
    private String outputCodec;

    private final SarvamVoiceResolver     voiceResolver;
    private final SarvamVoicePaceResolver voicePaceResolver;
    private final ObjectMapper            objectMapper;
    private final HttpClient              httpClient;

    public SarvamRolePlayTtsProvider(
            SarvamVoiceResolver voiceResolver,
            SarvamVoicePaceResolver voicePaceResolver,
            ObjectMapper objectMapper) {
        this.voiceResolver     = voiceResolver;
        this.voicePaceResolver = voicePaceResolver;
        this.objectMapper      = objectMapper;
        this.httpClient        = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    /** Returns true when a non-blank API key is configured. */
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Returns the configured Sarvam TTS model (e.g. "bulbul:v3"). */
    public String getModel() { return model; }

    /** Returns the configured output audio codec (e.g. "wav"). */
    public String getOutputCodec() { return outputCodec; }

    /**
     * Synthesises {@code text} using the Sarvam Bulbul v3 API and returns a WAV file.
     * Speaker is resolved from {@code languageCode + gender} — used for live roleplay turns.
     *
     * @param text         customer response text (from persisted AI turn)
     * @param languageCode BCP-47 code from the persisted session
     * @param gender       MALE or FEMALE from the persisted session
     * @param contextId    used only for diagnostic logging
     * @param turnId       used only for diagnostic logging
     * @return WAV audio bytes ready for the browser
     * @throws AiException on validation, provider error, or decoding failure
     */
    public GeneratedAudio synthesise(
            String text,
            String languageCode,
            AvatarGender gender,
            UUID contextId,
            UUID turnId) {

        String speaker = voiceResolver.resolve(languageCode, gender);
        return synthesiseWithSpeaker(text, languageCode, speaker, contextId, turnId);
    }

    /**
     * Synthesises {@code text} using a specific stored speaker name.
     * Used by AI Coach Debrief to reuse the exact voice from the original session.
     *
     * @param text         coach turn text (from persisted coach debrief turn)
     * @param languageCode BCP-47 code stored on the debrief voice profile
     * @param speaker      exact Sarvam speaker name stored on the debrief (e.g. "mani")
     * @param contextId    used only for diagnostic logging (debrief or session ID)
     * @param turnId       used only for diagnostic logging
     * @return WAV audio bytes ready for the browser
     */
    public GeneratedAudio synthesiseWithSpeaker(
            String text,
            String languageCode,
            String speaker,
            UUID contextId,
            UUID turnId) {

        validateText(text, contextId, turnId);

        String normalizedLang = voiceResolver.normalize(languageCode);
        double pace           = voicePaceResolver.resolve(speaker);
        long   startMs        = System.currentTimeMillis();

        log.info("[SARVAM-TTS] contextId={} turnId={} lang={} speaker={} pace={} model={}",
                contextId, turnId, normalizedLang, speaker, pace, model);

        String bodyJson = buildRequestJson(normalizeForSpeech(text), normalizedLang, speaker, pace);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + SARVAM_TTS_PATH))
                .header("api-subscription-key", apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(bodyJson))
                .timeout(Duration.ofSeconds(60))
                .build();

        try {
            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            int status = response.statusCode();
            log.info("[SARVAM-TTS] providerStatus={} contextId={} turnId={}",
                    status, contextId, turnId);

            handleErrorStatus(status, contextId, turnId);

            byte[] wavBytes = decodeAudio(response.body(), contextId, turnId);

            log.info("[SARVAM-TTS] wavBytes={} durationMs={}",
                    wavBytes.length, System.currentTimeMillis() - startMs);

            return new GeneratedAudio(wavBytes, "audio/wav");

        } catch (AiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("[SARVAM-TTS] call failed contextId={} turnId={}: {}",
                    contextId, turnId, ex.getMessage());
            throw new AiException("Sarvam TTS provider error: " + ex.getMessage(),
                    HttpStatus.BAD_GATEWAY);
        }
    }

    // ── Private helpers ────────────────────────────────────────────────────────

    private void validateText(String text, UUID contextId, UUID turnId) {
        if (text == null || text.isBlank()) {
            throw new AiException("Turn has no text to synthesise", HttpStatus.BAD_REQUEST);
        }
        if (text.length() > MAX_CHARACTERS) {
            log.warn("[SARVAM-TTS] text too long: {} chars contextId={} turnId={}",
                    text.length(), contextId, turnId);
            throw new AiException(
                    "TTS text exceeds maximum length of " + MAX_CHARACTERS + " characters",
                    HttpStatus.BAD_REQUEST);
        }
    }

    /**
     * Cleans text for speech synthesis only — does not alter the visible transcript.
     * Reduces ellipses, repeated commas, and extra whitespace that create unnatural pauses.
     */
    String normalizeForSpeech(String text) {
        if (text == null) return "";
        return text
                .replaceAll("\\.{3,}", ".")
                .replaceAll(",(\\s*,)+", ",")
                .replaceAll("[\\r\\n]+", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();
    }

    private String buildRequestJson(String text, String languageCode, String speaker, double pace) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("text",                text);
        body.put("target_language_code", languageCode);
        body.put("speaker",             speaker);
        body.put("model",               model);
        body.put("pace",                pace);
        body.put("speech_sample_rate",  sampleRate);
        body.put("output_audio_codec",  outputCodec);
        try {
            return objectMapper.writeValueAsString(body);
        } catch (Exception ex) {
            throw new AiException("Failed to build Sarvam TTS request",
                    HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    private void handleErrorStatus(int status, UUID contextId, UUID turnId) {
        if (status == 200) return;
        switch (status) {
            case 401, 403 -> throw new AiException(
                    "Sarvam TTS authentication failed", HttpStatus.BAD_GATEWAY);
            case 422 -> throw new AiException(
                    "Sarvam TTS rejected the request (invalid parameters)", HttpStatus.BAD_GATEWAY);
            case 429 -> throw new AiException(
                    "Sarvam TTS rate limit exceeded", HttpStatus.TOO_MANY_REQUESTS);
            default -> {
                log.error("[SARVAM-TTS] unexpected status={} contextId={} turnId={}",
                        status, contextId, turnId);
                throw new AiException(
                        "Sarvam TTS provider error: HTTP " + status, HttpStatus.BAD_GATEWAY);
            }
        }
    }

    private byte[] decodeAudio(String responseBody, UUID contextId, UUID turnId) {
        SarvamTtsResponse parsed;
        try {
            parsed = objectMapper.readValue(responseBody, SarvamTtsResponse.class);
        } catch (Exception ex) {
            log.error("[SARVAM-TTS] failed to parse response contextId={} turnId={}",
                    contextId, turnId);
            throw new AiException("Sarvam returned an invalid response", HttpStatus.BAD_GATEWAY);
        }

        if (parsed.requestId() != null) {
            log.info("[SARVAM-TTS] requestId={}", parsed.requestId());
        }

        if (parsed.audios() == null || parsed.audios().isEmpty()) {
            throw new AiException("Sarvam returned empty audio", HttpStatus.BAD_GATEWAY);
        }

        String base64Audio = parsed.audios().get(0);
        if (base64Audio == null || base64Audio.isBlank()) {
            throw new AiException("Sarvam returned blank audio data", HttpStatus.BAD_GATEWAY);
        }

        // Strip data URI prefix if present (e.g. "data:audio/wav;base64,...")
        String b64 = base64Audio.contains(",")
                ? base64Audio.substring(base64Audio.indexOf(',') + 1)
                : base64Audio;

        byte[] wavBytes;
        try {
            wavBytes = Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException ex) {
            throw new AiException("Sarvam returned invalid base64 audio", HttpStatus.BAD_GATEWAY);
        }

        if (wavBytes.length == 0) {
            throw new AiException("Sarvam returned zero-length audio", HttpStatus.BAD_GATEWAY);
        }

        return wavBytes;
    }

    // ── Inner DTOs ─────────────────────────────────────────────────────────────

    private record SarvamTtsResponse(
            @JsonProperty("request_id") String requestId,
            List<String> audios) {}
}
