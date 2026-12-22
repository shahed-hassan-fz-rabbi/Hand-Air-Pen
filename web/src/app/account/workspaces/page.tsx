import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { WorkspaceManagement, type TeamWorkspaceSummary } from "@/components/account/workspace-management";
import { AuthScreen } from "@/components/auth/auth-screen";
import { BrandLogo } from "@/components/layout/brand-logo";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Workspace management", description: "Manage your private Likhio team workspaces." };

export default async function WorkspaceManagementPage() {
  if (!isSupabaseConfigured()) return <AuthScreen mode="sign-in" notice="Team workspaces need a configured Supabase account. You can still use local boards without signing in." />;
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/auth/sign-in?next=%2Faccount%2Fworkspaces");

  const { data: rows, error: workspaceError } = await supabase.from("workspaces").select("id, name, owner_id").eq("is_personal", false).order("updated_at", { ascending: false });
  const workspaces = rows ?? [];
  const workspaceIds = workspaces.map((workspace) => workspace.id);
  const { data: memberRows, error: memberError } = workspaceIds.length
    ? await supabase.from("workspace_members").select("workspace_id, user_id, role, accepted_at").in("workspace_id", workspaceIds)
    : { data: [], error: null };
  const memberUserIds = [...new Set((memberRows ?? []).filter((member) => member.accepted_at).map((member) => member.user_id))];
  const { data: profileRows, error: profileError } = memberUserIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", memberUserIds)
    : { data: [], error: null };
  const { data: invitationRows, error: invitationError } = workspaceIds.length
    ? await supabase.from("invitations").select("id, workspace_id, email, role, expires_at").in("workspace_id", workspaceIds).is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false })
    : { data: [], error: null };
  const memberships = memberRows ?? [];
  const profiles = profileRows ?? [];
  const invitations = invitationRows ?? [];
  const summaries: TeamWorkspaceSummary[] = workspaces.map((workspace) => {
    const members = memberships.filter((member) => member.workspace_id === workspace.id && member.accepted_at);
    const ownMembership = members.find((member) => member.user_id === authData.user.id);
    return {
      id: workspace.id,
      name: workspace.name,
      ownerId: workspace.owner_id,
      memberCount: members.length,
      currentRole: ownMembership?.role ?? "owner",
      members: members.map((member) => ({
        userId: member.user_id,
        displayName: profiles.find((profile) => profile.id === member.user_id)?.display_name || "Workspace member",
        role: member.role,
      })),
      invitations: invitations.filter((invite) => invite.workspace_id === workspace.id).map((invite) => ({ id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expires_at })),
    };
  });

  return <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--ink)]">
    <a href="#workspace-management" className="skip-link">Skip to workspace management</a>
    <header className="flex min-h-16 items-center justify-between gap-3 border-b border-[var(--line)] bg-white px-4 sm:px-7"><BrandLogo compact /><Link href="/account" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--accent-soft)]"><ArrowLeft size={15} aria-hidden="true" />Account settings</Link></header>
    <main id="workspace-management" className="mx-auto max-w-[980px] px-4 py-8 sm:px-8 sm:py-11">
      <div className="max-w-[700px]"><p className="text-sm font-semibold text-[var(--accent)]">Workspace management</p><h1 className="page-heading mt-2 text-3xl font-semibold text-[var(--primary-strong)] sm:text-[36px]">Keep team spaces in order.</h1><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Create private team workspaces, rename the spaces you manage, and share one-use invitation links. Automatic email delivery and shared-board permissions are not available yet.</p></div>
      <div className="mt-7"><WorkspaceManagement userId={authData.user.id} workspaces={summaries} loadError={workspaceError || memberError || profileError || invitationError ? "Team workspace details could not be loaded. Check your connection and try again." : undefined} /></div>
    </main>
  </div>;
}
