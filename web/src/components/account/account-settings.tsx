"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CloudUpload, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listBoards, setBoardCloudState } from "@/lib/board-store";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { importLocalBoardToCloud, loadCloudBoard } from "@/lib/supabase/boards";

export function AccountSettings({ userId, email, displayName }: { userId: string; email: string; displayName: string }) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletePhrase, setDeletePhrase] = useState("");

  async function saveProfile() {
    setBusy(true); setError(""); setMessage("");
    const { error: saveError } = await createSupabaseBrowserClient().from("profiles").upsert({ id: userId, display_name: name.trim() }, { onConflict: "id" });
    if (saveError) setError("Profile changes could not be saved.");
    else setMessage("Profile saved.");
    setBusy(false);
  }

  async function migrateBoards() {
    setBusy(true); setError(""); setMessage("");
    try {
      const boards = (await listBoards()).filter((board) => !board.cloudId);
      if (!boards.length) { setMessage("All available browser boards are already linked to your account."); return; }
      let imported = 0;
      for (const board of boards) {
        const cloudId = await importLocalBoardToCloud(board.id, board.document);
        const cloudBoard = await loadCloudBoard(cloudId);
        if (!cloudBoard) throw new Error("An imported board could not be reopened. Try importing again.");
        await setBoardCloudState(board.id, cloudId, cloudBoard.revision);
        imported += 1;
      }
      setMessage(`${imported} board${imported === 1 ? "" : "s"} added to your private cloud workspace. Local copies remain on this device.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Some boards could not be imported.");
    } finally { setBusy(false); }
  }

  async function signOut() {
    await createSupabaseBrowserClient().auth.signOut();
    router.replace("/auth/sign-in");
    router.refresh();
  }

  async function deleteAccount() {
    if (deletePhrase !== "DELETE") return;
    setBusy(true); setError(""); setMessage("");
    const supabase = createSupabaseBrowserClient();
    const { error: deleteError } = await supabase.rpc("delete_my_account");
    if (deleteError) {
      setError(deleteError.message.includes("Sign in again") ? "For account safety, sign out and sign back in before deleting your account." : "Account deletion could not be completed. Please try again.");
      setBusy(false);
      return;
    }
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return <div className="space-y-5">
    <section className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><ShieldCheck size={18} /></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Profile</h2><p className="mt-1 text-sm text-[var(--muted-ink)]">Signed in as {email}</p></div></div>
      <label className="mt-5 block text-xs font-semibold text-[var(--primary)]">Display name<input maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 h-11 w-full max-w-lg rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none focus:border-[var(--accent)]" /></label>
      <Button variant="primary" className="mt-4" disabled={busy || !name.trim()} onClick={() => void saveProfile()}>Save profile<ArrowRight size={15} /></Button>
    </section>
    <section className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><CloudUpload size={18} /></div><div><h2 className="font-semibold text-[var(--primary-strong)]">Move browser boards to cloud</h2><p className="mt-1 max-w-xl text-sm leading-6 text-[var(--muted-ink)]">Each board is uploaded through your signed-in session and access policies. Existing device copies are kept for offline use; imports can be retried safely.</p></div></div>
      <Button variant="secondary" className="mt-5" disabled={busy} onClick={() => void migrateBoards()}>Import local boards</Button>
    </section>
    {message && <p role="status" className="rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] p-3 text-sm text-[var(--primary-strong)]">{message}</p>}
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
    <section className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6"><h2 className="font-semibold text-[var(--primary-strong)]">Session</h2><p className="mt-1 text-sm text-[var(--muted-ink)]">You can sign out on this device at any time.</p><Button variant="secondary" className="mt-4" onClick={() => void signOut()}><LogOut size={15} />Sign out</Button></section>
    <section className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6"><h2 className="font-semibold text-rose-900">Delete account</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-rose-800">This permanently deletes your cloud profile, workspaces, boards, and account data. Your browser’s offline board copies are not changed. Recent sign-in is required.</p><label className="mt-4 block text-xs font-semibold text-rose-900">Type DELETE to continue<input value={deletePhrase} onChange={(event) => setDeletePhrase(event.target.value)} className="mt-1.5 h-10 w-full max-w-xs rounded-xl border border-rose-200 px-3 text-sm" /></label><Button variant="secondary" className="mt-3 border-rose-200 text-rose-900 hover:bg-rose-50" disabled={busy || deletePhrase !== "DELETE"} onClick={() => void deleteAccount()}><Trash2 size={15} />Delete my account</Button></section>
  </div>;
}
