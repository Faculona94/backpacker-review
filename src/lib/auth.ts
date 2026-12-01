import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/** Only same-site relative paths; anything else falls back to "/". */
export function safeNext(next: unknown): string {
  if (typeof next !== "string") return "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return "/";
  return next;
}

export async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

export async function requireUser(next: string): Promise<string> {
  const userId = await getUserId();
  if (!userId) redirect(`/login?next=${encodeURIComponent(safeNext(next))}`);
  return userId;
}

/** Non-admins get a 404 so the route's existence isn't revealed. */
export async function requireAdmin(): Promise<string> {
  const userId = await requireUser("/admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (data?.role !== "admin") notFound();
  return userId;
}
