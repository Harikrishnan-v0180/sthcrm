# STH-CRM — Web client

Next.js 16 + React 19 + TypeScript + Tailwind 4 frontend for STH-CRM, an AI-powered sales CRM for Sri Tirumala Housing (Indian real estate). The web app is the primary surface — sales managers, team leads, and the sales head all live in it. Sales executives use the Flutter mobile app for field work.

This folder is the **web client in isolation** — copied from the monorepo for review/sharing. The full project (backend, mobile, docs, deploy) is at <https://github.com/sritharun242004/real-estate-GPT>.

---

## 📚 Read first

Five reference docs in `docs/`. Pick whichever matches what you need:

| Doc | What's in it |
|---|---|
| **[docs/ABOUT.md](./docs/ABOUT.md)** | What STH-CRM is, who uses it, problem solved, 28 modules across 5 phases, current production state, anti-scope guard rails |
| **[docs/API.md](./docs/API.md)** | 193 backend endpoints, auth flow (JWT + refresh), response shapes, full controller index, link to live Swagger |
| **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** | System architecture, request lifecycle, async work via RabbitMQ, why each piece exists, deployment flow |
| **[docs/DATA_MODEL.md](./docs/DATA_MODEL.md)** | Core entities, lead lifecycle (stage transitions), RBAC roles, multi-tenancy + RLS, ID/money/phone/timestamp conventions |
| **[docs/CONVENTIONS.md](./docs/CONVENTIONS.md)** | Frontend coding conventions — file layout, naming, server-vs-client, TanStack Query patterns, forms, styling, tests |

**Live API Swagger** (interactive, try requests in-browser): <https://app.sritirumalahousing.co.in/swagger-ui/index.html>

---

## Quick start

```bash
# 1. Install deps
npm ci --legacy-peer-deps

# 2. Point at the backend (defaults to live prod — see below)
cp .env.example .env.local
# edit .env.local if you need to point elsewhere

# 3. Run dev server
npm run dev
# → http://localhost:3000
```

`--legacy-peer-deps` is intentional: `@sentry/nextjs` has peer-dep declarations npm 10's strict resolver refuses. Without the flag, install fails.

## Backend the app talks to

Default in `.env.example` is the **live production backend**:

```
NEXT_PUBLIC_API_URL=https://app.sritirumalahousing.co.in/api/v1
```

Hitting prod from a dev workstation works fine — CORS allows `localhost:3000`. You'll see real production data (real leads, real bookings). **Please don't seed test bookings into real projects** while reviewing.

If you want a local backend instead, the full project at the GitHub link above has the Spring Boot side under `backend/` with a `docker-compose.yml` for the sidecars (Postgres-on-Supabase, Redis, RabbitMQ).

## Login

You'll need credentials provisioned by an admin — ask Tharun. Phone-number + password login. Tenant code is `sth` (hardcoded for the single-tenant deployment).

## What's in this folder

```
src/
├── app/                    # Next.js 16 App Router pages
│   ├── (auth)/            # login, OTP, forgot-password, change-password
│   ├── (app)/             # post-login app: dashboard, leads, pipeline, visits,
│   │                       #   tasks, calls, whatsapp, mentor, leaderboard,
│   │                       #   reports, war-room, profile, notifications, admin
│   ├── (landing)/         # public marketing landing
│   └── layout.tsx
├── components/
│   ├── ui/                # shadcn/ui primitives (Button, Badge, Input, etc.)
│   ├── shared/            # sidebar, app shell, common widgets
│   ├── leads/, visits/, dashboard/, mentor/, whatsapp/, ...
│   └── landing/           # landing-page-specific (motion primitives, etc.)
├── lib/
│   ├── api/client.ts      # axios client with auth interceptor + token refresh
│   ├── api/types.ts       # hand-maintained TypeScript types (mirrors backend DTOs)
│   ├── store/auth-store.ts # Zustand auth state
│   └── utils.ts           # cn() + genId() helpers
└── test/setup.ts          # Vitest + jest-dom config
```

## Tech stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 16** (App Router) |
| React | **19.2** |
| TypeScript | strict mode |
| Styling | **Tailwind 4** + `tailwind-merge` + CVA for variants |
| UI primitives | **shadcn/ui** on top of `@base-ui/react` |
| Server state | **TanStack Query 5** |
| Client state | **Zustand 5** (only for auth) |
| Forms | `react-hook-form` + `zod` |
| HTTP | `axios` (+ interceptor for JWT refresh) |
| Animations | `framer-motion` 12 |
| Icons | `lucide-react` |
| Charts | `recharts` 3 |
| Toasts | `sonner` |
| Error tracking | `@sentry/nextjs` (gated on `SENTRY_DSN`) |

## Conventions

- Server Components by default. `'use client'` only when the file needs hooks, browser APIs, or interactivity.
- Tailwind classes only — no CSS modules.
- All API calls via the typed client in `lib/api/client.ts` (don't fetch from components directly).
- Component files: `kebab-case.tsx`. Component names: `PascalCase`. Hooks: `useCamelCase`.
- No `any` — use the types in `lib/api/types.ts` or write proper ones.

## Tests

Vitest + Testing Library are wired. Coverage so far: utility helpers, the auth-store, and the Button + Input + Badge UI primitives. Run with:

```bash
npm test           # one-shot
npm run test:watch # watch mode
```

## Type-check / lint

```bash
npx tsc --noEmit   # type-check
npm run lint       # eslint
```

## Build

```bash
npm run build
```

Build artifacts go to `.next/`. Production build is what gets deployed (Docker → nginx → EC2).

## Help

Anything unclear, ping Tharun. The full project memory + per-module docs are in the GitHub repo's `CLAUDE.md`.
# crm
