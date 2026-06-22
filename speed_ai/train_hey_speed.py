#!/usr/bin/env python3
"""
train_hey_speed.py — Train a custom "Hey Speed" wake word model.

Pipeline:
  1. Generate ~500 TTS clips with edge-tts (6 voices × phrases)
  2. Process through OWW embedding model → (N, 96) feature sequences
  3. Slide 16-frame windows → training examples (N, 16, 96)
  4. Train Logistic Regression (sklearn, CPU, ~2 min)
  5. Export as ONNX compatible with openwakeword.model.Model
  6. Verify with a live OWW inference

Output: speed_ai/hey_speed.onnx  (~50 KB)

Usage:
    cd speed_ai
    pip install scikit-learn onnx pydub   # one-time
    python train_hey_speed.py

After training, set in .env:
    OWW_MODEL_PATH=./hey_speed.onnx
"""

import asyncio
import io
import logging
import random
import sys
import wave
from pathlib import Path

import numpy as np
import onnx
import onnx.helper as oh
import onnx.numpy_helper as onh
import onnxruntime as rt
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.preprocessing import StandardScaler

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
log = logging.getLogger(__name__)

# ── Phrases ──────────────────────────────────────────────────────────────────

POSITIVE_PHRASES = [
    "hey speed",
    "hey speed",          # extra weight for the exact phrase
    "hey speed",
    "hey speed please",
    "hi speed",
    "okay speed",
    "ok speed",
    "hey speeed",         # elongated
    "hey speed, show me",
    "hey speed yaar",     # Indian casual
    "hei speed",
    "hey speed boss",
    "yo speed",
    "speed hey",          # reversed (trains robustness)
]

NEGATIVE_PHRASES = [
    "hey siri",
    "ok google",
    "hey alexa",
    "hey google",
    "hey cortana",
    "hey rhasspy",
    "show me leads",
    "how many bookings today",
    "what is the pipeline status",
    "hello there",
    "hey buddy",
    "speed up the process",
    "the speed is incredible",
    "this is fast speed",
    "high speed internet connection",
    "what time is it right now",
    "set a reminder for tomorrow",
    "call Rahul immediately",
    "check my pending tasks",
    "open the dashboard",
    "tell me the weather forecast",
    "play some music please",
    "book a flight ticket",
    "send a whatsapp message",
    "good morning everyone",
    "the meeting is at three pm",
    "how are you doing today",
    "open the crm system",
    "check site visit schedule",
    "total collections this month",
    "show overdue payments list",
]

VOICES = [
    "en-IN-NeerjaNeural",   # Indian female (primary)
    "en-IN-PrabhatNeural",  # Indian male
    "en-US-JennyNeural",
    "en-US-GuyNeural",
    "en-GB-SoniaNeural",
    "en-AU-NatashaNeural",
]

# OWW classifier window
WINDOW_SIZE = 16   # 16 frames × 80ms = 1.28s
WINDOW_STRIDE = 4

OUTPUT_PATH = Path(__file__).parent / "hey_speed.onnx"
TEMP_DIR = Path(__file__).parent / "_training_audio"


# ── Helpers ───────────────────────────────────────────────────────────────────

def _silence_wav(duration_ms: int = 2000) -> bytes:
    """Generate a silent WAV (16 kHz, mono, int16)."""
    n = int(16000 * duration_ms / 1000)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(16000)
        wf.writeframes(np.zeros(n, dtype=np.int16).tobytes())
    return buf.getvalue()


# ── TTS Generation ────────────────────────────────────────────────────────────

_TTS_SEM = asyncio.Semaphore(4)  # max 4 concurrent edge-tts connections


async def _tts_to_wav(text: str, voice: str, rate: str, cache_path: Path) -> bytes | None:
    """Generate TTS → WAV (16kHz, mono, int16), with disk cache."""
    if cache_path.exists():
        return cache_path.read_bytes()
    async with _TTS_SEM:
        try:
            import edge_tts
            chunks = []
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(text, voice, rate=rate)
                    chunks = []
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            chunks.append(chunk["data"])
                    if chunks:
                        break
                except Exception:
                    if attempt < 2:
                        await asyncio.sleep(2 ** attempt * 3)
            if not chunks:
                return None
            mp3 = b"".join(chunks)
            from pydub import AudioSegment
            seg = (
                AudioSegment.from_mp3(io.BytesIO(mp3))
                .set_frame_rate(16000)
                .set_channels(1)
                .set_sample_width(2)
            )
            buf = io.BytesIO()
            seg.export(buf, format="wav")
            wav = buf.getvalue()
            cache_path.write_bytes(wav)
            return wav
        except Exception as e:
            log.warning("TTS failed (%s, %s): %s", voice, text, e)
            return None


