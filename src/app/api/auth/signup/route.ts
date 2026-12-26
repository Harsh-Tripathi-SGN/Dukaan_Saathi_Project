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
import { signupSchema } from "@/lib/security/schemas";
import {
  ensureUserBusinessProvisioned,
  hashForRateLimit,
  mapAuthError,
  resolveTrustedRedirectOrigin,
} from "@/lib/auth/server-helpers";

const GENERIC_CONFIRM_MESSAGE =
  "If this email isn't registered yet, check your inbox for a confirmation link. Already registered? Try logging in or resetting your password.";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);

    const parsed = signupSchema.parse(await req.json());
    const email = parsed.email.toLowerCase();

    await enforceRateLimit({
      key: `auth:signup:ip:${ip}`,
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    await enforceRateLimit({
      key: `auth:signup:email:${hashForRateLimit(email)}`,
      limit: 6,
      windowMs: 60 * 60 * 1000,
    });

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new AppError("Authentication service is not configured.", 503);
    }

    const redirectOrigin = resolveTrustedRedirectOrigin(req);

    // Forward the single-use Turnstile token directly to Supabase Auth so it isn't consumed twice
    const { data, error } = await supabase.auth.signUp({
      email,
      password: parsed.password,
      options: {
        data: {
          ownerName: parsed.ownerName,
          shopName: parsed.shopName,
        },
        emailRedirectTo: `${redirectOrigin}/auth/callback`,
        ...(parsed.captchaToken ? { captchaToken: parsed.captchaToken } : {}),
      },
    });

    if (error) {
      // Prevent account enumeration on duplicate-email signups
      if (/already/i.test(error.message)) {
        await logSecurityEvent({
          eventType: "SIGNUP_EXISTING_EMAIL",
          ipAddress: ip,
          metadata: { emailHash: hashForRateLimit(email) },
        });
        return NextResponse.json({
          needsEmailConfirm: true,
          email,
          message: GENERIC_CONFIRM_MESSAGE,
        });
      }
      throw mapAuthError(error.message);
    }

    // Supabase returns empty identities array when email already exists with confirmation enabled
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      await logSecurityEvent({
        eventType: "SIGNUP_EXISTING_EMAIL",
        ipAddress: ip,
        metadata: { emailHash: hashForRateLimit(email) },
      });
      return NextResponse.json({
        needsEmailConfirm: true,
        email,
        message: GENERIC_CONFIRM_MESSAGE,
      });
    }

    if (!data.session || !data.user) {
      await logSecurityEvent({
        userId: data.user?.id ?? null,
        eventType: "SIGNUP_CONFIRM_SENT",
        ipAddress: ip,
      });
      return NextResponse.json({
        needsEmailConfirm: true,
        email,
        message: GENERIC_CONFIRM_MESSAGE,
      });
    }

    const businessId = await ensureUserBusinessProvisioned({
      userId: data.user.id,
      ownerName: parsed.ownerName,
      shopName: parsed.shopName,
    });

    await logSecurityEvent({
      userId: data.user.id,
      businessId,
      eventType: "SIGNUP_COMPLETE",
      ipAddress: ip,
    });

    return NextResponse.json({
      session: {
        userId: data.user.id,
        email: data.user.email || email,
        ownerName: parsed.ownerName,
        shopName: parsed.shopName,
      },
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to create account right now. Please try again.",
      "auth/signup"
    );
  }
}
