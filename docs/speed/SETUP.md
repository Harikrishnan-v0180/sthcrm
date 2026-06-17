# Speed AI — Setup Guide

Works on **macOS, Linux, and Windows**. Pick your platform in each step.

---

## Prerequisites

| Requirement  | macOS                       | Linux                                            | Windows                        |
| ------------ | --------------------------- | ------------------------------------------------ | ------------------------------ |
| Python 3.10+ | Homebrew or python.org      | `apt` / `dnf` / `pacman`                         | python.org installer           |
| Ollama       | https://ollama.com/download | `curl -fsSL https://ollama.com/install.sh \| sh` | https://ollama.com/download    |
| PortAudio    | `brew install portaudio`    | `sudo apt install portaudio19-dev`               | bundled in `sounddevice` wheel |
| Microphone   | Built-in or USB             | Any ALSA/PulseAudio/PipeWire device              | Any mic Windows recognises     |

---

## Step 1 — Install Ollama and pull the model

### macOS

```bash
brew install ollama
ollama pull llama3.1:8b   # or: ollama pull qwen2.5:3b  (~2 GB, better tool calling)
ollama serve              # starts at localhost:11434 (skip if already running)
```

### Linux

```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull llama3.1:8b
ollama serve
```

### Windows (PowerShell)

```powershell
# Download and run the installer from https://ollama.com/download
# Then in a new PowerShell window:
ollama pull llama3.1:8b
ollama serve
```

Verify it's running — on all platforms:

```bash
curl http://localhost:11434/v1/models
# Should return a JSON list with your model
```

---

## Step 2 — Install PortAudio system dependency

`sounddevice` wraps PortAudio. You must install it at the OS level first.

### macOS

```bash
brew install portaudio
```

### Ubuntu / Debian

```bash
sudo apt update && sudo apt install -y portaudio19-dev python3-dev
```

### Fedora / RHEL / CentOS

```bash
sudo dnf install portaudio-devel python3-devel
```

### Arch Linux

```bash
sudo pacman -S portaudio
```

### Windows

No action needed — the `sounddevice` pip wheel bundles PortAudio binaries for Windows.

---

## Step 3 — Python virtual environment

### macOS / Linux

```bash
cd /path/to/sth-crm-web/speed_ai

# Use Python 3.10+ — check with: python3 --version
python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

### Windows (PowerShell)

```powershell
cd C:\path\to\sth-crm-web\speed_ai

# Use Python 3.10+ — check with: python --version
python -m venv .venv
.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

> If PowerShell blocks script execution:
> `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`

---

## Step 4 — Grant microphone permission

This is the #1 reason wake word detection silently fails.

### macOS

```
System Settings → Privacy & Security → Microphone
→ Enable for Terminal (or iTerm2 / VS Code / whatever terminal you use)
Restart Terminal completely after granting.
```

### Linux

```bash
# Add yourself to the audio group
sudo usermod -aG audio $USER
# Log out and back in, then verify
groups | grep audio

# If using PulseAudio — confirm it's running
pactl info | grep "Server Name"

# If using PipeWire
pipewire --version
```

### Windows

```
Settings → Privacy & Security → Microphone
→ Microphone access → On
→ Allow apps to access your microphone → On
→ Allow desktop apps to access your microphone → On
```

---

## Step 5 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and set the two values for your setup:

```bash
# Point at your running backend
CRM_API_URL=http://localhost:8080/api/v1

# Use whichever model you pulled
LOCAL_LLM_MODEL=llama3.1:8b

# Match the Next.js dev server origin
ALLOWED_ORIGIN=http://localhost:3000
```

Everything else in `.env.example` already has working defaults.

---

## Step 6 — Run the sidecar

### macOS / Linux

```bash
source .venv/bin/activate
python speed_ai_server.py
```

### Windows (PowerShell)

```powershell
.venv\Scripts\Activate.ps1
python speed_ai_server.py
```

**Expected output on first run** (models download once, ~200 MB total):

```
Checking microphone availability...
Microphone ready: <your mic name> (platform: Darwin/Linux/Windows)
Checking Ollama connection...
Ollama reachable at http://localhost:11434/v1, model: llama3.1:8b
Loading wake word engine...
Custom model not found — falling back to pre-trained 'hey_jarvis'
Loading faster-whisper 'small.en'...
Speed AI online. Listening for 'hey_jarvis'.
Uvicorn running on http://127.0.0.1:8000
```

Verify health:

```bash
curl http://127.0.0.1:8000/health
# {"status":"ok","model":"llama3.1:8b","whisper":"small.en"}
```

---

## Step 7 — Run the CRM frontend

### macOS / Linux

```bash
cd /path/to/sth-crm-web
npm install
npm run dev
```

### Windows (PowerShell)

```powershell
cd C:\path\to\sth-crm-web
npm install
npm run dev
```

Open `http://localhost:3000`, log in as `SALES_HEAD` or `SUPER_ADMIN`.

---

## Step 8 — Test it

The wake word is **"Hey Jarvis"** (until you train the custom "Hey Speed" model).