async def generate_all_clips() -> tuple[list[bytes], list[bytes]]:
    """Return (positive_wavs, negative_wavs). Results cached to _training_audio/."""
    TEMP_DIR.mkdir(exist_ok=True)
    rates = ["+0%", "-10%", "+10%", "-20%", "+20%"]

    def _cache(label: str, phrase: str, voice: str, rate: str) -> Path:
        safe = phrase.replace(" ", "_").replace(",", "")[:20]
        return TEMP_DIR / f"{label}_{safe}_{voice}_{rate.replace('%','pct')}.wav"

    cached = sum(1 for f in TEMP_DIR.glob("*.wav") if f.exists())
    if cached:
        log.info("Found %d cached clips in %s — skipping TTS generation", cached, TEMP_DIR)
    else:
        log.info("Generating positive TTS clips (%d phrases × %d voices × %d rates)…",
                 len(POSITIVE_PHRASES), len(VOICES), len(rates))
        log.info("Generating negative TTS clips (%d phrases × %d voices)…",
                 len(NEGATIVE_PHRASES), len(VOICES))

    pos_tasks = [
        _tts_to_wav(phrase, voice, rate, _cache("pos", phrase, voice, rate))
        for phrase in POSITIVE_PHRASES
        for voice in VOICES
        for rate in rates
    ]
    neg_tasks = [
        _tts_to_wav(phrase, voice, "+0%", _cache("neg", phrase, voice, "+0%"))
        for phrase in NEGATIVE_PHRASES
        for voice in VOICES
    ]

    pos_results, neg_results = await asyncio.gather(
        asyncio.gather(*pos_tasks),
        asyncio.gather(*neg_tasks),
    )

    pos = [w for w in pos_results if w]
    neg = [w for w in neg_results if w]
    log.info("Loaded: %d positive, %d negative clips", len(pos), len(neg))
    return pos, neg


# ── Embedding Extraction ──────────────────────────────────────────────────────

def _wav_to_int16(wav_bytes: bytes) -> np.ndarray:
    with wave.open(io.BytesIO(wav_bytes)) as wf:
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16)


def _add_noise(audio: np.ndarray, snr_db: float) -> np.ndarray:
    """Add white noise at given SNR."""
    signal_power = np.mean(audio.astype(np.float32) ** 2)
    if signal_power < 1e-6:
        return audio
    noise_power = signal_power / (10 ** (snr_db / 10))
    noise = np.random.normal(0, np.sqrt(noise_power), len(audio)).astype(np.float32)
    return np.clip(audio.astype(np.float32) + noise, -32768, 32767).astype(np.int16)


