# STH-CRM (Web Edition)

AI-powered sales CRM for **Sri Tirumala Housing** — Indian real estate. Web + backend, self-contained for local development. Built by The Bot Company.

> This folder is the **web-only review copy** — the Next.js frontend plus the Spring Boot backend it talks to. The full project (mobile Flutter app, infra, deploy pipeline) lives at <https://github.com/sritharun242004/real-estate-GPT>.

---

## What's in here

```
sth-crm-web/
├── docker-compose.yml      # postgres + redis + rabbitmq + backend (4 services)
├── frontend/               # Next.js 16 + React 19 + TS + Tailwind 4
│   ├── src/                # app router pages, components, lib, hooks
│   ├── package.json
│   └── .env.example
├── backend/                # Spring Boot 3.4 + Java 21
│   ├── src/                # 25 modules: auth, leads, calls, AI, etc.
│   ├── pom.xml
│   ├── Dockerfile          # multi-stage Maven → 21-jre
│   └── .env.example
└── docs/                   # five reference docs (read these first)
    ├── ABOUT.md
    ├── API.md
    ├── ARCHITECTURE.md
    ├── DATA_MODEL.md
    └── CONVENTIONS.md
```

---

## 📚 Read first

Five reference docs in `docs/`. Pick whichever matches what you need:

| Doc | What's in it |
|---|---|
| **[docs/ABOUT.md](./docs/ABOUT.md)** | What STH-CRM is, who uses it, problem solved, 28 modules across 5 phases, current production state |
| **[docs/API.md](./docs/API.md)** | 193 backend endpoints, auth flow (JWT + refresh), response shapes, full controller index |
| **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** | System architecture, request lifecycle, async work via RabbitMQ, why each piece exists |
| **[docs/DATA_MODEL.md](./docs/DATA_MODEL.md)** | Core entities, lead lifecycle, RBAC roles, multi-tenancy + RLS, conventions |
| **[docs/CONVENTIONS.md](./docs/CONVENTIONS.md)** | Frontend coding conventions — file layout, naming, TanStack Query patterns, forms |

**Live API Swagger** (interactive): <https://app.sritirumalahousing.co.in/swagger-ui/index.html>

---

## Quick start (≈ 5 minutes — Docker route, recommended)

You need **Docker Desktop** running, plus **Node 22+** for the frontend dev server.

```bash
# 1. Bring up backend + postgres + redis + rabbitmq (one command)
docker compose up -d

# 2. Wait ~60 seconds for first-time backend boot (Flyway runs 49 migrations
#    + seeds 30 demo leads on first start). Tail the logs to see when it's up:
docker compose logs -f backend
#    Look for: "Started SthCrmApplication in N.NN seconds"
#    Then Ctrl-C out of the logs.

# 3. Run the frontend
cd frontend
cp .env.example .env.local        # defaults to http://localhost:8080
npm ci --legacy-peer-deps
npm run dev
# → http://localhost:3000
```

`--legacy-peer-deps` is intentional: `@sentry/nextjs` has peer-dep declarations npm 10's strict resolver refuses.

### Login

The seed migration (`V22__seed_admin_user.sql`) creates these test logins:

| Email | Password | Role |
|---|---|---|
| `admin@sth.in` | `admin123` | Super Admin (see all 30 demo leads) |
| `manager@sth.in` | `manager123` | Sales Manager |
| `exec@sth.in` | `exec123` | Sales Executive |

Phone-number + password login also works — see `V45__seed_real_users.sql` for the real team's onboarded phones.

### What you'll see

- 30 demo leads (LEAD-2026-00001 .. 00030)
- 2 demo projects with 2 towers and 4 units
- 15 demo call logs, 10 demo tasks, 6 demo site visits
- 5 demo channel partners

This is the V24/V25 seed data — purely for poking around. Don't share screenshots externally.

---

## Quick start (alternative — native backend, faster reload)

If you're actively editing backend Java code and want IntelliJ's hot-reload:

```bash
# 1. Sidecars only (postgres + redis + rabbitmq)
docker compose up -d postgres redis rabbitmq

# 2. Backend natively
cd backend
cp .env.example .env              # defaults are correct for native-on-sidecars
mvn spring-boot:run
# → http://localhost:8080

# 3. Frontend (same as above)
cd ../frontend
cp .env.example .env.local
npm ci --legacy-peer-deps
npm run dev
```

Requires **Java 21** + **Maven 3.9+** installed locally.

---

## Common URLs once running

| URL | What |
|---|---|
| http://localhost:3000 | Frontend (Next.js) |
| http://localhost:8080/api/v1/ | Backend REST API |
| http://localhost:8080/swagger-ui/index.html | Interactive Swagger for all 193 endpoints |
| http://localhost:8080/actuator/health | Backend health check |
| http://localhost:15672 | RabbitMQ management UI (sthcrm / sthcrm_dev) |
| `psql -h localhost -U sthcrm sthcrm` (pw `sthcrm_dev`) | Direct DB access |

---

## Frontend tests + lint

```bash
cd frontend
npm test                 # Vitest one-shot (auth-store, UI primitives, etc.)
npm run test:watch       # watch mode
npx tsc --noEmit         # type check
npm run lint             # eslint
```

## Backend tests

```bash
cd backend
mvn test                 # uses Testcontainers — needs Docker running
```

---

## Switching to REAL providers (Anthropic, Exotel, WhatsApp, etc.)

Everything ships in **mock mode** so nothing dials phones, sends WhatsApp, or charges API credits. If you want to wire in real providers locally:

1. Get the API key (ask Tharun for an Anthropic/OpenAI key with low budget for testing)
2. Edit `backend/.env` (native run) OR add to docker-compose.yml's `environment:` block
3. Flip the matching `*_PROVIDER` value from `mock` → real name (`anthropic`, `exotel`, etc.)
4. Restart the backend

See `backend/.env.example` for the full list of provider switches.

---

## Common gotchas

| Symptom | Fix |
|---|---|
| Backend fails to start, `JdbcConnectionDetails not found` | Already fixed in this codebase (see commit `8c1b83d`) — make sure you pulled the latest. |
| Frontend `npm ci` fails with peer dep error | Use `npm ci --legacy-peer-deps` (sentry peer dep issue). |
| `Connection refused` from frontend | Backend isn't up yet — `docker compose logs backend` to see why. First boot can take 60 s. |
| Flyway migration error on second run | Volumes persist — `docker compose down -v` wipes them (DANGER: loses all data). |
| Login returns 401 | Make sure the seed migrations ran. Look for `V22__seed_admin_user.sql` in backend logs. |

---

## Help

Ping Tharun for credentials, a real LLM key, or anything unclear. The full project memory + per-module specs are in the GitHub repo's `CLAUDE.md`.
