import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured, safeNextPath } from "@/lib/supabase/config";

export function AuthScreen({ mode, nextPath, notice }: { mode: "sign-in" | "sign-up" | "forgot-password" | "reset-password"; nextPath?: string; notice?: string }) {
  return (
    <main className="min-h-dvh bg-white text-[var(--ink)]">
      <header className="mx-auto flex h-[76px] w-[min(1120px,calc(100%-40px))] items-center justify-between"><BrandLogo compact /><Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-ink)] hover:text-[var(--primary)]"><ArrowLeft size={14} />Home</Link></header>
      <div className="mx-auto grid min-h-[calc(100dvh-76px)] w-[min(1120px,calc(100%-40px))] items-center gap-12 pb-12 lg:grid-cols-[0.95fr_1.05fr]">
        <aside className="hidden rounded-[28px] bg-[#f3f9f8] p-10 lg:block">
          <p className="text-sm font-semibold text-[var(--accent)]">Your ideas, in one place</p>
          <h2 className="mt-3 max-w-md text-[44px] font-semibold leading-[1.08] tracking-[-0.06em] text-[var(--primary-strong)]">Pick up your board wherever you left it.</h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-[var(--muted-ink)]">Keep working locally as a guest, or sign in to carry your boards between devices.</p>
          <Link href="/board/new" className="mt-6 inline-flex min-h-10 items-center rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--accent-soft)]">Open a guest board</Link>
        </aside>
        <section className="mx-auto w-full max-w-[440px] rounded-[24px] border border-[var(--line)] bg-white p-6 shadow-[0_20px_55px_-40px_rgba(23,60,69,.4)] sm:p-9">
          <AuthForm mode={mode} configured={isSupabaseConfigured()} nextPath={safeNextPath(nextPath)} notice={notice} />
        </section>
      </div>
    </main>
  );
}
