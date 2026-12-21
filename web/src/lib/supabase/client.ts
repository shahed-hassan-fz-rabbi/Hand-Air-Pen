import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

let client: SupabaseClient | null = null;

export function createSupabaseBrowserClient(): SupabaseClient {
  if (client) return client;
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Cloud account features need the Supabase URL and publishable key in web/.env.local.");
  client = createBrowserClient(config.url, config.publishableKey);
  return client;
}
