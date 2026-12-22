begin;

select plan(38);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
  is_super_admin, is_sso_user, is_anonymous
) values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'rls-owner@example.test', crypt('test-password', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Owner"}', false, false, false),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'rls-other@example.test', crypt('test-password', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Other"}', false, false, false);

create temporary table likhio_test_state (key text primary key, uuid_value uuid, text_value text);
grant all on table pg_temp.likhio_test_state to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated","email":"rls-owner@example.test","email_verified":true,"auth_time":1892150000,"app_metadata":{"provider":"email","providers":["email"]}}', true);

select is((select count(*)::integer from public.profiles where id = auth.uid()), 1, 'a signed-in user can read only their own profile');
select is((select role::text from public.workspace_members where user_id = auth.uid() and accepted_at is not null), 'owner', 'new account gets an accepted personal workspace owner membership');
select ok(public.can_manage_workspace((select id from public.workspaces where owner_id = auth.uid() and is_personal)), 'workspace owner passes the board creation permission check');
select ok(not has_table_privilege('authenticated', 'public.workspaces', 'INSERT'), 'workspace creation must use the owner-checking RPC');
select ok(not has_table_privilege('authenticated', 'public.workspaces', 'UPDATE'), 'workspace ownership cannot be changed through direct row updates');
select ok(not has_table_privilege('authenticated', 'public.workspaces', 'DELETE'), 'workspace deletion cannot bypass its managed flow');
select ok(not has_table_privilege('authenticated', 'public.workspace_members', 'INSERT'), 'members cannot be added with a direct role assignment');
select ok(not has_table_privilege('authenticated', 'public.workspace_members', 'UPDATE'), 'member roles cannot be escalated through direct row updates');
select ok(not has_table_privilege('authenticated', 'public.workspace_members', 'DELETE'), 'members cannot be removed outside a checked flow');
select ok(not has_table_privilege('authenticated', 'public.invitations', 'INSERT'), 'invitation roles cannot bypass the token-issuing RPC');
select ok(not has_table_privilege('authenticated', 'public.invitations', 'UPDATE'), 'invitation role and identity cannot be changed directly');

