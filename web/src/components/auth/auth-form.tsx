"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ArrowRight, Globe2, KeyRound, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

const details: Record<AuthMode, { title: string; description: string; action: string }> = {
  "sign-in": { title: "Welcome back", description: "Sign in to open your boards across devices.", action: "Sign in" },
  "sign-up": { title: "Create your account", description: "Your local boards stay on this device until you choose to import them.", action: "Create account" },
  "forgot-password": { title: "Reset your password", description: "We’ll send a recovery link if an account matches that email.", action: "Send recovery link" },
  "reset-password": { title: "Choose a new password", description: "Use at least eight characters, then sign in again.", action: "Save new password" },
};

export function AuthForm({ mode, configured, nextPath = "/account", notice }: { mode: AuthMode; configured: boolean; nextPath?: string; notice?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(notice ?? "");
  const [error, setError] = useState("");
  const detail = details[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      if (mode === "sign-in") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw new Error("That email and password combination could not sign in.");
        router.replace(nextPath);
        router.refresh();
      } else if (mode === "sign-up") {
        const { error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo },
        });
        if (authError) throw authError;
        setMessage("Check your email for a verification link. Your device boards remain available while you verify.");
      } else if (mode === "forgot-password") {
        await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password` });
        setMessage("If an account matches that email, a recovery link is on its way.");
      } else {
        if (password.length < 8) throw new Error("Choose a password with at least eight characters.");
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw new Error("The recovery link may have expired. Request a new one and try again.");
        setPassword("");
        setMessage("Password updated. You can continue to your account.");
        router.replace(nextPath);
        router.refresh();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The request could not be completed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (!configured) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: authError } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
      if (authError) throw authError;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google sign-in could not start.");
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="page-heading text-2xl font-semibold text-[var(--primary-strong)] sm:text-[28px]">{detail.title}</h1>
      <p className="mt-2 text-sm leading-6 text-[var(--muted-ink)]">{detail.description}</p>

      {!configured && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950" role="status">Cloud account setup is not connected yet. Guest boards continue to work. Configure the Supabase URL and publishable key to enable account actions.</div>}
      {message && <div className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] px-4 py-3 text-sm leading-6 text-[var(--primary-strong)]" role="status">{message}</div>}
      {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-900" role="alert">{error}</div>}

      {mode === "sign-in" && <Button type="button" variant="secondary" className="mt-6 w-full" disabled={!configured || busy} onClick={() => void signInWithGoogle()}><Globe2 size={16} aria-hidden="true" />Continue with Google</Button>}

      <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
        {mode === "sign-up" && <label className="block text-xs font-semibold text-[var(--primary)]">Your name<input name="name" autoComplete="name" maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_rgba(38,156,147,.12)]" /></label>}
        {mode !== "reset-password" && <label className="block text-xs font-semibold text-[var(--primary)]">Email address<input name="email" autoComplete="email" spellCheck={false} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_rgba(38,156,147,.12)]" /></label>}
        {(mode === "sign-in" || mode === "sign-up" || mode === "reset-password") && <label className="block text-xs font-semibold text-[var(--primary)]">{mode === "reset-password" ? "New password" : "Password"}<input name="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm font-normal text-[var(--ink)] outline-none transition-[border-color,box-shadow] focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_rgba(38,156,147,.12)]" /></label>}
        <Button type="submit" variant="primary" className="w-full min-h-11" disabled={!configured || busy}>{busy ? "Working…" : detail.action}<ArrowRight size={15} aria-hidden="true" /></Button>
      </form>

      <div className="mt-5 grid grid-cols-2 items-center gap-x-3 gap-y-3 text-xs text-[var(--muted-ink)]">
        {mode === "sign-in" && <><Link className="font-semibold text-[var(--primary)] hover:underline" href="/auth/forgot-password">Forgot password?</Link><Link className="font-semibold text-[var(--primary)] hover:underline" href={`/auth/sign-up?next=${encodeURIComponent(nextPath)}`}>Create an account</Link></>}
        {mode === "sign-up" && <Link className="font-semibold text-[var(--primary)] hover:underline" href={`/auth/sign-in?next=${encodeURIComponent(nextPath)}`}>Already have an account? Sign in</Link>}
        {(mode === "forgot-password" || mode === "reset-password") && <Link className="font-semibold text-[var(--primary)] hover:underline" href="/auth/sign-in"><KeyRound className="mr-1 inline" size={13} />Back to sign in</Link>}
        {mode !== "reset-password" && <Link className="font-semibold text-[var(--primary)] hover:underline" href="/board/new">Try as a guest</Link>}
      </div>
      {mode === "sign-up" && <p className="mt-5 text-[11px] leading-5 text-[var(--quiet-ink)]">Your guest boards remain available on this device. You can import them to your account later.</p>}
      {mode === "forgot-password" && <div className="mt-5 flex items-center gap-2 text-[11px] leading-5 text-[var(--quiet-ink)]"><Mail size={14} aria-hidden="true" />For privacy, we don’t reveal whether an email has an account.</div>}
    </div>
  );
}
