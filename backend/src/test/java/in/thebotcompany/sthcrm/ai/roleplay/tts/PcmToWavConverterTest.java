package in.thebotcompany.sthcrm.ai.roleplay.tts;

import static org.assertj.core.api.Assertions.*;

import org.junit.jupiter.api.Test;

/**
 * Validates that DefaultPcmToWavConverter produces a well-formed RIFF/WAVE file.
 */
class PcmToWavConverterTest {

  private final PcmToWavConverter converter = new DefaultPcmToWavConverter();

  // 100 ms of 16-bit mono 24 kHz silence → 24000 * 1 * 2 * 0.1 = 4800 bytes
  private static final byte[] PCM_SILENCE = new byte[4800];

  @Test
  void result_length_is_44_plus_pcm_length() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    assertThat(wav.length).isEqualTo(44 + PCM_SILENCE.length);
  }

  @Test
  void first_four_bytes_are_RIFF() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    assertThat(wav[0]).isEqualTo((byte) 'R');
    assertThat(wav[1]).isEqualTo((byte) 'I');
    assertThat(wav[2]).isEqualTo((byte) 'F');
    assertThat(wav[3]).isEqualTo((byte) 'F');
  }

  @Test
  void bytes_8_to_11_are_WAVE() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    assertThat(wav[8]).isEqualTo((byte) 'W');
    assertThat(wav[9]).isEqualTo((byte) 'A');
    assertThat(wav[10]).isEqualTo((byte) 'V');
    assertThat(wav[11]).isEqualTo((byte) 'E');
  }

  @Test
  void fmt_chunk_tag_present() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    assertThat(wav[12]).isEqualTo((byte) 'f');
    assertThat(wav[13]).isEqualTo((byte) 'm');
    assertThat(wav[14]).isEqualTo((byte) 't');
    assertThat(wav[15]).isEqualTo((byte) ' ');
  }

  @Test
  void data_chunk_size_matches_pcm_length() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    // bytes 40–43 = data chunk size in LE uint32
    int dataSizeInHeader =
        (wav[40] & 0xFF)
        | ((wav[41] & 0xFF) << 8)
        | ((wav[42] & 0xFF) << 16)
        | ((wav[43] & 0xFF) << 24);
    assertThat(dataSizeInHeader).isEqualTo(PCM_SILENCE.length);
  }

  @Test
  void chunk_size_field_is_36_plus_pcm_length() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    int chunkSize =
        (wav[4] & 0xFF)
        | ((wav[5] & 0xFF) << 8)
        | ((wav[6] & 0xFF) << 16)
        | ((wav[7] & 0xFF) << 24);
    assertThat(chunkSize).isEqualTo(36 + PCM_SILENCE.length);
  }

  @Test
  void audio_format_is_pcm() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    // bytes 20–21 = AudioFormat (LE uint16). PCM = 1.
    int audioFormat = (wav[20] & 0xFF) | ((wav[21] & 0xFF) << 8);
    assertThat(audioFormat).isEqualTo(1);
  }

  @Test
  void sample_rate_written_correctly() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    int sampleRate =
        (wav[24] & 0xFF)
        | ((wav[25] & 0xFF) << 8)
        | ((wav[26] & 0xFF) << 16)
        | ((wav[27] & 0xFF) << 24);
    assertThat(sampleRate).isEqualTo(24000);
  }

  @Test
  void throws_on_null_pcm() {
    assertThatThrownBy(() -> converter.convert(null, 24000, 1, 16))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void throws_on_empty_pcm() {
    assertThatThrownBy(() -> converter.convert(new byte[0], 24000, 1, 16))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void works_for_stereo_output() {
    byte[] stereo = new byte[9600]; // 100 ms, 2 ch
    byte[] wav = converter.convert(stereo, 24000, 2, 16);
    assertThat(wav.length).isEqualTo(44 + stereo.length);
    int numChannels = (wav[22] & 0xFF) | ((wav[23] & 0xFF) << 8);
    assertThat(numChannels).isEqualTo(2);
  }

  @Test
  void throws_on_nonpositive_sample_rate() {
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, 0, 1, 16))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, -8000, 1, 16))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void throws_on_nonpositive_channels() {
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, 24000, 0, 16))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, 24000, -1, 16))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void throws_on_nonpositive_bits_per_sample() {
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, 24000, 1, 0))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> converter.convert(PCM_SILENCE, 24000, 1, -16))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void num_channels_written_correctly() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    // bytes 22–23 = NumChannels (LE uint16)
    int numChannels = (wav[22] & 0xFF) | ((wav[23] & 0xFF) << 8);
    assertThat(numChannels).isEqualTo(1);
  }

  @Test
  void bits_per_sample_written_correctly() {
    byte[] wav = converter.convert(PCM_SILENCE, 24000, 1, 16);
    // bytes 34–35 = BitsPerSample (LE uint16)
    int bitsPerSample = (wav[34] & 0xFF) | ((wav[35] & 0xFF) << 8);
    assertThat(bitsPerSample).isEqualTo(16);
  }
}
