import {
  LogOut,
  MessageSquareText,
  Plus,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/login/actions";
import { TrackedLink } from "@/components/analytics/tracked-link";
import { Button } from "@/components/ui/button";
import { getUserId } from "@/lib/auth";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4 lg:max-w-6xl">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-lg font-extrabold tracking-tight text-foreground"
          >
            Backpacker<span className="text-primary">Review</span>
          </Link>
          {/* En mobile estos links van en la barra inferior. */}
          <nav aria-label="Sections" className="hidden items-center gap-1 sm:flex">
            <Button asChild variant="ghost" size="sm">
              <Link href="/map">Map</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/services">Services</Link>
            </Button>
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {/* En mobile el CTA es el botón central de la barra inferior. */}
          {/* Entre sm y lg, solo ícono: con las acciones de admin no entra el texto. */}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="max-sm:hidden max-lg:size-9 max-lg:px-0"
          >
            <TrackedLink
              href="/review/new"
              event="review_cta_click"
              properties={{ placement: "header" }}
              aria-label="Write a review"
            >
              <Plus strokeWidth={2} aria-hidden="true" />
              <span className="max-lg:sr-only">Write a review</span>
            </TrackedLink>
          </Button>
          <Suspense fallback={<div className="h-9 w-20" />}>
            <AuthButton />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function AuthButton() {
  const userId = getSupabaseEnv() ? await getUserId() : null;
  if (!userId) {
    return (
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Log in</Link>
      </Button>
    );
  }
  return <SignedInActions isAdmin={await hasAdminRole(userId)} />;
}

export function SignedInActions({ isAdmin }: { isAdmin: boolean }) {
  // Con 3 acciones (admin) el texto no entra a 390px: debajo de `sm` van solo íconos.
  const compact = isAdmin;
  const buttonClass = cn(compact && "max-sm:size-9 max-sm:px-0");
  return (
    <div className="flex items-center gap-1">
      {isAdmin && (
        <Button asChild variant="ghost" size="sm" className={buttonClass}>
          <Link href="/admin" aria-label="Admin">
            <HeaderLabel icon={ShieldCheck} label="Admin" compact />
          </Link>
        </Button>
      )}
      <Button asChild variant="ghost" size="sm" className={buttonClass}>
        <Link href="/my-reviews" aria-label="My reviews">
          <HeaderLabel
            icon={MessageSquareText}
            label="My reviews"
            compact={compact}
          />
        </Link>
      </Button>
      <form action={signOut}>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className={buttonClass}
          aria-label="Log out"
        >
          <HeaderLabel icon={LogOut} label="Log out" compact={compact} />
        </Button>
      </form>
    </div>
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

/** Texto; en modo compacto, ícono en mobile y texto desde `sm`. */
function HeaderLabel({
  icon: Icon,
  label,
  compact,
}: {
  icon: LucideIcon;
  label: string;
  compact: boolean;
}) {
  if (!compact) return label;
  return (
    <>
      <Icon strokeWidth={1.75} className="size-5 sm:hidden" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </>
  );
}
