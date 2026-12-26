import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { safeErrorResponse } from "@/lib/security/errors";
import { reversePurchaseSchema } from "@/lib/security/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:reverse:${user.id}`,
      limit: 60,
      windowMs: 60 * 1000,
    });

    const { id } = await context.params;
    const rawBody = await req.json().catch(() => ({}));
    const parsed = reversePurchaseSchema.parse(rawBody);

    const snapshot = await erpService.reversePurchase(
      user.id,
      id,
      parsed.reason,
      parsed.businessId
    );

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "PURCHASE_REVERSED",
      ipAddress: ip,
      metadata: { purchaseId: id },
    });

    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Failed to reverse purchase.",
      "api/purchases/reverse"
    );
  }
}
