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
import { confirmPurchaseSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:purchase:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const parsed = confirmPurchaseSchema.parse(await req.json());
    const result = await erpService.confirmPurchase(user.id, parsed);

    await logSecurityEvent({
      userId: user.id,
      businessId: result.purchase.businessId,
      eventType: "PURCHASE_CREATED",
      ipAddress: ip,
      metadata: {
        purchaseId: result.purchase.id,
        itemCount: parsed.items.length,
        totalAmount: result.purchase.totalAmount,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    return safeErrorResponse(error, "Failed to save purchase.", "api/purchases");
  }
}
