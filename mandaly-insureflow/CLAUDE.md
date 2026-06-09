# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Assurevo InsureFlow is a comprehensive insurance management platform built for the French insurance market. The application serves four distinct user roles with role-based access control:

- **Mandataire** (Insurance agents): Individual agents managing their own leads and contracts
- **Manager**: Team managers overseeing multiple agents
- **Cabinet** (Insurance agency): Agency administrators with full organizational oversight
- **Prospecteur**: Lead-only access — sees own leads and the Expert IA assistant only

## Tech Stack

- **Frontend**: React 18 with TypeScript (this repo — Vite SPA, no Next.js)
- **Build Tool**: Vite with SWC
- **Styling**: Tailwind CSS with shadcn/ui components
- **Routing**: React Router v6
- **State Management**: TanStack Query (React Query)
- **Backend**: NestJS (`assurevo-backend/`) — all server-side logic, auth proxy, AI, payments, signatures, DB BFF
- **Database / Auth / Storage**: Supabase (PostgreSQL + Auth + Storage) — accessed exclusively through NestJS
- **AI**: OpenAI via NestJS `ai` module
- **Payment Processing**: Stripe via NestJS `stripe` module
- **Document Signatures**: DocuSeal via NestJS `docuseal` module

## Architecture

```
Browser (mandaly-insureflow)
       │
       ├── Auth mutations (sign-in, sign-up, etc.)
       │        └─► POST /api/auth/*  ──► NestJS ──► Supabase Auth
       │
       ├── Data reads / writes (BFF)
       │        └─► POST /api/data/*  ──► NestJS ──► Supabase DB (RLS via user JWT)
       │
       ├── Features (AI, Stripe, DocuSeal, Bordereaux, Documents…)
       │        └─► POST /api/<module>/* ──► NestJS ──► external APIs / Supabase
       │
       └── Session management (token refresh, onAuthStateChange)
                └─► Supabase JS client (local only, reads stored JWT)
```

**Key separation rule**: The frontend NEVER talks to Supabase directly for data or auth mutations. All such calls go through NestJS at `VITE_API_URL`. The only remaining direct Supabase client usage is:
- Reading the locally-stored session token (to pass as `Authorization: Bearer` to NestJS)
- `onAuthStateChange` (session event listener for React Query cache invalidation)
- PKCE email verification (`exchangeCodeForSession`) — browser-only operation

## Auth Abstraction

All auth calls in the frontend go through `src/lib/auth.ts`:

```ts
// Auth mutations → NestJS backend
import { signIn, signUp, signOut, resetPasswordForEmail, updatePassword } from "@/lib/auth";

// Session readers → local Supabase client (fast, no network)
import { getUser, getSession, onAuthStateChange } from "@/lib/auth";
```

**Never** import `supabase` from `@/integrations/supabase/client` directly in component/hook files. Only `src/lib/auth.ts` and `src/integrations/supabase/client.ts` should reference the Supabase client.

## BFF (Backend-for-Frontend) Data Access

All database reads and writes go through the NestJS BFF at `/api/data/*`:

```ts
import { bff } from "@/lib/bff/client";

// Read
const { data, error } = await bff.from("contracts").select("*").eq("owner_id", userId);

// Write
const { data, error } = await bff.from("contracts").insert({ ... }).select("*").single();

// Storage
await bff.storage.from("documents").upload(path, file);
```

**Never** use `supabase.from()` for data access — always use `bff.from()`.

## Development Commands

### Frontend (this repo)

```bash
npm install
npm run dev          # http://localhost:8080, proxies /api/* → http://localhost:3001
npm run build
npm run lint
```

### NestJS Backend (`../assurevo-backend/`)

```bash
npm install
npm run start:dev    # http://localhost:3001
npm run build
npm run start:prod
```

### Database (Supabase — from `assurevo-backend/`)

```bash
supabase db pull                    # Pull schema changes from remote
supabase migration new <name>       # Create a new migration
supabase functions serve            # Serve remaining Edge Functions locally (yousign only)
```

> **Note**: The `supabase/` folder (migrations, config, remaining Edge Functions) now lives in `assurevo-backend/`. Migrations and DB schema are managed from there.

## NestJS Backend — API Modules

All routes are prefixed `/api/`. Auth is required on every route (Bearer JWT) except `@Public()` ones.

| Module | Routes | Notes |
|--------|--------|-------|
| `auth` | `/api/auth/sign-in`, `/api/auth/sign-up`, `/api/auth/sign-out`, `/api/auth/reset-password`, `/api/auth/update-password`, `/api/auth/update-user`, `/api/auth/me`, `/api/auth/refresh`, `/api/auth/verify-otp`, `/api/auth/resend`, `/api/auth/exchange-code` | All public except sign-out, update-password, update-user, me |
| `users` | `/api/users/create-team-member`, `/api/users/create-with-role`, `/api/users/update-role` | |
| `stripe` | `/api/stripe/checkout`, `/api/stripe/portal`, `/api/stripe/billing-overview`, `/api/stripe/webhook` (public) | |
| `docuseal` | `/api/docuseal/send-signature`, `/api/docuseal/create-submission`, `/api/docuseal/send-to-client`, `/api/docuseal/list-template-fields`, `/api/docuseal/test-api`, `/api/docuseal/webhook` (public), `/api/docuseal/bordereau-webhook` (public) | |
| `yousign` | `/api/yousign/send-signature`, `/api/yousign/webhook` (public) | Legacy |
| `documents` | `/api/documents/generate-devoir-conseil`, `/api/documents/send-to-company` | |
| `bordereaux` | `/api/bordereaux/generate-certified`, `/api/bordereaux/send-signature`, `/api/bordereaux/upload` | |
| `ai` | `/api/ai/chat` (SSE), `/api/ai/extract-pdf`, `/api/ai/complete` | |
| `google` | `/api/google/oauth-callback`, `/api/google/calendar-event` | |
| `data-bff` | `/api/data/select`, `/api/data/insert`, `/api/data/update`, `/api/data/remove`, `/api/data/upsert`, `/api/data/storage/upload`, `/api/data/storage/remove` | RLS-enforced via user JWT |
| `clients` | `/api/clients/:id/trust-score` | |

