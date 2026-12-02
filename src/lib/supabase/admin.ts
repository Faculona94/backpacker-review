import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Cliente con secret key: saltea RLS. Solo en el server, y siempre después de
 * chequear auth y ownership. Se usa para que la auto-moderación fije
 * `reviews.status`, que RLS no deja escribir al usuario.
 */
export function createAdminClient() {
  const env = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!env || !secretKey)
    throw new Error("Missing SUPABASE_SECRET_KEY (see .env.example)");
  return createClient<Database>(env.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
