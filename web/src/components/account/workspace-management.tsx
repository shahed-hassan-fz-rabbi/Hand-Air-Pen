"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Edit3, Mail, Trash2, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type TeamWorkspaceSummary = {
  id: string;
  name: string;
  ownerId: string;
  memberCount: number;
  currentRole: string;
  invitations: TeamInvitationSummary[];
};

type TeamInvitationSummary = { id: string; email: string; role: string; expiresAt: string };
type InvitationRole = "editor" | "commenter" | "viewer";

export function WorkspaceManagement({ userId, workspaces, loadError }: { userId: string; workspaces: TeamWorkspaceSummary[]; loadError?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(loadError ?? "");

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 100 || busy) return;
    setBusy(true); setError(""); setMessage("");
    const { data, error: createError } = await createSupabaseBrowserClient().rpc("create_team_workspace", { p_name: cleanName });
    if (createError || typeof data !== "string") {
      setError("The team workspace could not be created. Check your connection and try again.");
    } else {
      setName(""); setMessage("Team workspace created."); router.refresh();
    }
    setBusy(false);
  }

  async function renameWorkspace(workspaceId: string) {
    const cleanName = editingName.trim();
    if (!cleanName || cleanName.length > 100 || busy) return;
    setBusy(true); setError(""); setMessage("");
    const { error: renameError } = await createSupabaseBrowserClient().rpc("rename_team_workspace", { p_workspace_id: workspaceId, p_name: cleanName });
    if (renameError) setError("This workspace could not be renamed. Your role may not allow that change.");
    else { setEditingId(null); setMessage("Workspace name saved."); router.refresh(); }
    setBusy(false);
  }

  return <div className="grid gap-5">
    <section className="soft-panel rounded-2xl p-5 sm:p-6">
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><UsersRound size={18} aria-hidden="true" /></span><div><h2 className="font-semibold text-[var(--primary-strong)]">Create a team workspace</h2><p className="mt-1 max-w-[620px] text-sm leading-6 text-[var(--muted-ink)]">Create a private workspace record and become its owner. After creation, you can make one-use invite links for teammates; shared-board controls are still unavailable.</p></div></div>
      <form onSubmit={(event) => void createWorkspace(event)} className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="grid flex-1 gap-1.5 text-xs font-semibold text-[var(--primary)]">Workspace name<input name="workspaceName" autoComplete="organization" maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Design team" className="h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[#269c9320]" /></label>
        <Button type="submit" variant="primary" className="min-h-11 sm:shrink-0" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Create workspace"}<ArrowRight size={15} aria-hidden="true" /></Button>
      </form>
    </section>

    {message && <p role="status" aria-live="polite" className="rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] p-3 text-sm text-[var(--primary-strong)]">{message}</p>}
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

    <section aria-labelledby="team-workspaces-title">
      <div className="flex items-end justify-between gap-4 border-b border-[var(--line)] pb-3"><div><h2 id="team-workspaces-title" className="text-sm font-semibold text-[var(--primary-strong)]">Your team workspaces</h2><p className="mt-1 text-xs text-[var(--quiet-ink)]">Only accepted members can see a workspace.</p></div><span className="text-xs tabular-nums text-[var(--quiet-ink)]">{workspaces.length} {workspaces.length === 1 ? "workspace" : "workspaces"}</span></div>
      {workspaces.length === 0 ? <div className="mt-4 rounded-2xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] p-5"><p className="text-sm font-semibold text-[var(--primary-strong)]">No team workspaces yet</p><p className="mt-1 text-sm leading-6 text-[var(--muted-ink)]">Create one when you are ready. It remains private to its accepted members.</p></div> : <div className="divide-y divide-[var(--line)]">
        {workspaces.map((workspace) => {
          const canManage = workspace.ownerId === userId || workspace.currentRole === "owner" || workspace.currentRole === "admin";
          return <article key={workspace.id} className="grid gap-4 border-b border-[var(--line)] py-4 last:border-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                {editingId === workspace.id ? <label className="grid max-w-md gap-1.5 text-xs font-semibold text-[var(--primary)]">Workspace name<input aria-label={`Rename ${workspace.name}`} value={editingName} maxLength={100} onChange={(event) => setEditingName(event.target.value)} className="h-10 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)]" /></label> : <h3 className="truncate text-sm font-semibold text-[var(--primary-strong)]">{workspace.name}</h3>}
                <p className="mt-1 text-xs text-[var(--muted-ink)]">{workspace.memberCount} active {workspace.memberCount === 1 ? "member" : "members"} · Your role: {workspace.currentRole || "member"}</p>
              </div>
              {canManage && <div className="flex flex-wrap gap-2">
                {editingId === workspace.id ? <><Button variant="primary" size="small" disabled={busy || !editingName.trim()} onClick={() => void renameWorkspace(workspace.id)}>{busy ? "Saving…" : "Save name"}</Button><Button variant="secondary" size="small" onClick={() => setEditingId(null)}>Cancel</Button></> : <Button variant="secondary" size="small" onClick={() => { setEditingId(workspace.id); setEditingName(workspace.name); }}><Edit3 size={14} aria-hidden="true" />Rename</Button>}
              </div>}
            </div>
            {canManage && <WorkspaceInvitations workspaceId={workspace.id} workspaceName={workspace.name} invitations={workspace.invitations} />}
          </article>;
        })}
      </div>}
    </section>
    <p className="rounded-xl bg-[var(--surface-soft)] p-4 text-xs leading-5 text-[var(--quiet-ink)]">Invite links can be shared manually. Automatic email delivery, member-role changes, shared board access, and workspace deletion are not available yet.</p>
  </div>;
}

