"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Edit3, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type TeamWorkspaceSummary = {
  id: string;
  name: string;
  ownerId: string;
  memberCount: number;
  currentRole: string;
};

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
      <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><UsersRound size={18} aria-hidden="true" /></span><div><h2 className="font-semibold text-[var(--primary-strong)]">Create a team workspace</h2><p className="mt-1 max-w-[620px] text-sm leading-6 text-[var(--muted-ink)]">Create a private workspace record and become its owner. Invitations and shared-board controls are not available yet.</p></div></div>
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
          return <article key={workspace.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              {editingId === workspace.id ? <label className="grid max-w-md gap-1.5 text-xs font-semibold text-[var(--primary)]">Workspace name<input aria-label={`Rename ${workspace.name}`} value={editingName} maxLength={100} onChange={(event) => setEditingName(event.target.value)} className="h-10 rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)]" /></label> : <h3 className="truncate text-sm font-semibold text-[var(--primary-strong)]">{workspace.name}</h3>}
              <p className="mt-1 text-xs text-[var(--muted-ink)]">{workspace.memberCount} active {workspace.memberCount === 1 ? "member" : "members"} · Your role: {workspace.currentRole || "member"}</p>
            </div>
            {canManage && <div className="flex flex-wrap gap-2">
              {editingId === workspace.id ? <><Button variant="primary" size="small" disabled={busy || !editingName.trim()} onClick={() => void renameWorkspace(workspace.id)}>{busy ? "Saving…" : "Save name"}</Button><Button variant="secondary" size="small" onClick={() => setEditingId(null)}>Cancel</Button></> : <Button variant="secondary" size="small" onClick={() => { setEditingId(workspace.id); setEditingName(workspace.name); }}><Edit3 size={14} aria-hidden="true" />Rename</Button>}
            </div>}
          </article>;
        })}
      </div>}
    </section>
    <p className="rounded-xl bg-[var(--surface-soft)] p-4 text-xs leading-5 text-[var(--quiet-ink)]">Email invitations, member-role changes, shared board access, and workspace deletion are unavailable until the related delivery and access-management flows are finished.</p>
  </div>;
}
