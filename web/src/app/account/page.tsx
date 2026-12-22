import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { AccountSettings } from "@/components/account/account-settings";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AccountPage() {
  if (!isSupabaseConfigured()) return <AuthScreen mode="sign-in" notice="Cloud accounts are scaffolded. Start the local Supabase stack and configure its public URL and key to use account settings." />;
  const supabase = await createSupabaseServerClient();
  const { data: authData, error } = await supabase.auth.getUser();
  if (error || !authData.user) redirect("/auth/sign-in?next=%2Faccount");
  const { data: profile } = await supabase.from("profiles").select("display_name, locale").eq("id", authData.user.id).maybeSingle();
  return (
    <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--ink)]">
      <a href="#account-content" className="skip-link">Skip to account settings</a>
      <header className="flex h-16 items-center justify-between border-b border-[var(--line)] bg-white px-4 sm:px-7"><BrandLogo compact /><Link href="/workspace" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--accent-soft)]">Back to workspace<ArrowUpRight size={14} aria-hidden="true" /></Link></header>
      <main id="account-content" className="mx-auto max-w-[980px] px-4 py-8 sm:px-8 sm:py-11"><div className="max-w-[700px]"><p className="text-sm font-semibold text-[var(--accent)]">Account settings</p><h1 className="page-heading mt-2 text-3xl font-semibold text-[var(--primary-strong)] sm:text-[36px]">Profile and cloud boards</h1><p className="mt-3 text-sm leading-6 text-[var(--muted-ink)]">Your browser boards stay available offline. Import a copy to your private cloud workspace when you’re ready.</p></div><div className="mt-7"><AccountSettings userId={authData.user.id} email={authData.user.email ?? ""} displayName={profile?.display_name ?? String(authData.user.user_metadata.full_name ?? "")} /></div></main>
    </div>
  );
}
