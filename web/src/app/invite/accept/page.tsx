import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InvitationAcceptance } from "@/components/account/invitation-acceptance";
import { BrandLogo } from "@/components/layout/brand-logo";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Accept workspace invitation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AcceptInvitationPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  const safeToken = token && /^[a-f0-9]{64}$/.test(token) ? token : "";
  const destination = safeToken ? `/invite/accept?token=${encodeURIComponent(safeToken)}` : "/invite/accept";

  if (!isSupabaseConfigured()) {
    return <InvitationPageFrame><h1 className="page-heading text-2xl font-semibold text-[var(--primary-strong)]">Invitation setup unavailable</h1><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Cloud invitations need a configured Supabase account. Ask the workspace owner to share a new link after account setup.</p><Link href="/board/new" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-4 text-sm font-semibold text-white">Continue as a guest</Link></InvitationPageFrame>;
  }

  if (!safeToken) {
    return <InvitationPageFrame><h1 className="page-heading text-2xl font-semibold text-[var(--primary-strong)]">This invitation link is invalid</h1><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Ask the workspace owner to create a fresh invitation link.</p><Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--primary)]">Return home</Link></InvitationPageFrame>;
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/auth/sign-in?next=${encodeURIComponent(destination)}&notice=${encodeURIComponent("Sign in with the email address that received this invitation.")}`);

  return <InvitationPageFrame><InvitationAcceptance token={safeToken} /></InvitationPageFrame>;
}

function InvitationPageFrame({ children }: { children: ReactNode }) {
  return <main className="min-h-dvh bg-white text-[var(--ink)]"><header className="site-container flex h-[72px] items-center"><BrandLogo compact /></header><section className="site-container grid min-h-[calc(100dvh-72px)] place-items-center pb-10"><div className="soft-panel w-full max-w-[520px] rounded-[24px] bg-white p-6 sm:p-9">{children}</div></section></main>;
}
