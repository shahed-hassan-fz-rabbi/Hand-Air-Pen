import { AuthScreen } from "@/components/auth/auth-screen";
import { safeNextPath } from "@/lib/supabase/config";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string; error?: string }> }) {
  const params = await searchParams;
  const notice = params.notice === "signed-out" ? "You are signed out." : params.error === "callback" ? "That sign-in link could not be completed. Request a fresh link and try again." : undefined;
  return <AuthScreen mode="sign-in" nextPath={safeNextPath(params.next)} notice={notice} />;
}
