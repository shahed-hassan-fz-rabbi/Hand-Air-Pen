# Authentication and email setup

## Local development

1. Install the pinned web dependencies with `npm ci` from `web/`.
2. Start Docker Desktop and run `npx supabase start --exclude logflare,vector,studio,postgres-meta,edge-runtime,supavisor`.
3. Run `npx supabase db reset --no-seed` to apply the checked-in migration.
4. Copy `web/.env.example` to `web/.env.local`. Use only the local API URL and publishable/anon key printed by `npx supabase status`; never copy a secret/service-role key into the Next.js environment.
5. Run `npm run dev` and open `http://127.0.0.1:3000/auth/sign-up`.
6. Local confirmation and recovery messages are captured by Supabase's local mail testing server. They are not sent to real recipients. Google OAuth is disabled locally until a developer configures a test provider.

The auth routes support email/password sign up and sign in, verification callback, password reset, password update, and Google OAuth initiation. `proxy.ts` refreshes the SSR cookie session. Server pages and all data APIs must still enforce authorization themselves; a refreshed session is not an access check.

## Hosted setup checklist

1. Create a Supabase project in the intended region and save its database password in the team secret manager.
2. Configure Authentication site URL and exact production/preview callback URLs. Use a verified HTTPS product domain; remove local callback URLs from the hosted project.
3. Configure Google in Supabase Auth with the OAuth client ID/secret and exact Supabase callback URI. Store the secret only in Supabase's provider settings.
4. Configure custom SMTP for Auth confirmation, recovery, and invite messages. In Resend, verify the sending domain and use a scoped API key. Current Resend SMTP settings are host `smtp.resend.com`, username `resend`, and port `465` for SSL; use the Resend API key as the SMTP password. Keep those values in Supabase's SMTP secret fields, not the browser app. [Resend SMTP settings](https://resend.com/features/smtp-service), [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
5. Set Vercel server/build environment values `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. These two values are public by design. Never set `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`.
6. Before an approved hosted rollout, review and apply migrations against a preview project, verify RLS with separate users, and check email redirect and domain settings.

This repository contains no real Google credentials, Resend API key, hosted Supabase project reference, or Vercel deployment token. Hosted provider and delivery tests therefore remain unverified.
