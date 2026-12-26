import type { EmailOtpType } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureUserBusinessProvisioned } from "@/lib/auth/server-helpers";

const ALLOWED_NEXT_PATHS = new Set(["/", "/reset-password"]);

function safeNextPath(rawNext: string | null): string {
  if (rawNext && ALLOWED_NEXT_PATHS.has(rawNext)) {
    return rawNext;
  }
  return "/";
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextPath = safeNextPath(url.searchParams.get("next"));

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  let verified = false;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    verified = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    verified = !error;
  }

  if (!verified) {
    return NextResponse.redirect(
      new URL("/login?error=link_expired", url.origin)
    );
  }

  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (data.user) {
    const ownerName =
      (data.user.user_metadata?.ownerName as string | undefined)?.trim() ||
      "Shopkeeper";
    const shopName =
      (data.user.user_metadata?.shopName as string | undefined)?.trim() ||
      "My Shop";
    await ensureUserBusinessProvisioned({
      userId: data.user.id,
      ownerName,
      shopName,
    }).catch(() => null);
  }

  return NextResponse.redirect(new URL(nextPath, url.origin));
}
