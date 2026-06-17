# Conventions

Coding patterns this frontend follows. Internalising these saves PR-review back-and-forth.

## File layout

| Path | Purpose |
|---|---|
| `src/app/(auth)/` | Public + auth pages — login, OTP, forgot/reset, change-password |
| `src/app/(app)/` | Post-login app pages, with shared layout (sidebar + topbar) |
| `src/app/(landing)/` | Public marketing landing |
| `src/components/ui/` | shadcn primitives — `Button`, `Input`, `Badge`, `Dialog`, `Tabs`, ... |
| `src/components/shared/` | App shell — `sidebar`, `topbar`, common widgets |
| `src/components/<domain>/` | Per-domain components — `leads/`, `visits/`, `dashboard/`, `mentor/`, etc. |
| `src/components/landing/` | Landing-specific (motion primitives, marquees, etc.) |
| `src/lib/api/client.ts` | Typed API client (axios + interceptors) |
| `src/lib/api/types.ts` | Hand-maintained TypeScript types matching backend DTOs |
| `src/lib/store/auth-store.ts` | Zustand auth state |
| `src/lib/utils.ts` | `cn()` + `genId()` |
| `src/hooks/` | Custom React hooks (sparingly) |
| `src/styles/globals.css` | Tailwind layer + design tokens |

## Naming

- **Component files**: `kebab-case.tsx` (e.g. `lead-card.tsx`)
- **Component names**: `PascalCase` (e.g. `LeadCard`)
- **Hooks**: `useCamelCase` (e.g. `useLeadTimeline`)
- **Types from API**: `XxxResponse` for read shapes, `CreateXxxRequest` for writes — matches backend DTO naming

## Server vs Client components

- **Server Components by default.** No `'use client'` at the top unless you need:
  - React state (`useState`, `useReducer`)
  - Effects (`useEffect`)
  - Event handlers (`onClick`, `onChange`)
  - Browser APIs (`localStorage`, `window`, IntersectionObserver)
  - TanStack Query hooks
- Mark with `'use client'` at the **top of the file**, not in nested components — the directive propagates to all imports inside that file.

The way you know whether a page is server- or client-rendered: did Next.js show `○ (Static)` or `ƒ (Dynamic)` next to it in the build output? Most of our `(app)/*` pages are static shells that hydrate client-side data.

## Data fetching

**Always TanStack Query** for server data. Never `fetch()` or `useEffect(() => { axios.get(...) })`. Pattern:

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { leadsApi } from '@/lib/api/client';

function LeadsList() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['leads', { stage: 'qualified' }],
    queryFn: () => leadsApi.list({ stage: 'qualified' }).then(r => r.data),
  });
  // ...
}
```

Query keys are arrays — first element is the resource, second is the params object (if any). Mutations invalidate the affected keys:

```tsx
const qc = useQueryClient();
const m = useMutation({
  mutationFn: (req) => leadsApi.assign(leadId, req).then(r => r.data),
  onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
});
```

## Forms

`react-hook-form` + `zod` for validation:

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  phone: z.string().min(10),
  password: z.string().min(8),
});

type FormShape = z.infer<typeof schema>;

function LoginForm() {
  const form = useForm<FormShape>({ resolver: zodResolver(schema) });
  return <form onSubmit={form.handleSubmit(onSubmit)}>...</form>;
}
```

Server validation errors (RFC 7807 Problem Details) come back in `error.response.data.detail`. The auth-store does this already; copy the pattern for new forms.

## Booleans

**Never `=== false` — always `!== true`.** This burned us hard in the past:

```ts
// ❌ wrong — undefined treated as false
if (user.mustChangePassword === false) { ... }

// ✅ right — undefined treated as truthy default
if (user.mustChangePassword !== true) { ... }
```

Backend returns either `true`, `false`, or omits the field. Frontend should treat absent as the safe default, not as false.

## Styling

- **Tailwind only.** No CSS modules, no `<style jsx>`.
- Compose conflicting classes via `cn()` from `@/lib/utils` — wraps `tailwind-merge` so consumer overrides win.
- Variants via `class-variance-authority` (CVA) — see `components/ui/button.tsx` for the pattern.
- Design tokens (color, radius, spacing) live as CSS variables in `src/styles/globals.css`. Reference via Tailwind utilities (`bg-primary`, `text-foreground`, etc.) — never hardcode hex.

## Tests

Vitest + Testing Library are wired. Test files colocate next to the source: `button.tsx` → `button.test.tsx`.

```bash
npm test           # one-shot
npm run test:watch # watch mode
```

Coverage so far is on utility helpers, the auth-store, and the `Button`/`Input`/`Badge` UI primitives. New components should add at least:
- Render + children assertions
- Each variant applies its discriminating class
- Click handlers fire
- Disabled state behaves correctly

## TypeScript discipline

- **No `any`.** Use the API types from `src/lib/api/types.ts` or write proper ones.
- No `Object` either — use `Record<string, unknown>` or a real interface.
- `unknown` for "I really don't know" payloads (e.g. raw webhook bodies before parsing).
- `tsc --noEmit` should always pass before pushing. CI catches this but local check is faster:

```bash
npx tsc --noEmit
```

## State management

| Kind of state | Where it lives |
|---|---|
| **Server state** (anything from the API) | TanStack Query cache. Never copy into useState. |
| **Auth (current user + tokens)** | Zustand `auth-store`. The one piece of cross-cutting client state. |
| **Form state** | `react-hook-form` |
| **Component-local** | `useState` |
| **Route state** (filters, tabs, search) | URL search params via Next.js `useSearchParams` — survives reload, shareable |

When in doubt, **prefer the URL** for filter/tab state. Don't put a `useState` for which tab is active when `?tab=foo` works better.

## Error handling

- Render errors → ErrorBoundary catches → Sentry captures.
- API errors → TanStack Query's `error` state → render an inline error UI + a retry button. Don't throw.
- Network errors → same handling, but show "Check your connection" vs. backend's `detail`.

The `Toaster` from `sonner` is mounted at the root — call `toast.error(message)` or `toast.success(message)` from anywhere for ephemeral notifications.

## Accessibility

- Every interactive element has a role (use semantic HTML over `<div onClick>`).
- Form inputs have labels (`<Label htmlFor=...>`).
- Buttons have an accessible name (text, or `aria-label` for icon buttons).
- Color is never the only signal — pair with text or icon.
- Modal dialogs trap focus + restore on close (the shadcn Dialog primitive does this).

## When in doubt

- Look at how an existing similar component does it — that's the convention.
- The full project memory (`CLAUDE.md`) and the PRD live in the main repo at <https://github.com/sritharun242004/real-estate-GPT>.
- Ask Tharun before introducing a new pattern (state library, validation library, etc.) — the surface area is intentionally small.
