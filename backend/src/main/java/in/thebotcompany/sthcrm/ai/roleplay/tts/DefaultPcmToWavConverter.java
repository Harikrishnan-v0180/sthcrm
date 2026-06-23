package in.thebotcompany.sthcrm.ai.roleplay.tts;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Component;

/**
 * Writes a standard 44-byte RIFF/WAVE header before the PCM payload.
 *
 * <p>Format reference: http://soundfile.sapp.org/doc/WaveFormat/
 *
 * <pre>
 * Offset  Size  Content
 *  0       4    "RIFF"
 *  4       4    ChunkSize = 36 + SubChunk2Size          (LE uint32)
 *  8       4    "WAVE"
 * 12       4    "fmt "
 * 16       4    SubChunk1Size = 16                       (LE uint32, PCM)
 * 20       2    AudioFormat   = 1 (PCM)                  (LE uint16)
 * 22       2    NumChannels                              (LE uint16)
 * 24       4    SampleRate                               (LE uint32)
 * 28       4    ByteRate = SampleRate * NumChannels * BitsPerSample/8  (LE uint32)
 * 32       2    BlockAlign = NumChannels * BitsPerSample/8             (LE uint16)
 * 34       2    BitsPerSample                            (LE uint16)
 * 36       4    "data"
 * 40       4    SubChunk2Size = PCM byte length          (LE uint32)
 * 44+      *    PCM data
 * </pre>
 */
@Component
public class DefaultPcmToWavConverter implements PcmToWavConverter {

  private static final int HEADER_SIZE = 44;
  private static final short AUDIO_FORMAT_PCM = 1;

  @Override
  public byte[] convert(byte[] pcmBytes, int sampleRate, int channels, int bitsPerSample) {
    if (pcmBytes == null || pcmBytes.length == 0) {
      throw new IllegalArgumentException("pcmBytes must not be null or empty");
    }
    if (sampleRate <= 0) {
      throw new IllegalArgumentException("sampleRate must be positive, got: " + sampleRate);
    }
    if (channels <= 0) {
      throw new IllegalArgumentException("channels must be positive, got: " + channels);
    }
    if (bitsPerSample <= 0) {
      throw new IllegalArgumentException("bitsPerSample must be positive, got: " + bitsPerSample);
    }

    int dataSize   = pcmBytes.length;
    int byteRate   = sampleRate * channels * bitsPerSample / 8;
    int blockAlign = channels * bitsPerSample / 8;

    ByteBuffer buf = ByteBuffer.allocate(HEADER_SIZE + dataSize)
        .order(ByteOrder.LITTLE_ENDIAN);

    // ── RIFF chunk ────────────────────────────────────────────────────────────
    buf.put(ascii("RIFF"));
    buf.putInt(36 + dataSize);        // ChunkSize
    buf.put(ascii("WAVE"));

    // ── fmt sub-chunk ─────────────────────────────────────────────────────────
    buf.put(ascii("fmt "));
    buf.putInt(16);                    // SubChunk1Size (16 for PCM)
    buf.putShort(AUDIO_FORMAT_PCM);   // AudioFormat = 1
    buf.putShort((short) channels);
    buf.putInt(sampleRate);
    buf.putInt(byteRate);
    buf.putShort((short) blockAlign);
    buf.putShort((short) bitsPerSample);

    // ── data sub-chunk ────────────────────────────────────────────────────────
    buf.put(ascii("data"));
    buf.putInt(dataSize);
    buf.put(pcmBytes);

    return buf.array();
  }

  private static byte[] ascii(String s) {
    return s.getBytes(StandardCharsets.US_ASCII);
  }
}