def extract_embeddings(oww_model, wav_bytes: bytes, augment: bool = False) -> np.ndarray | None:
    """Process one WAV clip through OWW → (N, 96) embedding array."""
    audio = _wav_to_int16(wav_bytes)

    # Pad so we get at least WINDOW_SIZE embeddings
    min_samples = (WINDOW_SIZE + 4) * 1280
    if len(audio) < min_samples:
        pad = min_samples - len(audio)
        audio = np.pad(audio, (pad // 2, pad - pad // 2))

    if augment:
        # Random additive noise (15–30 dB SNR — light noise)
        snr = random.uniform(15, 30)
        audio = _add_noise(audio, snr)

    oww_model.reset()
    oww_model.predict(audio)

    embs = oww_model.preprocessor.feature_buffer.copy()  # (N, 96)
    if embs.shape[0] < WINDOW_SIZE:
        return None
    return embs.astype(np.float32)


def extract_windows(embs: np.ndarray, label: int) -> list[tuple[np.ndarray, int]]:
    """Slide WINDOW_SIZE window over (N, 96) → list of ((16, 96), label)."""
    out = []
    n = embs.shape[0]
    for start in range(0, n - WINDOW_SIZE + 1, WINDOW_STRIDE):
        out.append((embs[start : start + WINDOW_SIZE], label))
    return out


def build_dataset(
    oww_model,
    pos_wavs: list[bytes],
    neg_wavs: list[bytes],
) -> tuple[np.ndarray, np.ndarray]:
    """Extract embeddings from all clips and build (X, y) arrays."""
    examples: list[tuple[np.ndarray, int]] = []

    log.info("Extracting embeddings from %d positive clips…", len(pos_wavs))
    for i, wav in enumerate(pos_wavs):
        # Base + 2 augmented versions per clip
        for aug in [False, True, True]:
            embs = extract_embeddings(oww_model, wav, augment=aug)
            if embs is not None:
                examples.extend(extract_windows(embs, 1))
        if (i + 1) % 50 == 0:
            log.info("  processed %d/%d positive clips", i + 1, len(pos_wavs))

    # Add silence clips so the model learns to reject silence / background noise
    silence_wavs = [_silence_wav(d) for d in [500, 1000, 1500, 2000, 3000] * 6]
    all_neg = list(neg_wavs) + silence_wavs

    log.info("Extracting embeddings from %d negative clips (incl. %d silence)…",
             len(all_neg), len(silence_wavs))
    for i, wav in enumerate(all_neg):
        embs = extract_embeddings(oww_model, wav, augment=False)
        if embs is not None:
            examples.extend(extract_windows(embs, 0))
        if (i + 1) % 50 == 0:
            log.info("  processed %d/%d negative clips", i + 1, len(all_neg))

    random.shuffle(examples)
    X = np.stack([e[0] for e in examples])   # (N, 16, 96)
    y = np.array([e[1] for e in examples])   # (N,)

    n_pos = y.sum()
    n_neg = (y == 0).sum()
    log.info("Dataset: %d total | %d positive | %d negative", len(y), n_pos, n_neg)
    return X, y


# ── Training ──────────────────────────────────────────────────────────────────

def train(X: np.ndarray, y: np.ndarray) -> tuple[LogisticRegression, StandardScaler]:
    X_flat = X.reshape(len(X), -1)   # (N, 1536)

    scaler = StandardScaler()
    X_sc = scaler.fit_transform(X_flat)

    log.info("Training LogisticRegression on %d examples (1536-dim)…", len(X_flat))
    clf = LogisticRegression(C=2.0, max_iter=2000, class_weight="balanced", random_state=42)
    clf.fit(X_sc, y)

    preds = clf.predict(X_sc)
    log.info("\n%s", classification_report(y, preds, target_names=["negative", "hey_speed"]))

    train_score = clf.score(X_sc, y)
    log.info("Training accuracy: %.1f%%", train_score * 100)
    return clf, scaler


# ── ONNX Export ───────────────────────────────────────────────────────────────

def export_onnx(
    clf: LogisticRegression,
    scaler: StandardScaler,
    output_path: Path,
) -> None:
    """Build OWW-compatible ONNX: input(1,16,96) → Reshape → Scale → MatMul → Sigmoid → output(1,1)."""

    coef = clf.coef_.T.astype(np.float32)              # (1536, 1)
    bias = clf.intercept_.reshape(1, 1).astype(np.float32)  # (1, 1)
    sc_mean = scaler.mean_.reshape(1, -1).astype(np.float32)    # (1, 1536)
    sc_scale = scaler.scale_.reshape(1, -1).astype(np.float32)  # (1, 1536)

    nodes = [
        oh.make_node("Reshape",  ["input",   "flat_shape"],  ["flat"]),
        oh.make_node("Sub",      ["flat",    "sc_mean"],     ["centered"]),
        oh.make_node("Div",      ["centered","sc_scale"],    ["scaled"]),
        oh.make_node("MatMul",   ["scaled",  "coef"],        ["logit"]),
        oh.make_node("Add",      ["logit",   "bias"],        ["logit_b"]),
        oh.make_node("Sigmoid",  ["logit_b"],                ["output"]),
    ]

    initializers = [
        onh.from_array(np.array([1, 1536], dtype=np.int64), name="flat_shape"),
        onh.from_array(sc_mean,  name="sc_mean"),
        onh.from_array(sc_scale, name="sc_scale"),
        onh.from_array(coef,     name="coef"),
        onh.from_array(bias,     name="bias"),
    ]

    graph = oh.make_graph(
        nodes,
        "hey_speed",
        [oh.make_tensor_value_info("input",  onnx.TensorProto.FLOAT, [1, 16, 96])],
        [oh.make_tensor_value_info("output", onnx.TensorProto.FLOAT, [1, 1])],
        initializers,
    )

    model_proto = oh.make_model(graph, opset_imports=[oh.make_opsetid("", 13)])
    model_proto.ir_version = 7  # max supported by most onnxruntime versions
    model_proto.doc_string = "Hey Speed custom wake word — trained with train_hey_speed.py"
    onnx.checker.check_model(model_proto)
    onnx.save(model_proto, str(output_path))
    log.info("Saved: %s (%.1f KB)", output_path, output_path.stat().st_size / 1024)


# ── Verification ──────────────────────────────────────────────────────────────

async def verify(output_path: Path) -> None:
    """Quick sanity-check: hey_speed should score higher than silence."""
    log.info("\n── Verification ─────────────────────────────────────")
    from openwakeword.model import Model as OWWModel
    import onnxruntime as rt

    # Load our model directly for frame-by-frame max tracking
    sess = rt.InferenceSession(str(output_path))
    input_name = sess.get_inputs()[0].name
    output_name = sess.get_outputs()[0].name

    # Load OWW just for embedding extraction
    oww_emb = OWWModel(wakeword_models=[], inference_framework="onnx")

    def max_score(audio: np.ndarray) -> float:
        oww_emb.reset()
        oww_emb.predict(audio)
        embs = oww_emb.preprocessor.feature_buffer.copy()
        best = 0.0
        for start in range(0, embs.shape[0] - WINDOW_SIZE + 1, 1):
            window = embs[start : start + WINDOW_SIZE].reshape(1, WINDOW_SIZE, 96).astype(np.float32)
            score = float(sess.run([output_name], {input_name: window})[0][0][0])
            best = max(best, score)
        return best

    # Silence → should be ~0
    silence = np.zeros(32000, dtype=np.int16)
    log.info("Silence score    : %.4f (expect ~0.0)", max_score(silence))

    # "Hey Speed" TTS → should be >0.3
    wav = await _tts_to_wav("hey speed", "en-IN-NeerjaNeural", "+0%", TEMP_DIR / "verify_hey_speed.wav")
    if wav:
        audio = _wav_to_int16(wav)
        min_s = (WINDOW_SIZE + 4) * 1280
        if len(audio) < min_s:
            audio = np.pad(audio, (0, min_s - len(audio)))  # pad AFTER speech
        log.info("'Hey Speed' score: %.4f (expect >0.3)", max_score(audio))

    # OWW integration check
    oww_full = OWWModel(wakeword_models=[str(output_path)], inference_framework="onnx")
    result = oww_full.predict(np.zeros(32000, dtype=np.int16))
    log.info("OWW result keys  : %s", list(result.keys()))

    log.info("\n✅ Model ready — add to .env:")
    log.info("   OWW_MODEL_PATH=%s", output_path.resolve())


# ── Main ──────────────────────────────────────────────────────────────────────

async def main() -> None:
    log.info("══ Hey Speed Wake Word Trainer ══════════════════════")
    log.info("Output: %s", OUTPUT_PATH)

    # Check deps
    missing = []
    for pkg in ["edge_tts", "pydub", "sklearn", "onnx", "onnxruntime", "openwakeword", "numpy"]:
        try:
            __import__(pkg)
        except ImportError:
            missing.append(pkg)
    if missing:
        log.error("Missing packages: pip install %s", " ".join(missing))
        sys.exit(1)

    from openwakeword.model import Model as OWWModel
    import openwakeword.utils
    openwakeword.utils.download_models()

    # Load OWW (for embedding extraction only)
    log.info("Loading OWW base embedding model…")
    oww = OWWModel(wakeword_models=[], inference_framework="onnx")

    # Generate TTS clips
    pos_wavs, neg_wavs = await generate_all_clips()

    if len(pos_wavs) < 10 or len(neg_wavs) < 10:
        log.error("Too few clips generated (pos=%d, neg=%d). Check edge-tts install.", len(pos_wavs), len(neg_wavs))
        sys.exit(1)

    # Build dataset
    X, y = build_dataset(oww, pos_wavs, neg_wavs)

    # Balance: cap positives down to 3× negatives
    n_neg = int((y == 0).sum())
    n_pos_cap = n_neg * 3
    pos_idx = np.where(y == 1)[0]
    if len(pos_idx) > n_pos_cap:
        drop = np.random.choice(pos_idx, len(pos_idx) - n_pos_cap, replace=False)
        keep = np.setdiff1d(np.arange(len(y)), drop)
        X, y = X[keep], y[keep]
    log.info("Balanced dataset: %d pos + %d neg = %d total", int(y.sum()), int((y == 0).sum()), len(y))

    # Train
    clf, scaler = train(X, y)

    # Export
    export_onnx(clf, scaler, OUTPUT_PATH)

    # Verify
    await verify(OUTPUT_PATH)


if __name__ == "__main__":
    asyncio.run(main())
