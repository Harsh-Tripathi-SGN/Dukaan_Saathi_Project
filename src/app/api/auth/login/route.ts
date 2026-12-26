import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { loginSchema } from "@/lib/security/schemas";
import {
  ensureUserBusinessProvisioned,
  hashForRateLimit,
  mapAuthError,
} from "@/lib/auth/server-helpers";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);

    const parsed = loginSchema.parse(await req.json());
    const email = parsed.email.toLowerCase();

    await enforceRateLimit({
      key: `auth:login:ip:${ip}`,
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    await enforceRateLimit({
      key: `auth:login:email:${hashForRateLimit(email)}`,
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new AppError("Authentication service is not configured.", 503);
    }

    // Forward the single-use Turnstile token directly to Supabase Auth so it isn't consumed twice
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.password,
      options: parsed.captchaToken
        ? { captchaToken: parsed.captchaToken }
        : undefined,
    });

    if (error || !data.user) {
      await logSecurityEvent({
        eventType: "LOGIN_FAILED",
        ipAddress: ip,
        metadata: { emailHash: hashForRateLimit(email) },
      });
      throw mapAuthError(error?.message || "Invalid login credentials");
    }

    const ownerName =
      (data.user.user_metadata?.ownerName as string | undefined)?.trim() ||
      email.split("@")[0] ||
      "Shopkeeper";
    const shopName =
      (data.user.user_metadata?.shopName as string | undefined)?.trim() ||
      "My Shop";

    const businessId = await ensureUserBusinessProvisioned({
      userId: data.user.id,
      ownerName,
      shopName,
    });

    await logSecurityEvent({
      userId: data.user.id,
      businessId,
      eventType: "LOGIN_SUCCESS",
      ipAddress: ip,
    });

    return NextResponse.json({
      session: {
        userId: data.user.id,
        email: data.user.email || email,
        ownerName,
        shopName,
      },
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to log in right now. Please try again.",
      "auth/login"
    );
  }
}
