"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { safeNext } from "@/lib/auth";
import { isDisposableEmail } from "@/lib/auth-rules";
import { createClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/turnstile";

async function callbackUrl(next: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const origin = h.get("origin") ?? `${proto}://${host}`;
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

function loginUrl(params: Record<string, string>) {
  return `/login?${new URLSearchParams(params).toString()}`;
}

/** Turnstile en los dos caminos de login (anti-spam de cuentas). */
async function passedCaptcha(formData: FormData) {
  const token = formData.get("cf-turnstile-response");
  return typeof token === "string" && (await verifyTurnstile(token));
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next"));
  if (!(await passedCaptcha(formData))) {
    redirect(loginUrl({ error: "captcha", next }));
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(next) },
  });
  if (error || !data.url) redirect(loginUrl({ error: "google", next }));
  redirect(data.url);
}

const emailSchema = z.object({ email: z.email().max(320) });

export async function signInWithEmail(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const parsed = emailSchema.safeParse({
    email: String(formData.get("email") ?? "").trim(),
  });
  if (!parsed.success) redirect(loginUrl({ error: "email", next }));
  if (isDisposableEmail(parsed.data.email)) {
    redirect(loginUrl({ error: "disposable", next }));
  }
  if (!(await passedCaptcha(formData))) {
    redirect(loginUrl({ error: "captcha", next }));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: await callbackUrl(next) },
  });
  if (error) redirect(loginUrl({ error: "send", next }));
  redirect(loginUrl({ sent: "1", next }));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
