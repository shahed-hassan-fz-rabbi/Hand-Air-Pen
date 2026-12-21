begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.workspace_role as enum ('owner', 'admin', 'editor', 'commenter', 'viewer');
create type public.board_role as enum ('editor', 'commenter', 'viewer');
create type public.subscription_status as enum ('incomplete', 'trialing', 'active', 'past_due', 'cancelled', 'expired');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 500),
  locale text not null default 'en' check (locale in ('en', 'bn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  is_personal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workspaces_one_personal_per_owner on public.workspaces (owner_id) where is_personal;
create index workspaces_owner_id_idx on public.workspaces (owner_id);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.workspace_role not null default 'viewer',
  invited_by uuid references auth.users (id) on delete set null,
  invited_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_id_idx on public.workspace_members (user_id, workspace_id);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  source_local_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  snapshot jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint boards_snapshot_format check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ->> 'format' = 'likhio-board'
    and snapshot ->> 'schema_version' = '1'
    and snapshot ->> 'title' = title
    and pg_column_size(snapshot) <= 4194304
  )
);
create index boards_workspace_updated_idx on public.boards (workspace_id, updated_at desc) where deleted_at is null;
create index boards_owner_updated_idx on public.boards (owner_id, updated_at desc) where deleted_at is null;
create unique index boards_owner_source_local_unique on public.boards (owner_id, source_local_id) where source_local_id is not null;
create index boards_title_search_idx on public.boards using gin (title extensions.gin_trgm_ops);

create table public.board_versions (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  revision bigint not null check (revision > 0),
  title text not null check (char_length(trim(title)) between 1 and 160),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ->> 'format' = 'likhio-board'
    and snapshot ->> 'schema_version' = '1'
    and pg_column_size(snapshot) <= 4194304
  ),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (board_id, revision)
);
create index board_versions_history_idx on public.board_versions (board_id, revision desc);

create table public.board_permissions (
  board_id uuid not null references public.boards (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.board_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index board_permissions_user_idx on public.board_permissions (user_id, board_id);

create table public.board_stars (
  board_id uuid not null references public.boards (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index board_stars_user_idx on public.board_stars (user_id, created_at desc);

create table public.board_assets (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  uploaded_by uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) <= 1000),
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf')),
  byte_size bigint not null check (byte_size between 1 and 20971520),
  created_at timestamptz not null default now()
);
create index board_assets_board_idx on public.board_assets (board_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 10000),
  anchor jsonb not null default '{}'::jsonb check (jsonb_typeof(anchor) = 'object' and pg_column_size(anchor) <= 4096),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_board_created_idx on public.comments (board_id, created_at);
create index comments_parent_idx on public.comments (parent_id) where parent_id is not null;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  board_id uuid references public.boards (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  role public.workspace_role not null default 'viewer',
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  invited_by uuid not null references auth.users (id) on delete cascade,
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  check ((workspace_id is not null)::integer + (board_id is not null)::integer = 1),
  check (role <> 'owner')
);
create index invitations_email_pending_idx on public.invitations (lower(email), expires_at) where accepted_at is null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('resend', 'stripe', 'paddle', 'manual')),
  provider_customer_id text,
  provider_subscription_id text unique,
  plan_code text not null check (char_length(plan_code) between 1 and 80),
  status public.subscription_status not null default 'incomplete',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id, updated_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  provider text not null check (provider in ('stripe', 'paddle', 'manual')),
  provider_payment_id text unique,
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null check (status in ('pending', 'succeeded', 'failed', 'refunded', 'cancelled')),
  created_at timestamptz not null default now()
);
create index payments_user_created_idx on public.payments (user_id, created_at desc);

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 65536),
  updated_at timestamptz not null default now()
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 100),
  platform text not null check (char_length(platform) between 1 and 80),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index devices_user_last_seen_idx on public.devices (user_id, last_seen_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 80),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 16384),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text not null check (char_length(email) between 3 and 320),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null check (char_length(body) between 1 and 10000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_requests_status_idx on public.support_requests (status, created_at desc);

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now(),
  cancelled_at timestamptz,
  completed_at timestamptz,
  unique (user_id) deferrable initially deferred
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger workspaces_set_updated_at before update on public.workspaces
for each row execute function public.set_updated_at();
create trigger boards_set_updated_at before update on public.boards
for each row execute function public.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();
create trigger support_requests_set_updated_at before update on public.support_requests
for each row execute function public.set_updated_at();

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
set search_path = public, auth, pg_temp
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'), false);
$$;

create or replace function public.can_access_workspace(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id
      and (w.owner_id = auth.uid() or exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = w.id and wm.user_id = auth.uid() and wm.accepted_at is not null
      ))
  );
