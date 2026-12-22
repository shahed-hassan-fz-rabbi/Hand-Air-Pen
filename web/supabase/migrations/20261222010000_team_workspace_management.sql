begin;

create or replace function public.create_team_workspace(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_workspace_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in is required to create a team workspace.';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Workspace name must contain 1 to 100 characters.';
  end if;

  insert into public.workspaces (owner_id, name, is_personal)
  values (v_user_id, v_name, false)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role, accepted_at)
  values (v_workspace_id, v_user_id, 'owner', now());

  return v_workspace_id;
end;
$$;

create or replace function public.rename_team_workspace(p_workspace_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null or not public.can_manage_workspace(p_workspace_id) then
    raise exception using errcode = '42501', message = 'Only workspace managers can rename team workspaces.';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Workspace name must contain 1 to 100 characters.';
  end if;

  update public.workspaces
  set name = v_name
  where id = p_workspace_id and not is_personal;

  if not found then
    raise exception using errcode = 'P0002', message = 'Team workspace was not found.';
  end if;
end;
$$;

revoke all on function public.create_team_workspace(text) from public, anon;
revoke all on function public.rename_team_workspace(uuid, text) from public, anon;
grant execute on function public.create_team_workspace(text) to authenticated;
grant execute on function public.rename_team_workspace(uuid, text) to authenticated;

commit;