insert into pg_temp.likhio_test_state (key, uuid_value)
select 'team', public.create_team_workspace('Likhio Studio');
select is((select name from public.workspaces where id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), 'Likhio Studio', 'owner can create a team workspace');
select is((select role::text from public.workspace_members where workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team') and user_id = auth.uid()), 'owner', 'team creator is added as accepted owner atomically');
select lives_ok($$select public.rename_team_workspace((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'Likhio Product')$$, 'workspace manager can rename a team workspace');
select is((select name from public.workspaces where id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), 'Likhio Product', 'renamed team workspace persists');
select throws_ok($$select public.create_team_workspace('   ')$$, '22023', 'Workspace name must contain 1 to 100 characters.', 'blank team workspace names are rejected');

insert into pg_temp.likhio_test_state (key, text_value)
select 'invite_token', public.create_workspace_invitation((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'rls-other@example.test', 'commenter');
insert into pg_temp.likhio_test_state (key, text_value)
select 'wrong_email_token', public.create_workspace_invitation((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'rls-third@example.test', 'viewer');
select is(length((select text_value from pg_temp.likhio_test_state where key = 'invite_token')), 64, 'manager receives a strong one-time invitation token');
select is((select token_hash from public.invitations where email = 'rls-other@example.test' and workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), encode(extensions.digest(convert_to((select text_value from pg_temp.likhio_test_state where key = 'invite_token'), 'UTF8'), 'sha256'), 'hex'), 'database stores only the invitation token hash');
select ok((select expires_at > now() from public.invitations where email = 'rls-other@example.test' and workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), 'invitation expires after a limited lifetime');
select throws_ok($$select public.create_workspace_invitation((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'rls-third@example.test', 'admin'::public.workspace_role)$$, '22023', 'Choose an editor, commenter, or viewer role.', 'admin role cannot be assigned by invitation');
select throws_ok($$select public.create_workspace_invitation((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'not-an-email', 'viewer')$$, '22023', 'Enter a valid email address.', 'invalid email addresses are rejected');

insert into pg_temp.likhio_test_state (key, uuid_value)
select 'board', public.create_board_with_snapshot(
  (select id from public.workspaces where owner_id = auth.uid() and is_personal),
  '{"format":"likhio-board","schema_version":1,"title":"Private board","board":{"background_color":"#FFFFFFFF","pattern":"plain","pattern_color":"#FFDFE9E9","pattern_opacity":0.75,"pattern_spacing":24},"items":[]}'::jsonb,
  '',
  '20000000-0000-0000-0000-000000000001'
);

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated","email":"rls-other@example.test","email_verified":true,"auth_time":1892150000,"app_metadata":{"provider":"email","providers":["email"]}}', true);
select is((select count(*)::integer from public.boards), 0, 'another signed-in user cannot read a private board');
select is((select count(*)::integer from public.profiles), 1, 'profiles are isolated by row-level access rules');
select is((select count(*)::integer from public.workspaces where id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), 0, 'unrelated accounts cannot read a private team workspace');
select throws_ok($$select public.rename_team_workspace((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'Unauthorized')$$, '42501', 'Only workspace managers can rename team workspaces.', 'unrelated accounts cannot rename a private team workspace');
select throws_ok($$select public.create_workspace_invitation((select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'rls-third@example.test', 'viewer')$$, '42501', 'Only workspace managers can create invitations.', 'unrelated accounts cannot create team invitations');
select is(public.accept_workspace_invitation((select text_value from pg_temp.likhio_test_state where key = 'invite_token')), (select uuid_value from pg_temp.likhio_test_state where key = 'team'), 'the invited email can accept its workspace invitation');
select is((select role::text from public.workspace_members where workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team') and user_id = auth.uid()), 'commenter', 'invitation acceptance grants the selected role');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated","email":"rls-owner@example.test","email_verified":true,"auth_time":1892150000,"app_metadata":{"provider":"email","providers":["email"]}}', true);
select ok((select accepted_at is not null from public.invitations where email = 'rls-other@example.test' and workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team')), 'accepted invitation is marked as consumed');
select lives_ok($$select public.set_workspace_member_role((select uuid_value from pg_temp.likhio_test_state where key = 'team'), '10000000-0000-0000-0000-000000000002', 'admin')$$, 'workspace owner can promote another accepted member to admin');
select is((select role::text from public.workspace_members where workspace_id = (select uuid_value from pg_temp.likhio_test_state where key = 'team') and user_id = '10000000-0000-0000-0000-000000000002'), 'admin', 'owner role change is persisted through the checked RPC');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated","email":"rls-other@example.test","email_verified":true,"auth_time":1892150000,"app_metadata":{"provider":"email","providers":["email"]}}', true);
select throws_ok($$select public.set_workspace_member_role((select uuid_value from pg_temp.likhio_test_state where key = 'team'), auth.uid(), 'viewer')$$, '42501', 'Managers cannot change their own role.', 'admin cannot rewrite their own membership role');
select throws_ok($$select public.set_workspace_member_role((select uuid_value from pg_temp.likhio_test_state where key = 'team'), '10000000-0000-0000-0000-000000000001', 'viewer')$$, '42501', 'Workspace owner role cannot be changed here.', 'admin cannot demote the workspace owner');
select is(public.accept_workspace_invitation((select text_value from pg_temp.likhio_test_state where key = 'invite_token')), null::uuid, 'an accepted invitation token cannot be reused');
select is(public.accept_workspace_invitation((select text_value from pg_temp.likhio_test_state where key = 'wrong_email_token')), null::uuid, 'a different email address cannot accept the invitation');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated","email":"rls-owner@example.test","email_verified":true,"auth_time":1892150000,"app_metadata":{"provider":"email","providers":["email"]}}', true);
select is((public.save_board_snapshot(
  (select uuid_value from pg_temp.likhio_test_state where key = 'board'), 1,
  '{"format":"likhio-board","schema_version":1,"title":"First cloud edit","board":{"background_color":"#FFFFFFFF","pattern":"plain","pattern_color":"#FFDFE9E9","pattern_opacity":0.75,"pattern_spacing":24},"items":[]}'::jsonb
)->>'ok')::boolean, true, 'an editor can save against the current revision');
select is((public.save_board_snapshot(
  (select uuid_value from pg_temp.likhio_test_state where key = 'board'), 1,
  '{"format":"likhio-board","schema_version":1,"title":"Stale cloud edit","board":{"background_color":"#FFFFFFFF","pattern":"plain","pattern_color":"#FFDFE9E9","pattern_opacity":0.75,"pattern_spacing":24},"items":[]}'::jsonb
)->>'reason'), 'conflict', 'stale snapshot writes are rejected as conflicts');
select is((select count(*)::integer from public.board_versions where board_id = (select uuid_value from pg_temp.likhio_test_state where key = 'board')), 2, 'successful snapshot saves append version history');

select * from finish();
rollback;
