import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { getUserId } from "@/lib/auth";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
        <Link
          href="/"
          className="text-lg font-extrabold tracking-tight text-foreground"
        >
          Backpacker<span className="text-primary">Review</span>
        </Link>
        <Suspense fallback={<div className="h-9 w-20" />}>
          <AuthButton />
        </Suspense>
      </div>
    </header>
  );
}

async function AuthButton() {
  const userId = getSupabaseEnv() ? await getUserId() : null;
  const isAdmin = userId ? await hasAdminRole(userId) : false;
  return userId ? (
    <div className="flex items-center gap-1">
      {/* Sin lugar a 390px junto a los otros dos; en el teléfono, /admin directo. */}
      {isAdmin && (
        <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
          <Link href="/admin">Admin</Link>
        </Button>
      )}
      <Button asChild variant="ghost" size="sm">
        <Link href="/my-reviews">My reviews</Link>
      </Button>
      <form action={signOut}>
        <Button type="submit" variant="ghost" size="sm">
          Log out
        </Button>
      </form>
    </div>
  ) : (
    <Button asChild variant="ghost" size="sm">
      <Link href="/login">Log in</Link>
    </Button>
  );
}

async function hasAdminRole(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  return data?.role === "admin";
}
