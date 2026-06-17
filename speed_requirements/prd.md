# Product Requirements Document: Project Jarvis (Zero‑Cost Edition)

**Version:** 2.0  
**Date:** June 17, 2026  
**Product Owner:** Founders Team  
**Target Platform:** Web (Chrome/Edge), Electron Desktop, Capacitor Mobile  

---

## 1. Executive Summary
Project Jarvis is a **voice‑activated AGI assistant** for our Real Estate CRM.  
It allows founders and power users to query and update CRM data using natural speech.  
**This version must cost ₹0 to operate**, relying entirely on free/open‑source services.

## 2. Vision
Make CRM interaction as simple as talking – and do it without any recurring API costs.

## 3. Core Functional Requirements
- **Wake‑Word Detection:** Always‑on listening for a custom phrase (e.g., "Hey CRM") – must work offline on the client.
- **Speech‑to‑Text (STT):** Convert spoken commands to text. Must be accurate for Indian‑English accents.
- **LLM Orchestration:** Understand intent, decide which CRM API to call, and generate natural responses. Must maintain conversation context.
- **CRM Actions (Tools):** At minimum support:
  - Fetch leads (filter by status, date)
  - Fetch pending/completed tasks
  - Create a site visit
  - Get project/unit inventory (future)
  - Generate sales reports (future)
- **Text‑to‑Speech (TTS):** Respond with natural, human‑like voice. Must support streaming (start speaking before the full response is generated).
- **Security:** All API keys/JWT tokens stored only on the backend; client communicates via secure WebSockets.

## 4. Non‑Functional Requirements
- **Latency:** From wake word to first audio response < 1 second.
- **Cost:** ₹0 per month (no usage‑based API fees).
- **Scalability:** Support up to 10 concurrent users (founders).
- **Offline Capability:** Wake word works offline; STT/LLM/TTS require internet (but use free services).

## 5. Success Metrics
- 90% command success rate.
- Reduction in time spent retrieving reports from 3 minutes to < 30 seconds.
- Daily active usage among all founders.

## 6. Out of Scope (V1)
- Multi‑language support (Hinglish/Tamil) – V2.
- Proactive notifications (interrupting user) – V2.
- Voice cloning – V2.