# Deployment plan

This repository currently has a local Supabase stack and a buildable Next.js app. It is not deployed to a public URL.

## Preview path

1. Create a separate Supabase preview project with a dedicated database password.
2. Link a local checkout to that preview ref only after the project owner approves it. Apply migrations with `supabase db push` only to that preview project after reviewing the diff.
3. Set the Vercel preview environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Add Auth callback URLs for the exact preview hostname.
4. Configure Google OAuth and Resend SMTP in the preview Supabase project using provider secrets. Do not add those secrets to build-time browser variables.
5. Deploy a preview and validate signup, sign-in, verification, recovery, board import, cloud save conflicts, RLS isolation, and private asset access with two test users.

## Production gate

Production requires explicit approval and separate production credentials. Before that gate: complete RLS/security review, data backup and restore rehearsal, privacy/terms pages, email deliverability review, monitoring and incident response setup, load/performance checks, and Windows/browser compatibility tests. Do not deploy publicly or configure payment processing from this repository without that approval.

## Local verification

From `web/`, use `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npx supabase db reset --no-seed`, and `npx supabase test db`. These verify the local checkout only. A successful local build does not verify Vercel, hosted Auth, Google OAuth, Resend delivery, public DNS, production storage, or production security settings.
