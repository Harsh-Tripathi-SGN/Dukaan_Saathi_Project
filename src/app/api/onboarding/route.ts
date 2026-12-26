import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import { resetDemoStore } from "@/lib/store/demo-store";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { onboardingSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:onboarding:${user.id}`,
      limit: 30,
      windowMs: 60 * 1000,
    });

    const rawBody = await req.json();

    if (rawBody?.action === "RESET_DEMO") {
      const canResetDemo =
        process.env.NODE_ENV !== "production" &&
        process.env.DUKAAN_DEMO_MODE === "true";
      if (!canResetDemo) {
        throw new AppError("Demo reset is disabled in production.", 403);
      }
      resetDemoStore();
      return NextResponse.json({ ok: true });
    }

    const parsed = onboardingSchema.parse(rawBody);
    const snapshot = await erpService.onboard(user.id, parsed);

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "SHOP_ONBOARDED",
      ipAddress: ip,
    });

    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(error, "Shop setup failed.", "api/onboarding");
  }
}
