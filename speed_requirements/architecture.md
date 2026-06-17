# System Architecture: Project Jarvis

## 1. High‑Level Data Flow
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ User │ │ Client │ │ Backend │
│ (speaks) │─────▶│ (Browser/ │─────▶│ (FastAPI) │
└─────────────┘ │ Electron) │ └─────────────┘
└─────────────┘ │
│ │
│ 1. Wake word │
│ triggers audio │
│ recording. │
│ │
│ 2. STT (Web Speech) │
│ or sends raw │
│ audio to backend │
│ for Whisper. │
│ │
│ 3. Text command │
│ sent via WS. │
│ ▼
│ ┌─────────────┐
│ │ Groq LLM │
│ │ (free tier) │
│ └─────────────┘
│ │
│ 4. Function call
│ │
│ ▼
│ ┌─────────────┐
│ │ CRM API │
│ │ (your app) │
│ └─────────────┘
│ │
│ 5. Response data
│ │
│ ▼
│ ┌─────────────┐
│ │ Groq LLM │
│ │ (format) │
│ └─────────────┘
│ │
│ 6. Text reply
│ │
│ ▼
│ ┌─────────────┐
│ │ edge-tts │
│ │ (streaming) │
│ └─────────────┘
│ │
│ 7. Audio chunks │
│ via WebSocket │
│◀────────────────────┘
│
│ 8. Play audio on
│ client.
▼
┌─────────────┐
│ User │
│ (hears) │
└─────────────┘

text

## 2. WebSocket Protocol

- **Endpoint:** `wss://backend/ws/{client_id}`
- **Client → Server (JSON):**
```json
{ "type": "voice_command", "text": "show hot leads" }
Server → Client (JSON):

json
{ "type": "audio", "data": "<base64 PCM audio chunk>" }
...
{ "type": "done" }
3. Session Management
Each client has a unique client_id (e.g., founder_raj).

Conversation history (last 6 turns) stored in memory or Redis.

The LLM uses this history to maintain context.

4. Error Handling
If the LLM fails to understand, it asks clarifying questions.

If the CRM API returns an error, the LLM translates it into a human‑friendly message.

If the TTS fails, fallback to client’s Web Speech TTS.

5. Security
All secrets (API keys, JWT) are stored in .env on the backend.

The backend acts as a proxy – never exposes tokens to the client.

WebSocket connections are secured with WSS in production.
