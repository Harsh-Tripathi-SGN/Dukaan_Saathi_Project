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
import { adjustInventorySchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:inventory:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const parsed = adjustInventorySchema.parse(await req.json());
    const snapshot = await erpService.adjustStock(user.id, parsed);

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "STOCK_ADJUSTED",
      ipAddress: ip,
      metadata: { productId: parsed.productId || "new", newStock: parsed.newStock },
    });

    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(error, "Failed to update stock.", "api/inventory");
  }
}
