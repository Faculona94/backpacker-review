import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SubmitButton } from "@/components/ui/submit-button";
import { Input } from "@/components/ui/input";
import { getUserId, safeNext } from "@/lib/auth";

import { signInWithEmail, signInWithGoogle } from "./actions";

export const metadata: Metadata = { title: "Log in · BackpackerReview" };

const ERRORS: Record<string, string> = {
  email: "Enter a valid email address.",
  send: "We couldn't send the link. Try again in a minute.",
  google: "Google sign-in isn't available right now. Try the email link.",
  auth: "That link didn't work or has expired. Request a new one.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getUserId()) redirect(next);

  const error = typeof params.error === "string" ? ERRORS[params.error] : null;
  const sent = params.sent === "1";
  // Viene de "Log in to publish" del form de reseña (borrador en localStorage).
  const fromReview = /^\/b\/[^/]+\/review/.test(next);

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Log in</h1>
        <p className="text-base text-muted-foreground">
          You need an account to leave a review. Your name and email are never
          shown.
        </p>
        {fromReview && (
          <p className="text-sm font-semibold">
            Your answers are saved on this device. Open the email link in this
            same browser to publish.
          </p>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-border bg-bad-soft p-4 text-sm font-semibold text-bad"
        >
          {error}
        </p>
      )}

      {sent ? (
        <div
          role="status"
          className="rounded-2xl border border-border bg-good-soft p-4 text-sm text-good"
        >
          <p className="font-semibold">Check your inbox</p>
          <p>We sent you a link to log in. It expires in 1 hour.</p>
        </div>
      ) : (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <SubmitButton variant="outline" className="w-full">
              Continue with Google
            </SubmitButton>
          </form>

          <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>

          <form action={signInWithEmail} className="flex flex-col gap-3">
            <input type="hidden" name="next" value={next} />
            <label htmlFor="email" className="text-sm font-semibold">
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
            <SubmitButton className="w-full">
              Email me a link
            </SubmitButton>
          </form>
        </>
      )}
    </section>
  );
}
