# STH-CRM — Frontend (Next.js)

> **Full setup → see [../README.md](../README.md).** This file is the frontend-only quick reference.

Next.js 16 + React 19 + TypeScript + Tailwind 4. The web app is the primary surface for sales managers, team leads, sales head, tele-callers, CP managers, and super admins.

---

## Layout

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

See **[../docs/CONVENTIONS.md](../docs/CONVENTIONS.md)** for the full deep dive.

## Scripts

```bash
npm run dev          # next dev → http://localhost:3000
npm run build        # production build → .next/
npm start            # serve the production build

npm test             # Vitest one-shot
npm run test:watch   # Vitest watch mode
npm run lint         # eslint
npx tsc --noEmit     # type check
```

## Notes

- Install with `npm ci --legacy-peer-deps` — `@sentry/nextjs` has peer-dep declarations npm 10's strict resolver refuses.
- Build artifacts → `.next/`. Production build is what gets deployed (Docker → nginx → EC2).
- `--legacy-peer-deps` is intentional. Without it, install fails.
