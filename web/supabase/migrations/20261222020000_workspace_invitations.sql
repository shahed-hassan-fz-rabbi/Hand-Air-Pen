begin;

create or replace function public.create_workspace_invitation(
  p_workspace_id uuid,
  p_email text,
  p_role public.workspace_role
)
returns text
language plpgsql
security definer
set search_path = public, auth, extensions, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text;
begin
  if auth.uid() is null or not public.can_manage_workspace(p_workspace_id) then
    raise exception using errcode = '42501', message = 'Only workspace managers can create invitations.';
  end if;

  if p_role is null or p_role not in ('editor', 'commenter', 'viewer') then
    raise exception using errcode = '22023', message = 'Choose an editor, commenter, or viewer role.';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or char_length(v_email) > 320 then
    raise exception using errcode = '22023', message = 'Enter a valid email address.';
  end if;

  if exists (
    select 1
    from public.workspaces w
    join public.workspace_members wm on wm.workspace_id = w.id and wm.accepted_at is not null
    join auth.users u on u.id = wm.user_id
    where w.id = p_workspace_id and lower(u.email) = v_email
  ) then
    raise exception using errcode = '22023', message = 'This person is already a workspace member.';
  end if;

  -- A new link replaces an older unused link for the same address.
  delete from public.invitations
  where workspace_id = p_workspace_id and lower(email) = v_email and accepted_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invitations (workspace_id, email, role, token_hash, invited_by)
  values (
    p_workspace_id,
    v_email,
    p_role,
    encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex'),
    auth.uid()
  );

  -- The raw token is returned once for the manager to copy into a private channel.
  return v_token;
end;
$$;

revoke all on function public.create_workspace_invitation(uuid, text, public.workspace_role) from public, anon;
grant execute on function public.create_workspace_invitation(uuid, text, public.workspace_role) to authenticated;

commit;
