# Speed AI - Personal CRM Voice Assistant

Welcome to **Speed AI**, the fully local, ultra-low latency voice assistant built exclusively for real-estate founders. Speed is designed to act exactly like Jarvis or Siri, giving you hands-free control over your CRM metrics via direct voice commands.

## Architecture & Privacy
Speed is designed with absolute privacy and zero ongoing API costs:
- **Speech-to-Text (STT)**: Uses `faster-whisper` (runs 100% locally).
- **Core Engine (LLM)**: Uses a local open-source model (e.g., Llama 3) via Ollama. No data is sent to OpenAI or Anthropic.
- **Text-to-Speech (TTS)**: Uses macOS's native high-quality speech engine (`pyttsx3`) for zero-latency spoken responses.
- **Function Calling**: Speed has "Tools" that allow it to read your pipeline numbers and execute commands in your backend automatically.

## How to Run Speed

### Prerequisites
1. You must have [Ollama](https://ollama.com/) installed on your machine.
2. In a separate terminal tab, run the local AI engine:
   ```bash
   ollama run llama3
   ```

### Starting the Assistant
1. Install the Python audio and AI dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Run the voice engine:
   ```bash
   python speed_ai.py
   ```

### Commands You Can Try
Once the terminal says `🎤 [Listening...]`, you can use natural voice commands:
* *"Hey Speed, what is my daily brief?"*
* *"Speed, tell me the exact pipeline funnel numbers."*
* *"Move all leads in the Negotiation stage into the War Room right now."*

## Repository Structure
* `speed_ai.py` - The core AI voice loop and CRM function calling logic.
* `requirements.txt` - Python dependencies.
* `AGENTS.md` - Advanced behavioral rules and prompt structures for the AI.
* `docs/` - Archived documentation and prompt ideas.
* `archived_framework/` - The original OpenClaw TypeScript framework (preserved safely for reference).
