import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { resetPasswordSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);

    const user = await requireAuthenticatedUser();
    await enforceRateLimit({
      key: `auth:reset:user:${user.id}`,
      limit: 6,
      windowMs: 60 * 60 * 1000,
    });

    const parsed = resetPasswordSchema.parse(await req.json());
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      throw new AppError("Authentication service is not configured.", 503);
    }

    const { error } = await supabase.auth.updateUser({
      password: parsed.password,
    });
    if (error) {
      throw new AppError("Unable to update password. Request a fresh reset link.", 400);
    }

    await logSecurityEvent({
      userId: user.id,
      eventType: "PASSWORD_UPDATED",
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to update password right now.",
      "auth/reset-password"
    );
  }
}
