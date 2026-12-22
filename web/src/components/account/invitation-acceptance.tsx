"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function InvitationAcceptance({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    if (busy) return;
    setBusy(true); setError("");
    const { data, error: acceptError } = await createSupabaseBrowserClient().rpc("accept_workspace_invitation", { p_token: token });
    if (acceptError || typeof data !== "string") {
      setError("This link may have expired, already been used, or been sent to another email address. Ask the owner for a fresh invitation.");
      setBusy(false);
      return;
    }
    router.replace("/account/workspaces");
    router.refresh();
  }

  return <>
    <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><UsersRound size={20} aria-hidden="true" /></span>
    <p className="mt-5 text-sm font-semibold text-[var(--accent)]">Likhio team invitation</p>
    <h1 className="page-heading mt-2 text-2xl font-semibold text-[var(--primary-strong)]">Join a workspace</h1>
    <p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Accept this invitation with the email address it was sent to. The link can only be used once and expires after seven days.</p>
    {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-5 text-rose-900">{error}</p>}
    <Button variant="primary" className="mt-6 min-h-11 w-full" disabled={busy} onClick={() => void accept()}>{busy ? "Joining…" : "Accept invitation"}<ArrowRight size={15} aria-hidden="true" /></Button>
  </>;
}
