# Likhio web staging setup checklist

This checklist is based on the current web source and observed staging checks. The Supabase staging project exists and is linked locally; hosted migrations and deployment are still blocked. Add values directly in the provider dashboard; do not paste secrets into chat or commit them.

## Observed staging status

- Supabase project `likhio` (`dzoiaqdixoukmniazaeb`) is `ACTIVE_HEALTHY` in `eu-west-2` and is the linked CLI target.
- Remote migration history is not verified. `supabase migration list --remote` currently returns `403 Missing required permission(s): database_write`; the CLI process had no `SUPABASE_ACCESS_TOKEN`, so it used the saved CLI login. No remote dry run or migration has run.
- `web/.env.local` contains a Supabase URL and publishable key, but the URL currently targets the local stack (`127.0.0.1:54321`). The key was not displayed or copied into this document.
- The supplied hosted API hostname failed DNS resolution from the development machine during this check. Hosted Auth and PostgREST requests therefore could not be verified from this machine.
- Local checks: typecheck and lint passed; Vitest passed 18 tests across 4 files; production build passed; Playwright passed 2 offline browser tests and skipped 1 LiveKit classroom test because LiveKit credentials are not configured.
- Signup, login, logout, cloud board persistence, hosted RLS, and storage policies remain unverified until the hosted project is reachable and remote migration access is available.

## Current runtime variables

| Platform / item | Dashboard location | Variable / value | Exposure | Configure it | Verification |
| --- | --- | --- | --- | --- | --- |
| Supabase project | Supabase project → **Connect**; keys in **Settings → API Keys** | `NEXT_PUBLIC_SUPABASE_URL` | Public browser config | Vercel project → **Settings → Environment Variables**, Preview environment | Deploy a preview and load sign-in; browser network calls use the staging project URL |
| Supabase API key | Supabase project → **Connect**; **Settings → API Keys → Publishable key** | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public/publishable; RLS remains the security boundary | Vercel project → **Settings → Environment Variables**, Preview environment | Sign in/up against staging and verify unauthenticated requests cannot read another user’s data |
| LiveKit Cloud | LiveKit Cloud project → project credentials/API keys | `LIVEKIT_URL` | Server-only WebSocket URL | Vercel project → **Settings → Environment Variables**, Preview environment | `/api/classrooms` returns a room/token and two browsers connect to the expected staging room |
| LiveKit Cloud | Same project credentials/API keys page | `LIVEKIT_API_KEY` | Server-only | Vercel project → **Settings → Environment Variables**, Preview environment | Host room creation and authorized host management work in the browser; never inspect or print the secret in logs |
| LiveKit Cloud | Same project credentials/API keys page | `LIVEKIT_API_SECRET` | **Secret, server-only** | Vercel project → **Settings → Environment Variables**; mark sensitive if offered | Host/guest token issuance succeeds; verify no secret appears in browser bundles, responses, logs, or Git |
| Supabase CLI | Project ref appears in `https://supabase.com/dashboard/project/<project-ref>` | CLI link target only; not a runtime env var | Not applicable | Local terminal after signing in to Supabase CLI | `supabase projects list` shows the selected staging ref before any migration command |

Keep `NEXT_PUBLIC_*` values scoped to Preview until the staging deployment works. Do not populate Production values as part of this milestone.

## Provider setup sequence

### 1. Supabase staging