$$;

create or replace function public.can_manage_workspace(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = p_workspace_id
      and (w.owner_id = auth.uid() or exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = w.id and wm.user_id = auth.uid()
          and wm.accepted_at is not null and wm.role in ('owner', 'admin')
      ))
  );
$$;

create or replace function public.can_read_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.boards b
    where b.id = p_board_id and b.deleted_at is null
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.workspace_members wm
          where wm.workspace_id = b.workspace_id and wm.user_id = auth.uid() and wm.accepted_at is not null
        )
        or exists (
          select 1 from public.board_permissions bp
          where bp.board_id = b.id and bp.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_edit_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.boards b
    where b.id = p_board_id and b.deleted_at is null
      and (
        b.owner_id = auth.uid()
        or exists (
          select 1 from public.workspace_members wm
          where wm.workspace_id = b.workspace_id and wm.user_id = auth.uid()
            and wm.accepted_at is not null and wm.role in ('owner', 'admin', 'editor')
        )
        or exists (
          select 1 from public.board_permissions bp
          where bp.board_id = b.id and bp.user_id = auth.uid() and bp.role = 'editor'
        )
      )
  );
$$;

create or replace function public.can_comment_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.can_edit_board(p_board_id) or exists (
    select 1 from public.boards b
    join public.workspace_members wm on wm.workspace_id = b.workspace_id
    where b.id = p_board_id and b.deleted_at is null and wm.user_id = auth.uid()
      and wm.accepted_at is not null and wm.role = 'commenter'
  ) or exists (
    select 1 from public.board_permissions bp
    where bp.board_id = p_board_id and bp.user_id = auth.uid() and bp.role = 'commenter'
  );
$$;

create or replace function public.can_manage_board(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1 from public.boards b
    join public.workspaces w on w.id = b.workspace_id
    where b.id = p_board_id and (b.owner_id = auth.uid() or w.owner_id = auth.uid()
      or exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = w.id and wm.user_id = auth.uid()
          and wm.accepted_at is not null and wm.role in ('owner', 'admin')
      ))
  );
$$;

create or replace function public.can_view_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select p_user_id = auth.uid() or exists (
    select 1
    from public.workspace_members mine
    join public.workspace_members theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = auth.uid() and mine.accepted_at is not null
      and theirs.user_id = p_user_id and theirs.accepted_at is not null
  );
$$;

create or replace function public.board_id_from_realtime_topic()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_topic text := realtime.topic();
  v_id text;
begin
  if v_topic !~ '^board:[0-9a-fA-F-]{36}$' then return null; end if;
  v_id := split_part(v_topic, ':', 2);
  return v_id::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create or replace function public.can_read_realtime_board()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.can_read_board(public.board_id_from_realtime_topic());
$$;

create or replace function public.can_edit_realtime_board()
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select public.can_edit_board(public.board_id_from_realtime_topic());
$$;

create or replace function public.create_personal_workspace_for_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_workspace_id uuid;
  v_name text;
  v_locale text;
begin
  v_name := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1), 'My workspace'), 100);
  v_locale := case when new.raw_user_meta_data ->> 'locale' in ('en', 'bn') then new.raw_user_meta_data ->> 'locale' else 'en' end;
  insert into public.profiles (id, display_name, locale)
  values (new.id, v_name, v_locale)
  on conflict (id) do nothing;

  insert into public.workspaces (owner_id, name, is_personal)
  values (new.id, 'Personal', true)
  on conflict (owner_id) where is_personal do update set owner_id = excluded.owner_id
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role, accepted_at)
  values (v_workspace_id, new.id, 'owner', now())
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_likhio
after insert on auth.users
for each row execute function public.create_personal_workspace_for_user();

