# Technical Stack: Project Jarvis (Zero‑Cost Edition)

**Goal:** Use only completely free services and open‑source libraries to achieve ₹0 operational cost.

---

## 1. Client (Frontend)
| Component | Technology | Rationale |
|-----------|------------|-----------|
| **Framework** | React (Vite) + TypeScript | Fast development, reusable components. |
| **Desktop Wrapper** | Electron | For Windows/macOS native tray apps. |
| **Mobile Wrapper** | Capacitor | iOS/Android from same codebase. |
| **Wake‑Word** | Porcupine (Picovoice) | Free tier allows 2 custom wake words; runs 100% offline. |
| **STT (Client)** | Web Speech API (fallback) | Free, built‑into browsers; used only if server‑side Whisper fails. |
| **TTS (Client)** | Web Speech API (fallback) | For offline or low‑quality backup. |
| **Networking** | Native WebSocket API | Persistent connection to backend. |
| **State Management** | Zustand | Lightweight session/context handling. |

---

## 2. Backend (Orchestrator)
| Component | Technology | Version | Rationale |
|-----------|------------|---------|-----------|
| **Runtime** | Python 3.11+ | Extensive AI/ML library support. |
| **API Framework** | FastAPI | Async WebSocket support, automatic OpenAPI docs. |
| **STT (Server)** | `faster‑whisper` (base model) | Runs on CPU, ~1GB RAM, accurate for Indian accents – entirely free. |
| **LLM** | Groq (llama‑3.1‑70b‑versatile) | Free tier: 30 req/min, 14,400 req/day – enough for founders. |
| **Tool/Functions** | Groq’s native function‑calling | Uses JSON schema to call CRM APIs. |
| **TTS (Server)** | `edge‑tts` (Microsoft Edge) | No API key, unlimited, natural voices (en‑IN‑NeerjaNeural). |
| **CRM API Client** | `httpx` (async) | For calling your CRM endpoints. |
| **Session Cache** | Redis (optional) | For persisting conversation history; can use in‑memory dict for V1. |
| **Authentication** | `python‑jose` (JWT) | Proxy and refresh JWT tokens securely. |
| **Environment** | `.env` + `python‑dotenv` | Manage API keys and secrets. |

---

## 3. Infrastructure
| Component | Technology | Cost |
|-----------|------------|------|
| **Hosting** | Any VPS (e.g., DigitalOcean, AWS EC2 t2.micro) | ~₹500/month (optional – can run on a local machine initially). |
| **Container** | Docker + Docker Compose | For easy deployment. |
| **CI/CD** | GitHub Actions | Free. |
| **Monitoring** | Sentry (free tier) | For error logging. |

---

## 4. External Services (All Free)
| Service | Purpose | Limits |
|---------|---------|--------|
| **Groq** | LLM inference | 30 req/min, 14,400 req/day free. |
| **Microsoft Edge TTS** | Text‑to‑Speech | No rate limits (public endpoints). |
| **Picovoice Porcupine** | Wake Word | Free for up to 2 custom wake words. |
| **Your CRM API** | Data source | Already paid for; no extra cost. |