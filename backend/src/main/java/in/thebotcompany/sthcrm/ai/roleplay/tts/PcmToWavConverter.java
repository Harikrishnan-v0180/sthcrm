package in.thebotcompany.sthcrm.ai.roleplay.tts;

/**
 * Converts raw signed-integer PCM bytes into a valid RIFF WAV file.
 *
 * <p>Gemini TTS returns 16-bit little-endian mono PCM at 24 000 Hz. This
 * interface wraps it with a standard 44-byte WAV header so the browser's
 * AudioContext / HTMLAudioElement can decode and play it without plugins.
 */
public interface PcmToWavConverter {

  /**
   * Prepend a RIFF/WAVE header to {@code pcmBytes} and return the complete WAV file.
   *
   * @param pcmBytes      raw signed-integer PCM (16-bit LE assumed for Gemini output)
   * @param sampleRate    e.g. 24000
   * @param channels      1 (mono) or 2 (stereo)
   * @param bitsPerSample e.g. 16
   * @return complete WAV file bytes (header + PCM), always &gt; 44 bytes
   * @throws IllegalArgumentException if pcmBytes is null or empty
   */
  byte[] convert(byte[] pcmBytes, int sampleRate, int channels, int bitsPerSample);
}