function WorkspaceInvitations({ workspaceId, workspaceName, invitations }: { workspaceId: string; workspaceName: string; invitations: TeamInvitationSummary[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setStatus(""); setInviteLink(""); setCopied(false);
    const { data, error: createError } = await createSupabaseBrowserClient().rpc("create_workspace_invitation", {
      p_workspace_id: workspaceId,
      p_email: email.trim(),
      p_role: role,
    });
    if (createError || typeof data !== "string" || !/^[a-f0-9]{64}$/.test(data)) {
      setError("The invitation could not be created. Check the address, your role, and your connection.");
    } else {
      const url = new URL("/invite/accept", window.location.origin);
      url.searchParams.set("token", data);
      setInviteLink(url.toString());
      setEmail("");
      setStatus("Invitation link created. Share it privately with the invited email address.");
      router.refresh();
    }
    setBusy(false);
  }

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setError("");
    } catch {
      setError("Clipboard access is unavailable. Select and copy the invitation link below.");
    }
  }

  async function revokeInvitation(id: string) {
    setBusy(true); setError(""); setStatus("");
    const { error: revokeError } = await createSupabaseBrowserClient().from("invitations").delete().eq("id", id);
    if (revokeError) setError("That invitation could not be revoked. Check your permissions and connection.");
    else { setInviteLink(""); setCopied(false); setStatus("Invitation revoked."); router.refresh(); }
    setBusy(false);
  }

  return <section aria-label={`Invitations for ${workspaceName}`} className="rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] p-4 sm:p-5">
    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--primary-strong)]"><Mail size={16} aria-hidden="true" />Invite a teammate</div>
    <p className="mt-1 text-xs leading-5 text-[var(--muted-ink)]">Create a seven-day link for an email address. Email delivery is not configured, so share the copied link through a private channel.</p>
    <form onSubmit={(event) => void createInvitation(event)} className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_auto] sm:items-end">
      <label className="grid gap-1.5 text-xs font-semibold text-[var(--primary)]">Teammate email<input type="email" autoComplete="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" className="h-10 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[#269c9320]" /></label>
      <label className="grid gap-1.5 text-xs font-semibold text-[var(--primary)]">Access role<select value={role} onChange={(event) => setRole(event.target.value as InvitationRole)} className="h-10 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)]"><option value="editor">Editor</option><option value="commenter">Commenter</option><option value="viewer">Viewer</option></select></label>
      <Button type="submit" variant="primary" className="min-h-10" disabled={busy || !email.trim()}>{busy ? "Working…" : "Create invite"}<ArrowRight size={14} aria-hidden="true" /></Button>
    </form>
    {inviteLink && <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="grid min-w-0 gap-1 text-xs font-semibold text-[var(--primary)]">Invitation link<input readOnly value={inviteLink} onFocus={(event) => event.currentTarget.select()} className="h-10 min-w-0 rounded-xl border border-[var(--line)] bg-white px-3 text-xs font-normal text-[var(--ink)]" /></label><Button variant="secondary" className="min-h-10 sm:self-end" onClick={() => void copyInviteLink()}><Copy size={14} aria-hidden="true" />{copied ? "Copied" : "Copy link"}</Button></div>}
    {invitations.length > 0 && <div className="mt-4 border-t border-[var(--line)] pt-3"><h4 className="text-xs font-semibold text-[var(--primary)]">Pending invitations</h4><ul className="mt-2 grid gap-2">{invitations.map((invitation) => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2"><span className="min-w-0 flex-1 text-xs text-[var(--ink)]"><span className="block truncate font-semibold">{invitation.email}</span><span className="mt-0.5 block text-[var(--quiet-ink)]">{invitation.role} · expires {invitation.expiresAt.slice(0, 10)}</span></span><Button variant="ghost" size="small" aria-label={`Revoke invitation for ${invitation.email}`} disabled={busy} onClick={() => void revokeInvitation(invitation.id)}><Trash2 size={14} aria-hidden="true" />Revoke</Button></li>)}</ul></div>}
    {status && <p role="status" aria-live="polite" className="mt-3 text-xs text-[var(--primary)]">{status}</p>}
    {error && <p role="alert" className="mt-3 text-xs text-rose-800">{error}</p>}
  </section>;
}
