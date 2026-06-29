package in.thebotcompany.p2crm.ai.roleplay.tts;

import in.thebotcompany.p2crm.ai.roleplay.entity.AvatarGender;
import org.springframework.stereotype.Component;

/**
 * Resolves the Sarvam Bulbul v3 speaker name from session language and avatar gender.
 *
 * <p>Voice selection is always server-side — the frontend cannot override it.
 *
 * <p>Mapping:
 * <pre>
 * en-IN  male=mani    female=simran
 * hi-IN  male=shubh   female=priya
 * te-IN  male=shubh   female=priya
 * ta-IN  male=ratan   female=ishita
 * kn-IN  male=shubh   female=ishita
 * </pre>
 */
@Component
public class SarvamVoiceResolver {

    /**
     * Returns the Sarvam speaker name for the given language and gender.
     *
     * @param languageCode BCP-47 code from the persisted session (e.g. "en-IN")
     * @param gender       avatar gender from the persisted session
     * @return lowercase Sarvam speaker name
     */
    public String resolve(String languageCode, AvatarGender gender) {
        boolean female = gender == AvatarGender.FEMALE;
        return switch (normalize(languageCode)) {
            case "en-IN" -> female ? "simran" : "mani";
            case "hi-IN" -> female ? "priya"  : "shubh";
            case "te-IN" -> female ? "priya"  : "shubh";
            case "ta-IN" -> female ? "ishita" : "ratan";
            case "kn-IN" -> female ? "ishita" : "shubh";
            default      -> female ? "simran" : "mani"; // fallback to en-IN voices
        };
    }

    /** Normalises loose language strings to canonical BCP-47 codes. */
    public String normalize(String languageCode) {
        if (languageCode == null || languageCode.isBlank()) return "en-IN";
        return switch (languageCode.trim().toLowerCase()) {
            case "hi", "hi-in", "hindi"            -> "hi-IN";
            case "te", "te-in", "telugu"           -> "te-IN";
            case "ta", "ta-in", "tamil"            -> "ta-IN";
            case "kn", "kn-in", "kannada"          -> "kn-IN";
            case "en", "en-in", "english",
                 "english-india", "english-in"     -> "en-IN";
            default                                -> "en-IN";
        };
    }
}