1. Create/select a **staging-only** Supabase project. Note its project ref and region; do not use a production database.
2. From **Connect** or **Settings → API Keys**, set the project URL and publishable key in the Vercel Preview environment using the exact variable names above.
3. In **Authentication → URL Configuration**, allow the exact Preview callback URL ending in `/auth/callback`. Likhio uses this callback for signup confirmation, Google OAuth, and password recovery, passing the final route in a `next` query. For local browser checks before Vercel exists, also allow `http://localhost:3000/auth/callback`; remove it before any production release if it is not needed. Set the Site URL to the HTTPS Preview origin once available. Avoid broad wildcard redirects.
4. Review **Authentication → Providers → Google** only after the Vercel staging URL exists. Put the client ID/secret in Supabase’s provider form. In Google Cloud Console → **Google Auth Platform / Clients**, allow the callback URL shown by Supabase. These are provider dashboard fields, not current Likhio runtime environment variables.
5. Email/password signup and email confirmation are enabled in the application. Hosted Supabase's default mail sender is restricted to organization team addresses and currently allows only 2 emails/hour per project on every plan; it is best-effort. For staging tests, use an authorized team address or configure an approved custom SMTP provider in Supabase **Authentication → Emails → SMTP Settings**. Do not disable email confirmation as a test workaround. A custom provider may have its own charges; this checklist does not authorize a purchase or upgrade.
6. Review migrations before applying them. Link the CLI to the confirmed ref, inspect `supabase db push --dry-run`, then apply migrations with `supabase db push`. Never run `db reset` against hosted staging.
7. Migrations create private `avatars`, `board-assets`, and `board-thumbnails` buckets with RLS policies. Verify **Storage → Policies** after migration, then test owner/editor/viewer access and cross-user denial with two separate accounts.

### 2. LiveKit Cloud

1. Create/select the staging project in LiveKit Cloud and choose a region suitable for the test devices. Check the project’s current quotas/pricing before creating it; this checklist does not authorize a paid upgrade.
2. In the project credentials/API keys area, configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in Vercel Preview only. Keep all three server-side; the URL and key are not prefixed with `NEXT_PUBLIC_`.
3. Confirm the project’s firewall/media guidance permits browser WebSocket plus UDP/TCP/TURN from both the teacher and student networks.
4. Verify a hosted guest room from two independent browsers, then repeat from two different internet connections. Confirm the issued room tokens contain only the participant role/grants intended by the server routes.

### 3. Vercel Preview

1. Import `shahed-hassan-fz-rabbi/Hand-Air-Pen`; set the project root to `web/` and confirm the Next.js framework/build command.
2. Add only staging Supabase and LiveKit values to the Preview environment. Vercel variables changed after a deployment require a new deployment to take effect.
3. Keep the preview protected while testing. Use HTTPS and verify authentication callbacks, media permissions, classroom routes, logs, and the network panel before sharing the URL with students.
4. Do not configure production domains/values, turn on public release traffic, or add paid upgrades without explicit approval.

## Hosting boundary found in source

- **Vercel can host:** the Next.js UI, SSR routes, and short-lived LiveKit token/room-management endpoints. Serverless routes are not a LiveKit SFU and do not keep an always-on WebSocket/Yjs process.
- **LiveKit Cloud is required for cross-network classroom media:** it supplies signaling plus SFU/TURN paths for microphone, camera, screen share, and reliable room data. Local Docker is bound to loopback and cannot be reached by Android or a different network.
- **Current classroom board path:** Yjs deltas are relayed as reliable LiveKit data packets and each client writes a local IndexedDB copy. This is live-room synchronization, not a durable room history. It does not need a second persistent socket server just to relay an active LiveKit room.
- **Persistent cross-session collaboration:** signed-in board persistence uses Supabase snapshots/Realtime in the web app. A dedicated long-lived Yjs WebSocket provider is not currently implemented. If staging acceptance requires CRDT state to survive when every participant disconnects or resume without a client snapshot, add and host a persistent Yjs service (for example, a separately operated Node service) before claiming that behavior. Vercel alone should not be treated as that service.
- **Additional services not currently wired:** Redis/shared rate-limit storage, S3-compatible storage, and an error-monitoring provider are not represented by runtime environment variables in the current web code. Do not create them as if already integrated.

## Official setup references

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
- [LiveKit project API keys](https://docs.livekit.io/reference/api/projects/keys/)
- [Vercel project settings](https://vercel.com/docs/project-configuration/project-settings)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)

