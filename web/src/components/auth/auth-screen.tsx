import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured, safeNextPath } from "@/lib/supabase/config";

export function AuthScreen({ mode, nextPath, notice }: { mode: "sign-in" | "sign-up" | "forgot-password" | "reset-password"; nextPath?: string; notice?: string }) {
  return (
    <main className="min-h-dvh bg-white text-[var(--ink)]">
      <a href="#auth-form" className="skip-link">Skip to sign in</a>
      <header className="site-container flex h-[72px] items-center justify-between"><BrandLogo compact /><Link href="/" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[var(--muted-ink)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><ArrowLeft size={15} aria-hidden="true" />Home</Link></header>
      <div className="site-container grid min-h-[calc(100dvh-72px)] grid-cols-1 items-center gap-9 pb-10 sm:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pb-14">
        <aside className="hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface-soft)] p-8 lg:block xl:p-10">
          <p className="text-sm font-semibold text-[var(--accent)]">Your ideas, in one place</p>
          <h2 className="mt-3 max-w-md text-[clamp(2.3rem,4vw,3rem)] font-semibold leading-[1.08] tracking-[-0.06em] text-[var(--primary-strong)]">Pick up your board wherever you left it.</h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-[var(--muted-ink)]">Guest boards stay on this device. Sign in when you want to use supported cloud board features.</p>
          <Link href="/board/new" className="mt-6 inline-flex min-h-11 items-center rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)]">Open a guest board</Link>
        </aside>
        <section id="auth-form" className="soft-panel mx-auto w-full min-w-0 max-w-[460px] rounded-[24px] bg-white p-6 sm:p-9">
          <AuthForm mode={mode} configured={isSupabaseConfigured()} nextPath={safeNextPath(nextPath)} notice={notice} />
        </section>
      </div>
    </main>
  );
}
