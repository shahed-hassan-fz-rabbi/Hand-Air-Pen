"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, LogOut, Menu, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type SessionState = "checking" | "guest" | "signed-in";

export function MarketingNavActions() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState>(() => isSupabaseConfigured() ? "checking" : "guest");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (active) setSession(!error && data.session ? "signed-in" : "guest");
    }).catch(() => {
      if (active) setSession("guest");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession ? "signed-in" : "guest");
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && menuRef.current) menuRef.current.open = false;
  }, [menuOpen]);

  async function signOut() {
    if (!isSupabaseConfigured() || signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await createSupabaseBrowserClient().auth.signOut();
      if (error) throw error;
      setSession("guest");
      setMenuOpen(false);
      router.refresh();
    } catch {
      setSignOutError("Could not sign out. Check your connection and try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const authenticated = session === "signed-in";
  const authLabel = session === "checking" ? "Checking account" : authenticated ? "Workspace" : "Sign in";
  const authHref = authenticated ? "/workspace" : "/auth/sign-in";

  return <div className="relative flex shrink-0 items-center gap-2 sm:gap-3">
    {session === "checking" ? <span aria-hidden="true" className="hidden h-9 w-[76px] animate-pulse rounded-lg bg-[var(--surface-soft)] lg:block" /> : <Button asChild variant="ghost" size="small" className="hidden lg:inline-flex"><Link href={authHref}>{authenticated && <UserRound size={14} aria-hidden="true" />}{authLabel}</Link></Button>}
    {authenticated && <Button variant="ghost" size="small" className="hidden xl:inline-flex" disabled={signingOut} onClick={() => void signOut()}><LogOut size={14} aria-hidden="true" />{signingOut ? "Signing out…" : "Sign out"}</Button>}
    <Button asChild variant="primary" size="small" className="max-[420px]:hidden"><Link href="/board/new">Start a board <ArrowRight size={15} aria-hidden="true" /></Link></Button>
    <details ref={menuRef} className="relative xl:hidden" onToggle={(event) => setMenuOpen(event.currentTarget.open)}>
      <summary aria-label={menuOpen ? "Close site navigation" : "Open site navigation"} aria-expanded={menuOpen} className="grid h-11 w-11 list-none place-items-center rounded-xl border border-[var(--line)] text-[var(--primary)] hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
        {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
      </summary>
      <nav aria-label="Mobile navigation" className="panel-float absolute right-0 top-12 grid max-h-[calc(100dvh-76px)] w-56 gap-1 overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-2 text-sm font-semibold">
        {[{ href: "/features", label: "Features" }, { href: "/solutions", label: "Solutions" }, { href: "/education", label: "Education" }, { href: "/templates", label: "Templates" }, { href: "/pricing", label: "Pricing" }, { href: "/download", label: "Download" }, { href: "/help", label: "Help center" }].map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{item.label}</Link>)}
        <span aria-hidden="true" className="mx-3 my-1 border-t border-[var(--line)]" />
        {session === "checking" ? <span role="status" className="px-3 py-2.5 text-xs font-medium text-[var(--muted-ink)]">Checking account…</span> : authenticated ? <>
          <Link href="/workspace" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 hover:bg-[var(--accent-soft)]">Workspace</Link>
          <Link href="/account" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 hover:bg-[var(--accent-soft)]">Account settings</Link>
          <button type="button" disabled={signingOut} onClick={() => void signOut()} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] disabled:opacity-50"><LogOut size={15} aria-hidden="true" />{signingOut ? "Signing out…" : "Sign out"}</button>
        </> : <>
          <Link href="/auth/sign-in" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 hover:bg-[var(--accent-soft)]">Sign in</Link>
          <Link href="/auth/sign-up" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 hover:bg-[var(--accent-soft)]">Create account</Link>
        </>}
        <Link href="/board/new" onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center rounded-xl px-3 text-[var(--primary)] hover:bg-[var(--accent-soft)]">Start a board</Link>
      </nav>
    </details>
    {signOutError && <p role="alert" className="absolute right-0 top-12 z-40 w-64 rounded-xl border border-rose-200 bg-white p-3 text-xs leading-5 text-rose-900 shadow-lg">{signOutError}</p>}
  </div>;
}