create or replace function public.create_board_with_snapshot(
  p_workspace_id uuid,
  p_document jsonb,
  p_description text default '',
  p_source_local_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid;
  v_title text;
begin
  if jsonb_typeof(p_document) <> 'object'
    or p_document ->> 'format' <> 'likhio-board'
    or p_document ->> 'schema_version' <> '1'
    or pg_column_size(p_document) > 4194304 then
    raise exception using errcode = '22023', message = 'Unsupported or oversized Likhio board document';
  end if;
  v_title := trim(p_document ->> 'title');
  if v_title is null or char_length(v_title) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'Board title must be 1 to 160 characters';
  end if;
  if not public.can_manage_workspace(p_workspace_id)
    and not exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = p_workspace_id and wm.user_id = auth.uid()
        and wm.accepted_at is not null and wm.role = 'editor'
    ) then
    raise exception using errcode = '42501', message = 'You cannot create boards in this workspace';
  end if;
  insert into public.boards (workspace_id, owner_id, source_local_id, title, description, snapshot)
  values (p_workspace_id, auth.uid(), p_source_local_id, v_title, coalesce(p_description, ''), p_document)
  on conflict (owner_id, source_local_id) where source_local_id is not null do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.boards
    where owner_id = auth.uid() and source_local_id = p_source_local_id;
    if not found then raise exception using errcode = '42501', message = 'The board could not be imported'; end if;
    return v_id;
  end if;
  insert into public.board_versions (board_id, revision, title, snapshot, created_by)
  values (v_id, 1, v_title, p_document, auth.uid());
  return v_id;
end;
$$;

create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = auth, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_auth_time timestamptz;
begin
  if v_user_id is null then raise exception using errcode = '28000', message = 'Sign in is required'; end if;
  begin v_auth_time := to_timestamp((auth.jwt() ->> 'auth_time')::double precision);
  exception when others then v_auth_time := null;
  end;
  if v_auth_time is null or v_auth_time < now() - interval '15 minutes'
    or v_auth_time > now() + interval '60 seconds' then
    raise exception using errcode = '28000', message = 'Sign in again before deleting your account';
  end if;
  delete from auth.users where id = v_user_id;
  return found;
end;
$$;

