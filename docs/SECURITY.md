# SaaS security notes

## Implemented in the local slice

- Supabase Auth SSR uses `@supabase/ssr`; the browser only sees the public URL and publishable key.
- User data tables use row-level security. Board reads, edits, comments, workspace membership, admin functions, storage paths, and private Realtime topics are checked in PostgreSQL.
- The cloud snapshot RPC validates the shared board format, title, and 4 MiB limit. Snapshot writes use expected revisions, so stale saves cannot silently replace a newer cloud version.
- Board assets and avatars use private buckets with user/board path policies. Webcam frames remain local to the browser's MediaPipe worker and are not sent through cloud board APIs.
- Account deletion requires a recent authentication timestamp and explicit typed confirmation in the UI.
- `web/.env.local` is ignored by Git. No provider or service-role credentials are checked in.

## Not yet release-reviewed

- The migration and pgTAP RLS checks require review against the hosted Supabase project and expected business roles before production data is used.
- Invitation email delivery, board invite acceptance, refresh-token/session revocation after account deletion, and account data export need additional end-to-end review.
- Realtime Yjs collaboration, abuse/rate controls, audit logging, encryption/backup recovery, retention jobs, and privacy/legal language are not production complete.
- No payment service is configured. The schema's subscription/payment tables are inert.
- Run secret scanning, dependency review, Supabase advisor, HTTPS/CSP checks, and a restore drill before any public deployment.

Do not use this prototype with sensitive production boards until those reviews are completed.
