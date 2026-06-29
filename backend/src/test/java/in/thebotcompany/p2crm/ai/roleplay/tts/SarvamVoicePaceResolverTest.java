package in.thebotcompany.p2crm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Unit tests for {@link SarvamVoicePaceResolver}.
 *
 * <p>Does not call the Sarvam API — resolver is pure logic.
 */
class SarvamVoicePaceResolverTest {

    private static final double TOLERANCE = 0.001;

    private SarvamVoicePaceResolver resolver;

    @BeforeEach
    void setUp() {
        // Constructor: mani, simran, shubh, priya, ratan, ishita
        resolver = new SarvamVoicePaceResolver(1.12, 1.00, 1.08, 1.00, 1.08, 1.00);
    }

    // ── English speakers ─────────────────────────────────────────────────────────

    @Test
    void mani_returns_configured_pace() {
        assertThat(resolver.resolve("mani")).isCloseTo(1.12, within(TOLERANCE));
    }

    @Test
    void simran_returns_configured_pace() {
        assertThat(resolver.resolve("simran")).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Hindi / Telugu / Kannada speakers ───────────────────────────────────────

    @Test
    void shubh_returns_configured_pace() {
        assertThat(resolver.resolve("shubh")).isCloseTo(1.08, within(TOLERANCE));
    }

    @Test
    void priya_returns_configured_pace() {
        assertThat(resolver.resolve("priya")).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Tamil speakers ───────────────────────────────────────────────────────────

    @Test
    void ratan_returns_configured_pace() {
        assertThat(resolver.resolve("ratan")).isCloseTo(1.08, within(TOLERANCE));
    }

    @Test
    void ishita_returns_configured_pace() {
        assertThat(resolver.resolve("ishita")).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Case-insensitive ─────────────────────────────────────────────────────────

    @Test
    void mani_uppercase_returns_mani_pace() {
        assertThat(resolver.resolve("MANI")).isCloseTo(1.12, within(TOLERANCE));
    }

    @Test
    void simran_uppercase_returns_simran_pace() {
        assertThat(resolver.resolve("SIMRAN")).isCloseTo(1.00, within(TOLERANCE));
    }

    @Test
    void shubh_mixed_case_returns_shubh_pace() {
        assertThat(resolver.resolve("Shubh")).isCloseTo(1.08, within(TOLERANCE));
    }

    // ── Null / unknown speakers → default 1.00 ───────────────────────────────────

    @Test
    void null_speaker_returns_default_pace() {
        assertThat(resolver.resolve(null)).isCloseTo(1.00, within(TOLERANCE));
    }

    @Test
    void empty_speaker_returns_default_pace() {
        assertThat(resolver.resolve("")).isCloseTo(1.00, within(TOLERANCE));
    }

    @Test
    void unknown_speaker_returns_default_pace() {
        assertThat(resolver.resolve("arvind")).isCloseTo(1.00, within(TOLERANCE));
    }

    // ── Relative speeds ──────────────────────────────────────────────────────────

    @Test
    void mani_pace_is_greater_than_simran_pace() {
        assertThat(resolver.resolve("mani")).isGreaterThan(resolver.resolve("simran"));
    }

    @Test
    void shubh_pace_is_greater_than_priya_pace() {
        assertThat(resolver.resolve("shubh")).isGreaterThan(resolver.resolve("priya"));
    }

    // ── Custom configured values ─────────────────────────────────────────────────

    @Test
    void custom_mani_pace_is_honoured() {
        SarvamVoicePaceResolver custom = new SarvamVoicePaceResolver(1.15, 1.00, 1.08, 1.00, 1.08, 1.00);
        assertThat(custom.resolve("mani")).isCloseTo(1.15, within(TOLERANCE));
    }

    @Test
    void custom_shubh_pace_is_honoured() {
        SarvamVoicePaceResolver custom = new SarvamVoicePaceResolver(1.12, 1.00, 1.10, 1.00, 1.08, 1.00);
        assertThat(custom.resolve("shubh")).isCloseTo(1.10, within(TOLERANCE));
    }
}
