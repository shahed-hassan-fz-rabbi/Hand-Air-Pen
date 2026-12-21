import { AuthScreen } from "@/components/auth/auth-screen";
import { safeNextPath } from "@/lib/supabase/config";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <AuthScreen mode="sign-up" nextPath={safeNextPath(params.next)} />;
}
