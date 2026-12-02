import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente anónimo sin cookies (rol `anon`, sujeto a RLS): para rutas sin
 * sesión de usuario como el sitemap y las imágenes OG.
 */
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Missing Supabase env vars (see .env.example)");
  return createClient<Database>(env.url, env.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
