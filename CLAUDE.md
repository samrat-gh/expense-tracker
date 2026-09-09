# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start development server
pnpm build        # Production build
pnpm lint         # Biome check (linting)
pnpm format       # Biome format with auto-fix

pnpm db:push      # Push schema to DB (dev, no migration file)
pnpm db:migrate   # Create migration (generates migration file)
pnpm db:deploy    # Deploy migrations to production
pnpm db:generate  # Regenerate Prisma client after schema changes
pnpm db:studio    # Open Prisma Studio at localhost:5555
```

## Architecture

**Transact** is a Next.js 16 + React 19 expense tracker app using the App Router.

### Key layers

- **`app/`** — Next.js App Router pages. Currently: landing (`/`), auth (`/sign-in`, `/sign-up`), user dashboard (`/user`).
- **`lib/actions/`** — All data mutations are Next.js Server Actions (`"use server"`). Each action calls `getSession()` first to verify auth before touching the DB.
- **`lib/auth.ts`** — Better Auth config (email/password + Google OAuth). Uses Prisma adapter against MongoDB.
- **`lib/auth-server.ts`** — `getSession()` / `requireAuth()` helpers for server components and server actions.
- **`lib/auth-client.ts`** — `authClient` for client-side use; exports `signIn`, `signUp`, `signOut`, `useSession`.
- **`proxy.ts`** — Next.js middleware (named `proxy`, not `middleware`). Guards all routes except `/`, `/sign-in`, `/sign-up`, and `/api/auth`. Redirects unauthenticated users to `/sign-in?callbackUrl=<path>`.
- **`prisma/schema.prisma`** — MongoDB schema. Important: `Account` is Better Auth's OAuth account model; `UserAccount` is the user's financial account (bank, savings, etc.).
- **`components/ui/`** — shadcn/ui components (Radix UI primitives + Tailwind).
- **`data/config.ts`** — Product name and metadata config (`productConfig`).
- **`hooks/useCustomAuth.ts`** — Client-side hook wrapping `useSession`.

### Data model (actual schema)

The real schema is simpler than the `prisma/README.md` describes (that doc reflects aspirational models, not the current schema):

| Model | Purpose |
|---|---|
| `User` | Auth user; has default currency `NRS` |
| `Session` / `Account` / `Verification` | Better Auth internals — don't touch |
| `UserAccount` | Financial accounts (savings, investment, etc.) with `isDefault` flag |
| `Category` | Transaction categories (expense/income) per user |
| `Transaction` | `amount` (Int, stored in **paisa** = rupees × 100), `type` (Credit/Debit), `method` (Cash/Online), `isOneOff` (excludes from regular-spend analysis) |

Account balance is computed at query time by summing Credit minus Debit transactions — there is no stored balance field.

MongoDB's Prisma connector has no `Decimal` type, so `amount` stays `Int` and stores paisa instead of rupees to support fractional rupees. Convert with `toPaisa`/`fromPaisa` from `lib/currency.ts`. Server actions convert at the boundary — `createTransaction` takes/returns rupees, only the raw Prisma write/read is paisa. Never expose paisa values to `app/`.

### Environment variables

```
DATABASE_URL              # MongoDB connection string
BETTER_AUTH_SECRET        # Auth secret (generate: openssl rand -base64 32)
NEXT_PUBLIC_HOST_URL      # App URL (http://localhost:3000 for dev)
HOST_URL                  # Same URL for server-side (used in auth trustedOrigins)
OAUTH_GOOGLE_CLIENT_ID    # Optional
OAUTH_GOOGLE_CLIENT_SECRET # Optional
```

### Linting

Biome is the linter/formatter (no ESLint). Notable enforced rules:
- `noExplicitAny` — error
- `noUnusedImports` — error
- `useSortedClasses` — error (Tailwind class order)
- `useConst` — error
- Accessibility rules are warnings, not errors
