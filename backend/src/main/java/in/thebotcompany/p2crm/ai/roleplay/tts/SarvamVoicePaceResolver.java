package in.thebotcompany.p2crm.ai.roleplay.tts;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Resolves the Sarvam Bulbul v3 speech pace for a given speaker name.
 *
 * <p>Pace is configurable per speaker via environment variables:
 * <pre>
 * mani   (en-IN male)   SARVAM_MANI_PACE   default 1.12
 * simran (en-IN female) SARVAM_SIMRAN_PACE  default 1.00
 * shubh  (hi/te/kn male) SARVAM_SHUBH_PACE  default 1.08
 * priya  (hi/te female) SARVAM_PRIYA_PACE   default 1.00
 * ratan  (ta-IN male)   SARVAM_RATAN_PACE   default 1.08
 * ishita (ta/kn female) SARVAM_ISHITA_PACE  default 1.00
 * </pre>
 *
 * <p>These values must never be exposed through {@code NEXT_PUBLIC_*} or API responses.
 */
@Component
public class SarvamVoicePaceResolver {

    private final double maniPace;
    private final double simranPace;
    private final double shubhPace;
    private final double priyaPace;
    private final double ratanPace;
    private final double ishitaPace;
    private static final double DEFAULT_PACE = 1.00;

    public SarvamVoicePaceResolver(
            @Value("${app.ai.tts.sarvam.voices.mani.pace:1.12}")   double maniPace,
            @Value("${app.ai.tts.sarvam.voices.simran.pace:1.00}") double simranPace,
            @Value("${app.ai.tts.sarvam.voices.shubh.pace:1.08}")  double shubhPace,
            @Value("${app.ai.tts.sarvam.voices.priya.pace:1.00}")  double priyaPace,
            @Value("${app.ai.tts.sarvam.voices.ratan.pace:1.08}")  double ratanPace,
            @Value("${app.ai.tts.sarvam.voices.ishita.pace:1.00}") double ishitaPace) {
        this.maniPace   = maniPace;
        this.simranPace = simranPace;
        this.shubhPace  = shubhPace;
        this.priyaPace  = priyaPace;
        this.ratanPace  = ratanPace;
        this.ishitaPace = ishitaPace;
    }

    /**
     * Returns the configured pace for the given Sarvam speaker name.
     *
     * @param speaker Sarvam speaker name as returned by {@link SarvamVoiceResolver}
     * @return pace value; {@code 1.00} for unknown or {@code null} speakers
     */
    public double resolve(String speaker) {
        if (speaker == null) return DEFAULT_PACE;
        return switch (speaker.toLowerCase()) {
            case "mani"   -> maniPace;
            case "simran" -> simranPace;
            case "shubh"  -> shubhPace;
            case "priya"  -> priyaPace;
            case "ratan"  -> ratanPace;
            case "ishita" -> ishitaPace;
            default       -> DEFAULT_PACE;
        };
    }
}
