"""
Speed AI — Custom Wake Word Training Helper

Records 30 samples of "Hey Speed" from your microphone and saves them as
WAV files ready for training with the openwakeword training pipeline.

After running this script, follow SETUP.md → "Custom Wake Word" section
to complete the model training (requires ~20 min + the openwakeword train deps).

Usage:
    python train_wake_word.py
"""

import queue
import struct
import sys
import time
import wave
from pathlib import Path

import numpy as np
import sounddevice as sd

SAMPLE_RATE = 16000
CLIP_SECONDS = 2.0
NUM_SAMPLES = 30
OUTPUT_DIR = Path("wake_words/training/positive")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def record_clip() -> np.ndarray:
    """Record a single CLIP_SECONDS clip from the default microphone."""
    q: queue.Queue = queue.Queue()

    def callback(indata, frames, time_info, status):  # noqa: ARG001
        q.put(indata.copy())

    blocksize = int(SAMPLE_RATE * 0.05)
    total_blocks = int(CLIP_SECONDS / 0.05)
    frames = []

    with sd.InputStream(
        samplerate=SAMPLE_RATE,
        channels=1,
        dtype="float32",
        callback=callback,
        blocksize=blocksize,
    ):
        for _ in range(total_blocks):
            frames.append(q.get())

    return np.concatenate(frames).flatten()


def save_wav(audio: np.ndarray, path: Path) -> None:
    """Save float32 numpy audio as 16-bit PCM WAV."""
    pcm = np.clip(audio * 32767, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(struct.pack(f"<{len(pcm)}h", *pcm))


def check_mic() -> None:
    devices = sd.query_devices()
    inputs = [d for d in devices if d["max_input_channels"] > 0]
    if not inputs:
        print("ERROR: No microphone detected.")
        sys.exit(1)
    print(f"  Microphone: {inputs[0]['name']}")


def main() -> None:
    print()
    print("=" * 60)
    print("  Speed AI — Wake Word Recording Tool")
    print("=" * 60)
    print()
    print("You will record 'Hey Speed' 30 times.")
    print("Say it naturally, in your normal speaking voice.")
    print("Variation is good: vary pace, distance, tone slightly.")
    print()
    print("Checking microphone...", end=" ")
    check_mic()
    print()

    input("Press ENTER when you're in a quiet room and ready to begin...")
    print()

    saved = 0
    for i in range(NUM_SAMPLES):
        input(f"  [{i + 1:02d}/{NUM_SAMPLES}] Press ENTER, then say 'Hey Speed'")
        print("  Recording...", end=" ", flush=True)
        audio = record_clip()
        out_path = OUTPUT_DIR / f"hey_speed_{i:03d}.wav"
        save_wav(audio, out_path)
        print(f"saved → {out_path}")
        saved += 1
        time.sleep(0.25)

    print()
    print(f"✅  {saved} samples saved to: {OUTPUT_DIR}")
    print()
    print("─" * 60)
    print("Next step: Train the ONNX model")
    print("─" * 60)
    print()
    print("Option A — Google Colab (recommended, free GPU, ~10 min):")
    print("  1. Open: https://colab.research.google.com")
    print("  2. Upload this notebook:")
    print("     https://github.com/dscripka/openWakeWord/blob/main/notebooks/automatic_model_training.ipynb")
    print(f"  3. Upload the WAV files from: {OUTPUT_DIR}")
    print("  4. Download the trained .onnx file")
    print(f"  5. Save it as: wake_words/hey_speed.onnx")
    print()
    print("Option B — Local training (~30 min on Apple Silicon):")
    print("  pip install openwakeword[train]")
    print("  python -m openwakeword.train \\")
    print(f"    --positive_dir {OUTPUT_DIR} \\")
    print("    --output_dir wake_words/ \\")
    print("    --model_name hey_speed \\")
    print("    --n_epochs 500")
    print()
    print("Once trained, restart speed_ai_server.py — it will auto-load hey_speed.onnx.")
    print()


if __name__ == "__main__":
    main()
