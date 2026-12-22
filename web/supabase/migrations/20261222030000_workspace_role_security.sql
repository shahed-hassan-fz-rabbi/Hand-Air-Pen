begin;

-- Workspace identity and membership changes must pass through checked RPCs.
revoke insert, update, delete on public.workspaces from authenticated;
revoke insert, update, delete on public.workspace_members from authenticated;
revoke insert, update on public.invitations from authenticated;

create or replace function public.set_workspace_member_role(
  p_workspace_id uuid,
  p_user_id uuid,
  p_role public.workspace_role
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_owner_id uuid;
  v_current_role public.workspace_role;
begin
  if auth.uid() is null or not public.can_manage_workspace(p_workspace_id) then
    raise exception using errcode = '42501', message = 'Only workspace managers can change member roles.';
  end if;

  if p_role is null or p_role not in ('admin', 'editor', 'commenter', 'viewer') then
    raise exception using errcode = '22023', message = 'Choose an admin, editor, commenter, or viewer role.';
  end if;

  select owner_id into v_owner_id from public.workspaces where id = p_workspace_id and not is_personal;
  if not found then
    raise exception using errcode = '22023', message = 'Team workspace not found.';
  end if;

  select role into v_current_role
  from public.workspace_members
  where workspace_id = p_workspace_id and user_id = p_user_id and accepted_at is not null
  for update;
  if not found then
    raise exception using errcode = '22023', message = 'Accepted workspace member not found.';
  end if;

  if p_user_id = auth.uid() then
    raise exception using errcode = '42501', message = 'Managers cannot change their own role.';
  end if;
  if p_user_id = v_owner_id or v_current_role = 'owner' then
    raise exception using errcode = '42501', message = 'Workspace owner role cannot be changed here.';
  end if;
  if (p_role = 'admin' or v_current_role = 'admin') and v_owner_id <> auth.uid() then
    raise exception using errcode = '42501', message = 'Only the workspace owner can grant or remove the admin role.';
  end if;

  update public.workspace_members
  set role = p_role
  where workspace_id = p_workspace_id and user_id = p_user_id;
end;
$$;

revoke all on function public.set_workspace_member_role(uuid, uuid, public.workspace_role) from public, anon;
grant execute on function public.set_workspace_member_role(uuid, uuid, public.workspace_role) to authenticated;

commit;
