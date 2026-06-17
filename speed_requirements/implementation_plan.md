# Implementation Plan: Project Jarvis

**Goal:** Build the entire system in ~2 hours using Claude Code and Antigravity.  
We will generate code for both backend and frontend based on the specifications above.

## Phase 0: Setup Environment
1. Create a new project folder: `jarvis-crm/`
2. Inside, create `backend/` and `frontend/` subfolders.
3. Initialize a Python virtual environment in `backend/`.
4. Create `requirements.txt` with all dependencies (see TECH_STACK).
5. Create `frontend/package.json` for React/Vite.

## Phase 1: Backend (Orchestrator)
### Step 1: FastAPI Server with WebSocket
- Write `main.py` with:
  - FastAPI app with CORS.
  - WebSocket endpoint `/ws/{client_id}`.
  - Connection manager for active clients.
- Test with a simple echo server.

### Step 2: Integrate STT (faster‑whisper)
- Load the `base` model on startup.
- Create an endpoint `/stt` that accepts audio (base64) and returns text.
- Or, if using client‑side STT, skip this step (for V1 we use Web Speech API on client).

### Step 3: Integrate Groq LLM
- Add your Groq API key to `.env`.
- Define the `tools` array (from API_INTEGRATION_SPEC).
- Write the logic to call Groq with function‑calling.
- Implement the `call_crm_api` function that routes to the actual CRM endpoints.

### Step 4: Integrate TTS (edge‑tts)
- Write a helper `stream_tts(websocket, text)` that streams audio chunks.
- Use `edge_tts.Communicate` and iterate over the stream.

### Step 5: Session Management
- Store conversation history per `client_id` in a dictionary.
- Limit to last 6 turns to save tokens.

### Step 6: Error Handling & Logging
- Add try/except for all API calls.
- Log errors with Sentry (optional).

## Phase 2: Frontend (Client)
### Step 1: Simple HTML/JS Prototype (for testing)
- Use the provided `index.html` with WebSocket and Web Speech API.
- Test the full flow locally.

### Step 2: Build React App (if needed)
- Use Vite to scaffold a React app.
- Add Zustand for state.
- Implement a button to start/stop listening (for testing).
- Implement Porcupine wake‑word (see separate integration guide).

### Step 3: Porcupine Integration
- Go to Picovoice Console, create a custom wake word "Hey CRM".
- Download the `.ppn` file and access key.
- Use the Porcupine Web SDK to listen continuously.
- On wake word, trigger the recording and send command.

### Step 4: Connect to Backend
- Establish WebSocket connection on app load.
- Send `voice_command` messages.
- Play incoming audio chunks via Web Audio API.

## Phase 3: Testing & Deployment
### Test Scenarios
1. "Show hot leads" → should return list and speak it.
2. "What are my pending tasks?" → should list tasks.
3. "Schedule a site visit for lead 123 tomorrow" → confirm creation.
4. Follow‑up: "And for lead 456?" → should maintain context.

### Deployment
- Use Docker to containerize the backend.
- Deploy to a free/cheap VPS or run locally for demo.
- For Antigravity, simply run the backend on your local machine and open the frontend.

## Time Estimates
| Task | Time |
|------|------|
| Backend boilerplate & WebSocket | 15 min |
| Groq integration & function calling | 20 min |
| CRM API proxy | 10 min |
| edge‑tts streaming | 10 min |
| Frontend HTML prototype | 15 min |
| Porcupine integration | 20 min |
| Testing & debugging | 30 min |
| **Total** | **~2 hours** |

## Deliverables
- Backend Python code (main.py, requirements.txt, .env example)
- Frontend HTML (or React app)
- Documentation (these files)