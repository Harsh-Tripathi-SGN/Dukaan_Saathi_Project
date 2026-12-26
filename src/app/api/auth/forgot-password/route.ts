import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  verifyTurnstileIfEnabled,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { forgotPasswordSchema } from "@/lib/security/schemas";
import {
  hashForRateLimit,
  resolveTrustedRedirectOrigin,
} from "@/lib/auth/server-helpers";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);

    const parsed = forgotPasswordSchema.parse(await req.json());
    const email = parsed.email.toLowerCase();

    await enforceRateLimit({
      key: `auth:forgot:ip:${ip}`,
      limit: 6,
      windowMs: 60 * 60 * 1000,
    });
    await enforceRateLimit({
      key: `auth:forgot:email:${hashForRateLimit(email)}`,
      limit: 4,
      windowMs: 60 * 60 * 1000,
    });

    await verifyTurnstileIfEnabled(parsed.captchaToken, ip);

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new AppError("Authentication service is not configured.", 503);
    }

    const redirectOrigin = resolveTrustedRedirectOrigin(req);
    await supabase.auth
      .resetPasswordForEmail(email, {
        redirectTo: `${redirectOrigin}/auth/callback?next=/reset-password`,
      })
      .catch(() => null);

    await logSecurityEvent({
      eventType: "PASSWORD_RESET_REQUESTED",
      ipAddress: ip,
      metadata: { emailHash: hashForRateLimit(email) },
    });

    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, we sent a password reset link.",
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to request password reset right now.",
      "auth/forgot-password"
    );
  }
}
