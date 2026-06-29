package in.thebotcompany.p2crm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Unit tests for {@link SarvamRolePlayTtsProvider}.
 *
 * <p>Verifies text normalisation and voice+pace resolution.
 * Does not call the Sarvam API.
 */
class SarvamRolePlayTtsProviderTest {

    private static final double TOLERANCE = 0.001;

    private SarvamRolePlayTtsProvider provider;
    private SarvamVoiceResolver       voiceResolver;
    private SarvamVoicePaceResolver   paceResolver;

    @BeforeEach
    void setUp() {
        voiceResolver = new SarvamVoiceResolver();
        paceResolver  = new SarvamVoicePaceResolver(1.12, 1.00);
        provider      = new SarvamRolePlayTtsProvider(voiceResolver, paceResolver, new ObjectMapper());
    }

    // ── normalizeForSpeech ───────────────────────────────────────────────────────

    @Test
    void normalizeForSpeech_collapses_ellipses_to_period() {
        assertThat(provider.normalizeForSpeech("Hello sir... how are you..."))
                .isEqualTo("Hello sir. how are you.");
    }

    @Test
    void normalizeForSpeech_collapses_four_dot_ellipsis() {
        assertThat(provider.normalizeForSpeech("Well.... okay"))
                .isEqualTo("Well. okay");
    }

    @Test
    void normalizeForSpeech_removes_repeated_commas() {
        assertThat(provider.normalizeForSpeech("yes, , , sure"))
                .isEqualTo("yes, sure");
    }

    @Test
    void normalizeForSpeech_collapses_multiple_spaces() {
        assertThat(provider.normalizeForSpeech("Hello  there   friend"))
                .isEqualTo("Hello there friend");
    }

    @Test
    void normalizeForSpeech_replaces_newlines_with_space() {
        assertThat(provider.normalizeForSpeech("Hello\nworld\r\ntest"))
                .isEqualTo("Hello world test");
    }

    @Test
    void normalizeForSpeech_trims_leading_trailing_whitespace() {
        assertThat(provider.normalizeForSpeech("  hello  "))
                .isEqualTo("hello");
    }

    @Test
    void normalizeForSpeech_returns_empty_string_for_null() {
        assertThat(provider.normalizeForSpeech(null)).isEqualTo("");
    }

    @Test
    void normalizeForSpeech_does_not_modify_clean_text() {
        String clean = "Hello, I am interested in this property.";
        assertThat(provider.normalizeForSpeech(clean)).isEqualTo(clean);
    }

    @Test
    void normalizeForSpeech_preserves_telugu_characters() {
        String telugu = "నమస్కారం, మీకు ఏమి కావాలి?";
        assertThat(provider.normalizeForSpeech(telugu)).isEqualTo(telugu);
    }

    @Test
    void normalizeForSpeech_preserves_hindi_characters() {
        String hindi = "नमस्ते, आप कैसे हैं?";
        assertThat(provider.normalizeForSpeech(hindi)).isEqualTo(hindi);
    }

    // ── English male (mani) resolves to pace 1.12 ────────────────────────────────

    @Test
    void english_male_resolves_to_mani_with_pace_1_12() {
        String speaker = voiceResolver.resolve("en-IN", AvatarGender.MALE);
        double pace    = paceResolver.resolve(speaker);

        assertThat(speaker).isEqualTo("mani");
        assertThat(pace).isCloseTo(1.12, within(TOLERANCE));
    }

    // ── English female (simran) resolves to pace 1.00 ────────────────────────────

    @Test
    void english_female_resolves_to_simran_with_pace_1_00() {
        String speaker = voiceResolver.resolve("en-IN", AvatarGender.FEMALE);
        double pace    = paceResolver.resolve(speaker);

        assertThat(speaker).isEqualTo("simran");
        assertThat(pace).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Other language speakers use default pace 1.00 ────────────────────────────

    @Test
    void hindi_male_shubh_uses_default_pace() {
        String speaker = voiceResolver.resolve("hi-IN", AvatarGender.MALE);
        double pace    = paceResolver.resolve(speaker);

        assertThat(speaker).isEqualTo("shubh");
        assertThat(pace).isCloseTo(1.00, within(TOLERANCE));
    }

    @Test
    void telugu_female_priya_uses_default_pace() {
        String speaker = voiceResolver.resolve("te-IN", AvatarGender.FEMALE);
        double pace    = paceResolver.resolve(speaker);

        assertThat(speaker).isEqualTo("priya");
        assertThat(pace).isCloseTo(1.00, within(TOLERANCE));
    }

    @Test
    void tamil_male_ratan_uses_default_pace() {
        String speaker = voiceResolver.resolve("ta-IN", AvatarGender.MALE);
        double pace    = paceResolver.resolve(speaker);

        assertThat(speaker).isEqualTo("ratan");
        assertThat(pace).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Mani is the only voice with pace above 1.00 ──────────────────────────────

    @Test
    void only_mani_has_pace_above_default() {
        String[] languages = {"en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN"};
        for (String lang : languages) {
            for (AvatarGender gender : AvatarGender.values()) {
                String speaker = voiceResolver.resolve(lang, gender);
                double pace    = paceResolver.resolve(speaker);
                if ("mani".equals(speaker)) {
                    assertThat(pace).as("mani pace > 1.00").isGreaterThan(1.00);
                } else {
                    assertThat(pace).as("%s pace == 1.00", speaker).isCloseTo(1.00, within(TOLERANCE));
                }
            }
        }
    }
}
