import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

export function createClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Missing Supabase env vars (see .env.example)");
  return createBrowserClient<Database>(env.url, env.publishableKey);
}
