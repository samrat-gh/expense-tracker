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

- **`app/`** — Next.js App Router pages. Currently: landing (`/`), auth (`/sign-in`, `/sign-up`), dashboard (`/dashboard/*`).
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
| `User` | Auth user (app is NPR-only, no currency field) |
| `Session` / `Account` / `Verification` | Better Auth internals — don't touch |
| `UserAccount` | Where money lives: `type` is `cash`, `bank`, `wallet` (eSewa/Khalti), `savings`, `investment`, or `lent` (money owed to the user; per-person balance by first tag, `owedBy` in `lib/ledger.ts`); `isDefault` flag; optional `target` (paisa) makes it a savings goal |
| `Category` | Transaction categories (expense/income) per user; optional monthly `budget` (paisa, expense only) |
| `Transaction` | `amount` (Int, stored in **paisa** = rupees × 100), `type` (Credit/Debit/Transfer), `isOneOff` (excludes from regular-spend analysis), `tags` (lowercase strings, `lib/tags.ts`). Transfer rows have `toAccountId` and no `categoryId` |
| `RecurringTransaction` | Rule (weekly/monthly/yearly) that posts a Transaction on `nextDate`. `postDueRecurring` in `lib/recurring.ts` posts due ones on page load (no cron); it takes a `userId`, so it must never be a server action |

Account balance is computed at query time (`accountBalance` in `lib/ledger.ts`): Credit adds, Debit and outgoing Transfer subtract, incoming Transfer adds — there is no stored balance field. Transfers are never income or expense; investing is a Transfer to an `investment` account. A Credit against an `expense` category is a refund (`isRefund`): it reduces expense instead of counting as income. `/api/user/export` downloads all transactions as CSV.

Dates: calendar logic (today, month ranges, display) uses Asia/Kathmandu via `lib/date.ts`. Form dates are `YYYY-MM-DD` strings stored as midnight Nepal time. AD only.

`node scripts/check-ledger.mjs` runs assertions on the ledger and date math.

MongoDB's Prisma connector has no `Decimal` type, so `amount` stays `Int` and stores paisa instead of rupees to support fractional rupees. Convert with `toPaisa`/`fromPaisa` from `lib/currency.ts`. Server actions convert at the boundary — `createTransaction` takes/returns rupees, only the raw Prisma write/read is paisa. Never expose paisa values to `app/`.

### Environment variables

```
DATABASE_URL              # MongoDB connection string
BETTER_AUTH_SECRET        # Auth secret (generate: openssl rand -base64 32)
HOST_URL                  # App URL, e.g. https://<app>.vercel.app (auth trustedOrigins; must be set in prod)
OAUTH_GOOGLE_CLIENT_ID    # Optional
OAUTH_GOOGLE_CLIENT_SECRET # Optional
GEMINI_API_KEY            # Optional; quick entry parses with Gemini (lib/actions/ai.ts), keyword fallback (lib/voice.ts) without it
```

### Linting

Biome is the linter/formatter (no ESLint). Notable enforced rules:
- `noExplicitAny` — error
- `noUnusedImports` — error
- `useSortedClasses` — error (Tailwind class order)
- `useConst` — error
- Accessibility rules are warnings, not errors