create or replace function public.save_board_snapshot(
  p_board_id uuid,
  p_expected_revision bigint,
  p_document jsonb,
  p_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_revision bigint;
  v_title text;
begin
  if jsonb_typeof(p_document) <> 'object'
    or p_document ->> 'format' <> 'likhio-board'
    or p_document ->> 'schema_version' <> '1'
    or pg_column_size(p_document) > 4194304 then
    raise exception using errcode = '22023', message = 'Unsupported or oversized Likhio board document';
  end if;
  v_title := trim(p_document ->> 'title');
  if v_title is null or char_length(v_title) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'Board title must be 1 to 160 characters';
  end if;

  select b.revision into v_revision
  from public.boards b
  where b.id = p_board_id and b.deleted_at is null
  for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not public.can_edit_board(p_board_id) then
    return jsonb_build_object('ok', false, 'reason', 'read_only', 'revision', v_revision);
  end if;
  if v_revision <> p_expected_revision then
    return jsonb_build_object('ok', false, 'reason', 'conflict', 'revision', v_revision);
  end if;

  update public.boards
  set title = v_title,
      snapshot = p_document,
      description = coalesce(p_description, description),
      revision = v_revision + 1
  where id = p_board_id and revision = p_expected_revision;
  insert into public.board_versions (board_id, revision, title, snapshot, created_by)
  values (p_board_id, v_revision + 1, v_title, p_document, auth.uid());
  return jsonb_build_object('ok', true, 'revision', v_revision + 1);
end;
$$;

create or replace function public.accept_workspace_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions, pg_temp
as $$
declare
  v_invitation public.invitations%rowtype;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_token_hash text;
begin
  if auth.uid() is null or v_email = '' or p_token is null or char_length(p_token) > 512 then return null; end if;
  v_token_hash := encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
  select * into v_invitation from public.invitations
  where token_hash = v_token_hash and accepted_at is null and expires_at > now()
  for update;
  if not found or lower(v_invitation.email) <> v_email or v_invitation.workspace_id is null then return null; end if;
  insert into public.workspace_members (workspace_id, user_id, role, invited_by, invited_at, accepted_at)
  values (v_invitation.workspace_id, auth.uid(), v_invitation.role, v_invitation.invited_by, v_invitation.created_at, now())
  on conflict (workspace_id, user_id) do update
    set role = excluded.role, accepted_at = now(), invited_by = excluded.invited_by;
  update public.invitations set accepted_at = now() where id = v_invitation.id;
  return v_invitation.workspace_id;
end;
$$;

create or replace function public.admin_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, storage, pg_temp
as $$
begin
  if not public.is_platform_admin() then raise exception using errcode = '42501', message = 'Admin role required'; end if;
  return jsonb_build_object(
    'registered_users', (select count(*) from auth.users),
    'active_users_30d', (select count(distinct user_id) from public.devices where last_seen_at >= now() - interval '30 days'),
    'boards', (select count(*) from public.boards where deleted_at is null),
    'storage_bytes', (select coalesce(sum(case when (metadata ->> 'size') ~ '^[0-9]+$' then (metadata ->> 'size')::bigint else 0 end), 0) from storage.objects),
    'active_subscriptions', (select count(*) from public.subscriptions where status in ('trialing', 'active')),
    'open_support_requests', (select count(*) from public.support_requests where status in ('open', 'in_progress'))
  );
end;
$$;

create or replace function public.user_can_access_board_path(p_path text, p_write boolean default false)
returns boolean
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid;
begin
  if p_path is null or split_part(p_path, '/', 2) = '' then return false; end if;
  begin v_id := split_part(p_path, '/', 2)::uuid;
  exception when invalid_text_representation then return false;
  end;
  if split_part(p_path, '/', 1) <> v_id::text then return false; end if;
  return case when p_write then public.can_edit_board(v_id) else public.can_read_board(v_id) end;
end;
$$;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.boards enable row level security;
alter table public.board_versions enable row level security;
alter table public.board_permissions enable row level security;
alter table public.board_stars enable row level security;
alter table public.board_assets enable row level security;
alter table public.comments enable row level security;
alter table public.invitations enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.user_settings enable row level security;
alter table public.devices enable row level security;
alter table public.notifications enable row level security;
alter table public.support_requests enable row level security;
alter table public.account_deletion_requests enable row level security;

-- Board identity, workspace ownership, revisions, and snapshots are mutated only
-- by the authorization-checking RPCs below. Do not allow direct row updates.
revoke update on public.boards from anon, authenticated;
revoke insert, delete on public.boards from anon, authenticated;
revoke insert on public.board_versions from anon, authenticated;

create policy profiles_read_shared on public.profiles for select to authenticated using (public.can_view_profile(id));
create policy profiles_create_own on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy workspaces_read_member on public.workspaces for select to authenticated using (public.can_access_workspace(id));
create policy workspaces_create_owner on public.workspaces for insert to authenticated with check (owner_id = (select auth.uid()));
create policy workspaces_update_manager on public.workspaces for update to authenticated using (public.can_manage_workspace(id)) with check (public.can_manage_workspace(id));
create policy workspaces_delete_non_personal on public.workspaces for delete to authenticated using (owner_id = (select auth.uid()) and not is_personal);

create policy workspace_members_read_member on public.workspace_members for select to authenticated using (public.can_access_workspace(workspace_id));
create policy workspace_members_add_manager on public.workspace_members for insert to authenticated with check (public.can_manage_workspace(workspace_id));
create policy workspace_members_update_manager on public.workspace_members for update to authenticated using (public.can_manage_workspace(workspace_id)) with check (public.can_manage_workspace(workspace_id));
create policy workspace_members_remove_manager on public.workspace_members for delete to authenticated using (public.can_manage_workspace(workspace_id));

create policy boards_read_authorized on public.boards for select to authenticated using (public.can_read_board(id));
create policy boards_create_editor on public.boards for insert to authenticated with check (
  owner_id = (select auth.uid()) and (public.can_manage_workspace(workspace_id) or exists (
    select 1 from public.workspace_members wm where wm.workspace_id = boards.workspace_id
      and wm.user_id = (select auth.uid()) and wm.accepted_at is not null and wm.role = 'editor'
  ))
);
create policy boards_update_editor on public.boards for update to authenticated using (public.can_edit_board(id)) with check (public.can_edit_board(id));
create policy boards_delete_manager on public.boards for delete to authenticated using (public.can_manage_board(id));

create policy board_versions_read_authorized on public.board_versions for select to authenticated using (public.can_read_board(board_id));
create policy board_versions_insert_editor on public.board_versions for insert to authenticated with check (public.can_edit_board(board_id));
create policy board_versions_delete_manager on public.board_versions for delete to authenticated using (public.can_manage_board(board_id));

create policy board_permissions_read_authorized on public.board_permissions for select to authenticated using (public.can_read_board(board_id));
create policy board_permissions_insert_manager on public.board_permissions for insert to authenticated with check (public.can_manage_board(board_id));
create policy board_permissions_update_manager on public.board_permissions for update to authenticated using (public.can_manage_board(board_id)) with check (public.can_manage_board(board_id));
create policy board_permissions_delete_manager on public.board_permissions for delete to authenticated using (public.can_manage_board(board_id));

create policy board_stars_read_own on public.board_stars for select to authenticated using (user_id = (select auth.uid()) and public.can_read_board(board_id));
create policy board_stars_add_own on public.board_stars for insert to authenticated with check (user_id = (select auth.uid()) and public.can_read_board(board_id));
create policy board_stars_remove_own on public.board_stars for delete to authenticated using (user_id = (select auth.uid()));

create policy board_assets_read_authorized on public.board_assets for select to authenticated using (public.can_read_board(board_id));
create policy board_assets_add_editor on public.board_assets for insert to authenticated with check (uploaded_by = (select auth.uid()) and public.can_edit_board(board_id));
create policy board_assets_update_editor on public.board_assets for update to authenticated using (uploaded_by = (select auth.uid()) and public.can_edit_board(board_id)) with check (uploaded_by = (select auth.uid()) and public.can_edit_board(board_id));
create policy board_assets_delete_editor on public.board_assets for delete to authenticated using (public.can_edit_board(board_id));

create policy comments_read_authorized on public.comments for select to authenticated using (public.can_read_board(board_id));
create policy comments_add_commenter on public.comments for insert to authenticated with check (author_id = (select auth.uid()) and public.can_comment_board(board_id));
create policy comments_update_author_or_manager on public.comments for update to authenticated using (author_id = (select auth.uid()) or public.can_manage_board(board_id)) with check (public.can_comment_board(board_id));
create policy comments_delete_author_or_manager on public.comments for delete to authenticated using (author_id = (select auth.uid()) or public.can_manage_board(board_id));

create policy invitations_read_manager on public.invitations for select to authenticated using (
  (workspace_id is not null and public.can_manage_workspace(workspace_id))
  or (board_id is not null and public.can_manage_board(board_id))
);
create policy invitations_add_manager on public.invitations for insert to authenticated with check (
  invited_by = (select auth.uid()) and (
    (workspace_id is not null and public.can_manage_workspace(workspace_id))
    or (board_id is not null and public.can_manage_board(board_id))
  )
);
create policy invitations_update_manager on public.invitations for update to authenticated using (
  (workspace_id is not null and public.can_manage_workspace(workspace_id))
  or (board_id is not null and public.can_manage_board(board_id))
) with check (
  (workspace_id is not null and public.can_manage_workspace(workspace_id))
  or (board_id is not null and public.can_manage_board(board_id))
);
create policy invitations_delete_manager on public.invitations for delete to authenticated using (
  (workspace_id is not null and public.can_manage_workspace(workspace_id))
  or (board_id is not null and public.can_manage_board(board_id))
);

create policy subscriptions_read_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy payments_read_own on public.payments for select to authenticated using (user_id = (select auth.uid()));
create policy user_settings_read_own on public.user_settings for select to authenticated using (user_id = (select auth.uid()));
create policy user_settings_insert_own on public.user_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy user_settings_update_own on public.user_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy devices_read_own on public.devices for select to authenticated using (user_id = (select auth.uid()));
create policy devices_add_own on public.devices for insert to authenticated with check (user_id = (select auth.uid()));
create policy devices_update_own on public.devices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy devices_delete_own on public.devices for delete to authenticated using (user_id = (select auth.uid()));

create policy notifications_read_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy support_requests_read_own_or_admin on public.support_requests for select to authenticated using (user_id = (select auth.uid()) or public.is_platform_admin());
create policy support_requests_create_guest_or_user on public.support_requests for insert to anon, authenticated with check (
  (user_id is null and auth.role() = 'anon') or (user_id = (select auth.uid()))
);
create policy support_requests_update_admin on public.support_requests for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy account_deletion_read_own on public.account_deletion_requests for select to authenticated using (user_id = (select auth.uid()));
create policy account_deletion_request_own on public.account_deletion_requests for insert to authenticated with check (
  user_id = (select auth.uid()) and requested_at <= now() + interval '1 minute'
);
create policy account_deletion_cancel_own on public.account_deletion_requests for update to authenticated using (
  user_id = (select auth.uid()) and completed_at is null
) with check (user_id = (select auth.uid()) and cancelled_at is not null);

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.boards to authenticated;
grant select, insert, delete on public.board_versions to authenticated;
grant select, insert, update, delete on public.board_permissions to authenticated;
grant select, insert, delete on public.board_stars to authenticated;
grant select, insert, update, delete on public.board_assets to authenticated;
grant select, insert, update, delete on public.comments to authenticated;
grant select, insert, update, delete on public.invitations to authenticated;
grant select on public.subscriptions, public.payments to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select, insert, update, delete on public.devices to authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, update on public.support_requests to anon, authenticated;
grant select, insert, update on public.account_deletion_requests to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.create_personal_workspace_for_user() from public, anon, authenticated;
revoke all on function public.can_access_workspace(uuid) from public, anon;
revoke all on function public.can_manage_workspace(uuid) from public, anon;
revoke all on function public.can_read_board(uuid) from public, anon;
revoke all on function public.can_edit_board(uuid) from public, anon;
revoke all on function public.can_comment_board(uuid) from public, anon;
revoke all on function public.can_manage_board(uuid) from public, anon;
revoke all on function public.can_view_profile(uuid) from public, anon;
revoke all on function public.board_id_from_realtime_topic() from public, anon;
revoke all on function public.can_read_realtime_board() from public, anon;
revoke all on function public.can_edit_realtime_board() from public, anon;
revoke all on function public.create_board_with_snapshot(uuid, jsonb, text, uuid) from public, anon;
revoke all on function public.save_board_snapshot(uuid, bigint, jsonb, text) from public, anon;
revoke all on function public.accept_workspace_invitation(text) from public, anon;
revoke all on function public.admin_summary() from public, anon;
revoke all on function public.user_can_access_board_path(text, boolean) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.can_access_workspace(uuid) to authenticated;
grant execute on function public.can_manage_workspace(uuid) to authenticated;
grant execute on function public.can_read_board(uuid) to authenticated;
grant execute on function public.can_edit_board(uuid) to authenticated;
grant execute on function public.can_comment_board(uuid) to authenticated;
grant execute on function public.can_manage_board(uuid) to authenticated;
grant execute on function public.can_view_profile(uuid) to authenticated;
grant execute on function public.board_id_from_realtime_topic() to authenticated;
grant execute on function public.can_read_realtime_board() to authenticated;
grant execute on function public.can_edit_realtime_board() to authenticated;
grant execute on function public.create_board_with_snapshot(uuid, jsonb, text, uuid) to authenticated;
grant execute on function public.save_board_snapshot(uuid, bigint, jsonb, text) to authenticated;
grant execute on function public.accept_workspace_invitation(text) to authenticated;
grant execute on function public.admin_summary() to authenticated;
grant execute on function public.user_can_access_board_path(text, boolean) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

create policy private_board_broadcast_read on realtime.messages for select to authenticated
using (extension = 'broadcast' and public.can_read_realtime_board());
create policy private_board_broadcast_write on realtime.messages for insert to authenticated
with check (extension = 'broadcast' and public.can_edit_realtime_board());
create policy private_board_presence_read on realtime.messages for select to authenticated
using (extension = 'presence' and public.can_read_realtime_board());
create policy private_board_presence_write on realtime.messages for insert to authenticated
with check (extension = 'presence' and public.can_read_realtime_board());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('board-assets', 'board-assets', false, 20971520, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']),
  ('board-thumbnails', 'board-thumbnails', false, 3145728, array['image/png', 'image/webp'])
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy private_avatars_read_own on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy private_avatars_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy private_avatars_update_own on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy private_avatars_delete_own on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy private_board_assets_read on storage.objects for select to authenticated
using (bucket_id in ('board-assets', 'board-thumbnails') and public.user_can_access_board_path(name, false));
create policy private_board_assets_insert on storage.objects for insert to authenticated
with check (bucket_id in ('board-assets', 'board-thumbnails') and public.user_can_access_board_path(name, true));
create policy private_board_assets_update on storage.objects for update to authenticated
using (bucket_id in ('board-assets', 'board-thumbnails') and public.user_can_access_board_path(name, true))
with check (bucket_id in ('board-assets', 'board-thumbnails') and public.user_can_access_board_path(name, true));
create policy private_board_assets_delete on storage.objects for delete to authenticated
using (bucket_id in ('board-assets', 'board-thumbnails') and public.user_can_access_board_path(name, true));

grant usage on schema public to authenticated;
grant usage on schema public to anon;

commit;
