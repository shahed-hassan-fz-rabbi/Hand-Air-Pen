import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { AccountSettings } from "@/components/account/account-settings";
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
      <header className="flex h-[68px] items-center justify-between border-b border-[var(--line)] bg-white px-5 sm:px-8"><BrandLogo compact /><Link href="/workspace" className="rounded-lg px-3 py-2 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--accent-soft)]">Workspace</Link></header>
      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12"><p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--accent)]">Your account</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.05em] text-[var(--primary-strong)]">Profile and cloud boards</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted-ink)]">Your browser boards remain available offline. Import them to your private cloud workspace when you’re ready.</p><div className="mt-8"><AccountSettings userId={authData.user.id} email={authData.user.email ?? ""} displayName={profile?.display_name ?? String(authData.user.user_metadata.full_name ?? "")} /></div></main>
    </div>
  );
}
