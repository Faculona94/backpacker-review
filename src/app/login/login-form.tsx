"use client";

import { useState } from "react";

import { Turnstile } from "@/components/review/turnstile";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";

import { signInWithEmail, signInWithGoogle } from "./actions";

/**
 * Un solo form con un Turnstile para los dos caminos: cada botón manda el
 * mismo token a su Server Action (`formAction`).
 */
export function LoginForm({ next }: { next: string }) {
  const [verified, setVerified] = useState(false);

  return (
    <form className="flex flex-col gap-6">
      <input type="hidden" name="next" value={next} />
      <SubmitButton
        formAction={signInWithGoogle}
        formNoValidate
        variant="outline"
        className="w-full"
        disabled={!verified}
      >
        Continue with Google
      </SubmitButton>

      <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-col gap-3">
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
        <SubmitButton
          formAction={signInWithEmail}
          className="w-full"
          disabled={!verified}
        >
          Email me a link
        </SubmitButton>
      </div>

      <Turnstile resetSignal={0} onVerifiedChange={setVerified} />
    </form>
  );
}
