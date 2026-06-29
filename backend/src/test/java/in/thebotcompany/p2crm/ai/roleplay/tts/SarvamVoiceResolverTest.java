package in.thebotcompany.p2crm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.assertThat;

import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Unit tests for {@link SarvamVoiceResolver}.
 *
 * <p>Verifies English voice mapping (mani/simran) plus all other supported languages.
 * Does not call the Sarvam API — resolver is pure logic.
 */
class SarvamVoiceResolverTest {

  private SarvamVoiceResolver resolver;

  @BeforeEach
  void setUp() {
    resolver = new SarvamVoiceResolver();
  }

  // ── English (en-IN) ──────────────────────────────────────────────────────────

  @Test
  void en_IN_male_resolves_to_mani() {
    assertThat(resolver.resolve("en-IN", AvatarGender.MALE)).isEqualTo("mani");
  }

  @Test
  void en_IN_female_resolves_to_simran() {
    assertThat(resolver.resolve("en-IN", AvatarGender.FEMALE)).isEqualTo("simran");
  }

  // ── English aliases (via normalize) ─────────────────────────────────────────

  @ParameterizedTest
  @ValueSource(strings = {"en", "EN", "en-in", "EN-IN", "English", "ENGLISH", "english-india"})
  void english_aliases_male_resolve_to_mani(String lang) {
    assertThat(resolver.resolve(lang, AvatarGender.MALE)).isEqualTo("mani");
  }

  @ParameterizedTest
  @ValueSource(strings = {"en", "EN", "en-in", "EN-IN", "English", "ENGLISH", "english-india"})
  void english_aliases_female_resolve_to_simran(String lang) {
    assertThat(resolver.resolve(lang, AvatarGender.FEMALE)).isEqualTo("simran");
  }

  // ── Null / blank language → English default ──────────────────────────────────

  @Test
  void null_language_male_resolves_to_mani() {
    assertThat(resolver.resolve(null, AvatarGender.MALE)).isEqualTo("mani");
  }

  @Test
  void null_language_female_resolves_to_simran() {
    assertThat(resolver.resolve(null, AvatarGender.FEMALE)).isEqualTo("simran");
  }

  @Test
  void blank_language_male_resolves_to_mani() {
    assertThat(resolver.resolve("   ", AvatarGender.MALE)).isEqualTo("mani");
  }

  @Test
  void blank_language_female_resolves_to_simran() {
    assertThat(resolver.resolve("   ", AvatarGender.FEMALE)).isEqualTo("simran");
  }

  @Test
  void unknown_language_male_resolves_to_mani() {
    assertThat(resolver.resolve("fr-FR", AvatarGender.MALE)).isEqualTo("mani");
  }

  @Test
  void unknown_language_female_resolves_to_simran() {
    assertThat(resolver.resolve("fr-FR", AvatarGender.FEMALE)).isEqualTo("simran");
  }

  // ── Hindi (hi-IN) ────────────────────────────────────────────────────────────

  @Test
  void hi_IN_male_resolves_to_shubh() {
    assertThat(resolver.resolve("hi-IN", AvatarGender.MALE)).isEqualTo("shubh");
  }

  @Test
  void hi_IN_female_resolves_to_priya() {
    assertThat(resolver.resolve("hi-IN", AvatarGender.FEMALE)).isEqualTo("priya");
  }

  // ── Telugu (te-IN) ───────────────────────────────────────────────────────────

  @Test
  void te_IN_male_resolves_to_shubh() {
    assertThat(resolver.resolve("te-IN", AvatarGender.MALE)).isEqualTo("shubh");
  }

  @Test
  void te_IN_female_resolves_to_priya() {
    assertThat(resolver.resolve("te-IN", AvatarGender.FEMALE)).isEqualTo("priya");
  }

  // ── Tamil (ta-IN) ────────────────────────────────────────────────────────────

  @Test
  void ta_IN_male_resolves_to_ratan() {
    assertThat(resolver.resolve("ta-IN", AvatarGender.MALE)).isEqualTo("ratan");
  }

  @Test
  void ta_IN_female_resolves_to_ishita() {
    assertThat(resolver.resolve("ta-IN", AvatarGender.FEMALE)).isEqualTo("ishita");
  }

  // ── Kannada (kn-IN) ──────────────────────────────────────────────────────────

  @Test
  void kn_IN_male_resolves_to_shubh() {
    assertThat(resolver.resolve("kn-IN", AvatarGender.MALE)).isEqualTo("shubh");
  }

  @Test
  void kn_IN_female_resolves_to_ishita() {
    assertThat(resolver.resolve("kn-IN", AvatarGender.FEMALE)).isEqualTo("ishita");
  }

  // ── Normalize ────────────────────────────────────────────────────────────────

  @Test
  void normalize_returns_en_IN_for_null() {
    assertThat(resolver.normalize(null)).isEqualTo("en-IN");
  }

  @Test
  void normalize_is_case_insensitive_for_hindi() {
    assertThat(resolver.normalize("HI-IN")).isEqualTo("hi-IN");
    assertThat(resolver.normalize("Hindi")).isEqualTo("hi-IN");
  }

  @Test
  void normalize_is_case_insensitive_for_telugu() {
    assertThat(resolver.normalize("TE-IN")).isEqualTo("te-IN");
    assertThat(resolver.normalize("Telugu")).isEqualTo("te-IN");
  }

  // ── Speaker names are always lowercase ──────────────────────────────────────

  @Test
  void all_speakers_are_lowercase() {
    String[] languages = {"en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN"};
    for (String lang : languages) {
      for (AvatarGender gender : AvatarGender.values()) {
        String speaker = resolver.resolve(lang, gender);
        assertThat(speaker)
            .as("speaker for %s %s must be lowercase", lang, gender)
            .isEqualTo(speaker.toLowerCase());
      }
    }
  }
}
