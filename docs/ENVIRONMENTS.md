# Environments: Dev vs Production

This project uses two separate deploy targets:

- Frontend (`mandaly-insureflow`) on Vercel
- Backend (`assurevo-backend`) on a backend host

## Dev Environment

- Frontend URL: `https://assurevo-dev.vercel.app`
- Backend URL: `https://<dev-backend-domain>/api`
- Supabase project: use dedicated dev project/keys

### Frontend (Vercel project: dev)

Set:

- `VITE_API_URL=https://<dev-backend-domain>/api`
- `VITE_SUPABASE_URL=<dev-supabase-url>`
- `VITE_SUPABASE_PUBLISHABLE_KEY=<dev-anon-key>`
- `VITE_AUTH_REDIRECT_BASE_URL=https://assurevo-dev.vercel.app`

#### Signup / email verification (must match Supabase allowlist)

If verification emails link to `redirect_to=https://app.assurevo.fr` instead of `https://assurevo-dev.vercel.app`, Supabase rejected the `emailRedirectTo` from the app because it was not on the **Redirect URLs** allowlist, and fell back to **Site URL**.

**Required — Supabase Dashboard** (project → Authentication → URL Configuration):

1. Under **Redirect URLs**, add: `https://assurevo-dev.vercel.app/**`
2. Keep production entries (e.g. `https://app.assurevo.fr/**`) and local (`http://localhost:8080/**`) as needed.
3. You do not need to change **Site URL** to dev; keep production as Site URL if that is your primary app URL.

**Recommended — Vercel** (dev frontend project → Settings → Environment Variables):

- `VITE_AUTH_REDIRECT_BASE_URL` = `https://assurevo-dev.vercel.app` (no trailing slash)  
  Ensures `getAuthRedirectBaseUrl()` in `mandaly-insureflow/src/lib/authRedirectBase.ts` matches the allowlist even if `window.location.origin` differs (e.g. preview URLs).

After changing Supabase or env vars, **redeploy** the dev frontend and send a **new** confirmation email (old emails keep the old `redirect_to`).

### Backend (dev host)

Set:

- `SUPABASE_URL=<dev-supabase-url>`
- `SUPABASE_ANON_KEY=<dev-anon-key>`
- `SUPABASE_SERVICE_ROLE_KEY=<dev-service-role-key>`
- `FRONTEND_URL=https://assurevo-dev.vercel.app`
- All other secrets (`OPENAI_*`, `STRIPE_*`, `DOCUSEAL_*`, `GOOGLE_*`, etc.) with dev values

## Production Environment

Use separate production keys and domains in the same variables.

## Subscription paywall (`SubscriptionGate`)

- **`npm run dev`:** `import.meta.env.DEV` is `true`, so the subscription gate is **bypassed** (matches local onboarding without Stripe).
- **`vite build` (Vercel):** `DEV` is `false`. Without extra config, new users see the subscriber paywall.
- **Dev deployment `https://assurevo-dev.vercel.app`:** the app bypasses the gate when the hostname is `assurevo-dev.vercel.app` (see `SubscriptionGate.tsx`).
- **Other preview URLs:** set `VITE_BYPASS_SUBSCRIPTION=true` in that Vercel environment so behaviour matches local dev.

## Backend-only API policy

- Frontend API calls must go through `VITE_API_URL` (backend).
- Do not call Supabase Edge Functions directly from frontend runtime.

## Current status in codebase

- No direct frontend calls to Supabase Edge Functions were found.
- AI chat now uses backend base URL from `VITE_API_URL`, not a relative `/api` path.