```
"Hey Jarvis, what's my daily brief?"
"Hey Jarvis, how many leads are in negotiation?"
"Hey Jarvis, open the pipeline."
"Hey Jarvis, any overdue tasks?"
"Hey Jarvis, what is 15 percent of 60 lakhs?"
```

When you speak the wake word, the Siri-like orb rises from the bottom-center of the screen and turns blue. When Speed responds, it speaks aloud and shows the text in the card above the orb. It disappears after speaking.

---

## Custom wake word — "Hey Speed"

The default is `hey_jarvis` (pre-trained, works immediately). To use `hey_speed`:

### Record training samples (~15 min, same on all platforms)

```bash
source .venv/bin/activate        # Linux/macOS
.venv\Scripts\Activate.ps1       # Windows

python train_wake_word.py
```

Guides you through recording 30 clips of "Hey Speed". Files saved to `wake_words/training/positive/`.

### Train the model

**Option A — Google Colab (recommended, free GPU, ~10 min)**

1. https://colab.research.google.com
2. Open: `https://github.com/dscripka/openWakeWord/blob/main/notebooks/automatic_model_training.ipynb`
3. Upload your WAV files
4. Run all cells
5. Download `hey_speed.onnx` → save to `speed_ai/wake_words/hey_speed.onnx`

**Option B — Local (all platforms, ~30 min)**

```bash
pip install openwakeword[train]

python -m openwakeword.train \
  --positive_dir wake_words/training/positive/ \
  --output_dir wake_words/ \
  --model_name hey_speed \
  --n_epochs 500
```

Restart the sidecar — it auto-detects `hey_speed.onnx`.

---

## Environment variable reference

| Variable              | Default                        | Description                                      |
| --------------------- | ------------------------------ | ------------------------------------------------ |
| `CRM_API_URL`         | `http://localhost:8080/api/v1` | STH-CRM backend URL                              |
| `LOCAL_LLM_URL`       | `http://localhost:11434/v1`    | Ollama endpoint                                  |
| `LOCAL_LLM_MODEL`     | `qwen2.5:3b`                   | Ollama model                                     |
| `WHISPER_MODEL_SIZE`  | `small.en`                     | `tiny.en` / `base.en` / `small.en` / `medium.en` |
| `WAKE_WORD_THRESHOLD` | `0.5`                          | 0.0–1.0. Lower = more sensitive                  |
| `MAX_HISTORY_TURNS`   | `20`                           | Conversation turns kept in memory                |
| `SPEED_PORT`          | `8000`                         | Sidecar port                                     |
| `ALLOWED_ORIGIN`      | `http://localhost:3000`        | CRM app origin (CORS)                            |

---

## Troubleshooting

### Wake word never fires

**Step 1 — test your mic is actually live:**

macOS / Linux:

```bash
python3 -c "
import sounddevice as sd, numpy as np
print('Recording 3s — speak now...')
data = sd.rec(int(3*16000), samplerate=16000, channels=1, dtype='float32')
sd.wait()
vol = float(np.abs(data).mean())
print(f'Volume: {vol:.5f}')
print('OK — mic is live' if vol > 0.001 else 'SILENT — check mic permissions')
"
```

Windows (PowerShell):

```powershell
python -c "import sounddevice as sd, numpy as np; data = sd.rec(int(3*16000), samplerate=16000, channels=1, dtype='float32'); sd.wait(); vol = float(np.abs(data).mean()); print(f'Volume: {vol:.5f}'); print('OK' if vol > 0.001 else 'SILENT — check mic permissions')"
```

If `SILENT` → fix mic permissions (Step 4 above).

**Step 2 — lower the threshold if mic is live but not triggering:**

```bash
WAKE_WORD_THRESHOLD=0.35
```

**Step 3 — say "Hey Jarvis" clearly** (not "Hey Speed" — custom model needs training first)

---

### PortAudio error on pip install

macOS:

```bash
brew install portaudio
pip install sounddevice
```

Ubuntu/Debian:

```bash
sudo apt install portaudio19-dev python3-dev
pip install sounddevice
```

Windows: if `sounddevice` fails, try:

```powershell
pip install sounddevice --pre
```

---

### Ollama not running

```bash
# macOS / Linux
ollama serve &
ollama run llama3.1:8b

# Windows PowerShell
Start-Process ollama -ArgumentList "serve"
ollama run llama3.1:8b
```

---

### Slow responses (Intel / non-Apple Silicon)

`llama3.1:8b` on CPU takes 15–30s. Options:

1. Switch to a smaller model: `LOCAL_LLM_MODEL=qwen2.5:3b` (pull it first: `ollama pull qwen2.5:3b`)
2. If you have an NVIDIA GPU: Ollama auto-detects CUDA — no config needed
3. If you have an AMD GPU: Ollama supports ROCm on Linux

---

### Multiple WebSocket connections in dev

Normal behaviour — Next.js strict mode and hot reload cause the component to remount. The sidecar handles disconnects gracefully.

---

### Windows: "ExecutionPolicy" blocks .venv activation

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```
