# SaaS database schema

The browser app remains offline-first. Its primary board format stays the same version 1 `.likhio` JSON used by the Windows app. Supabase is an additive cloud service, not a replacement for local desktop storage.

## Source of truth

- `web/supabase/migrations/20261218010000_saas_core.sql` is the versioned Postgres schema and policy source.
- `web/supabase/tests/saas_rls.test.sql` exercises account isolation and snapshot revision behavior with pgTAP.
- `web/src/lib/board-document.ts` validates the shared board document before file import and before cloud reads/writes.

## Tables

| Area | Tables | Purpose |
| --- | --- | --- |
| Identity | `profiles`, `user_settings`, `devices` | User-owned profile, preferences, and registered device metadata. Auth identity remains in Supabase Auth. |
| Workspaces | `workspaces`, `workspace_members` | Personal and team workspaces with owner/admin/editor/commenter/viewer roles. |
| Boards | `boards`, `board_versions`, `board_permissions`, `board_stars`, `board_assets`, `comments`, `invitations` | Versioned `.likhio` snapshots, access rules, assets, board comments, and invitations. |
| Account operations | `subscriptions`, `payments`, `notifications`, `support_requests`, `account_deletion_requests` | Future billing records and product operations. No payment processor or paid feature is activated. |

## Access model

Every user-facing table has row-level security. Membership and board access checks run through narrowly scoped `SECURITY DEFINER` helpers with pinned search paths. Private Realtime channel policies check the `board:<uuid>` topic against board read/edit permissions. Avatar and board files use private Storage buckets and path-aware RLS. The browser never receives a service-role key.

`create_board_with_snapshot` is an authenticated RPC. It checks workspace membership, validates the document and size, and uses the local browser ID as an idempotency key for device imports. `save_board_snapshot` is an optimistic revision write: stale revisions return a conflict and successful writes append a `board_versions` row.

## Limits and follow-up

Snapshots are limited to 4 MiB and current image/PDF assets to 20 MiB. Realtime Yjs updates travel over private Broadcast channels; these messages are ephemeral, while successful merged snapshots and their history are stored in Postgres. Team invitation creation/delivery, board-level invite acceptance, data-retention jobs, backup/restore drills, and remote migration verification need follow-up. Subscription/payment tables are reserved schema only, not live billing.

## Commands

Run from `web/`:

```powershell
npx supabase start --exclude logflare,vector,studio,postgres-meta,edge-runtime,supavisor
npx supabase db reset --no-seed
npx supabase db lint --local --schema public
npx supabase test db
```

The commands target the local Docker stack unless `--remote` is explicitly supplied. Do not put database passwords, OAuth secrets, Resend keys, service-role keys, or Vercel tokens in checked-in files.
