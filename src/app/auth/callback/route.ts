import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeNext } from "@/lib/auth";
import { isDisposableEmail } from "@/lib/auth-rules";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: readonly EmailOtpType[] = ["email", "magiclink", "signup"];

function isOtpType(value: string | null): value is EmailOtpType {
  return OTP_TYPES.some((t) => t === value);
}

/** Handles OAuth/PKCE (`code`) and magic links (`token_hash` + `type`). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && isOtpType(type)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type }))
      .error;
  }

  // Cubre también Google: una cuenta con email descartable no queda logueada.
  if (ok) {
    const { data } = await supabase.auth.getUser();
    if (isDisposableEmail(data.user?.email)) {
      await supabase.auth.signOut();
      return NextResponse.redirect(
        new URL(
          `/login?error=disposable&next=${encodeURIComponent(next)}`,
          origin,
        ),
      );
    }
  }

  const target = ok
    ? next
    : `/login?error=auth&next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(new URL(target, origin));
}
