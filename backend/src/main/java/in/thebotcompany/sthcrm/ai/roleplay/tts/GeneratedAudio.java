package in.thebotcompany.sthcrm.ai.roleplay.tts;

/** Audio bytes produced by a TTS provider, ready to return to the browser. */
public record GeneratedAudio(byte[] bytes, String mimeType) {}