## Role-Based Access Control

The application uses a four-role system enforced at multiple levels:

1. **Database Level**: `user_roles` table with foreign key to auth.users
2. **Route Level**: `ProtectedRoute` component wraps routes and checks `allowedRoles`
3. **Hook Level**: `useUserRole()` hook provides role state throughout the app
4. **Data Filtering**: Custom hooks (`useFilteredUserIds`, `useFilteredProfileIds`) automatically scope queries by user role
5. **Backend Level**: NestJS `SupabaseAuthGuard` validates JWT on every request; `resolveUserScope()` in `tool-executor.ts` enforces data scope for AI queries

## Data Scoping — Critical: User ID vs Profile ID

The database has two distinct ID types that are **not interchangeable**:

- **User ID** (`auth.users.id` = `auth.uid()`): Used in `owner_id` for most operational tables
- **Profile ID** (`profiles.id`): Used in `bordereaux.owner_id`, `documents.created_by`, and membership tables

| Table | Scope Column | ID Type |
|-------|-------------|---------|
| contracts | owner_id | USER ID |
| leads | owner_id | USER ID |
| appointments | owner_id | USER ID |
| commission_lines | agent_id | USER ID |
| objectives | created_by | USER ID |
| bordereaux | owner_id | PROFILE ID |
| documents | created_by | PROFILE ID |
| profiles | id | PROFILE ID |
| teams | cabinet_id | Cabinet ID |
| insurance_products | — | Unscoped |
| insurance_companies | — | Unscoped |

Frontend hooks:
- `useFilteredUserIds` → returns auth user IDs → use for contracts, leads, appointments, commission_lines
- `useFilteredProfileIds` → returns profile IDs → use for bordereaux, documents

## Environment Variables

**Frontend** (`.env`):
```
VITE_API_URL=http://localhost:3001/api     # NestJS backend
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon key>
VITE_AUTH_REDIRECT_BASE_URL=http://localhost:8080  # optional
VITE_BYPASS_SUBSCRIPTION=false                      # optional dev override
```

**NestJS Backend** (`assurevo-backend/.env`):
```
PORT=3001
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
OPENAI_API_KEY=<key>
STRIPE_SECRET_KEY=<key>
STRIPE_WEBHOOK_SECRET=<key>
DOCUSEAL_API_KEY=<key>
YOUSIGN_API_KEY=<key>
GOOGLE_CLIENT_ID=<id>
GOOGLE_CLIENT_SECRET=<secret>
FRONTEND_URL=http://localhost:8080
```

## Frontend Structure

```
src/
├── lib/
│   ├── auth.ts                # Auth abstraction — ALL auth calls go here
│   ├── apiClient.ts           # fetch helpers for NestJS (reads token from auth.ts)
│   ├── bff/client.ts          # DB/Storage BFF over NestJS /api/data/*
│   ├── authRedirectBase.ts    # Supabase redirect base URL helper
│   ├── services/
│   │   ├── chatTransport.ts   # OpenAISSEChatTransport (AI SDK v6 adapter)
│   │   └── insuranceContext.ts # Context builder for Expert IA
│   └── validations/           # Zod schemas for forms
├── integrations/
│   └── supabase/
│       ├── client.ts          # Supabase JS client — imported ONLY by src/lib/auth.ts
│       └── types.ts           # Generated DB types
├── hooks/                     # Custom React hooks (use bff and auth.ts, never supabase directly)
├── components/                # UI components
└── pages/                     # Route components
```

## Supabase Edge Functions

Remaining Edge Functions (in `assurevo-backend/supabase/functions/`):
- `yousign-send-signature` (legacy — existing documents using Yousign)
- `yousign-webhook` (legacy)

All other Edge Functions have been removed — their functionality is handled by NestJS modules.

## Common Gotchas

1. **User ID vs Profile ID**: `auth.users.id` ≠ `profiles.id`. See data scoping section above.

2. **Both servers in dev**: The frontend proxies `/api/*` to `localhost:3001`. If NestJS is not running, ALL backend features fail.

3. **Auth abstraction**: Never import `supabase` directly in component/hook files. Use `src/lib/auth.ts` exports instead.

4. **BFF over direct Supabase**: Never use `supabase.from()` for data. Use `bff.from()` from `src/lib/bff/client.ts`.

5. **Cabinet Bypass**: Cabinet role bypasses subscription checks — maintain this when adding premium features.

6. **Role Redirects**: ProtectedRoute automatically redirects users to their role-appropriate dashboard.

7. **DB migrations in backend**: The `supabase/` folder (migrations, config) is in `assurevo-backend/`, not here.

8. **CREATE POLICY IF NOT EXISTS is invalid in PostgreSQL**: Use `DROP POLICY IF EXISTS` then `CREATE POLICY` in migrations.

## Document Signature Integration (DocuSeal)

The application uses DocuSeal for e-signatures via NestJS `docuseal` module. See `assurevo-backend/src/modules/docuseal/` for implementation.

Yousign is legacy and only used for existing documents. New documents use DocuSeal.
