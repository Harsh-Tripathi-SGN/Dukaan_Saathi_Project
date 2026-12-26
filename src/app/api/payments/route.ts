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
import { recordPaymentSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:payment:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const parsed = recordPaymentSchema.parse(await req.json());
    const result = await erpService.recordPayment(user.id, parsed);

    await logSecurityEvent({
      userId: user.id,
      businessId: result.snapshot.business.id,
      eventType: "PAYMENT_RECORDED",
      ipAddress: ip,
      metadata: {
        paymentId: result.payment.id,
        supplierId: parsed.supplierId,
        amount: result.payment.amount,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    return safeErrorResponse(error, "Failed to record payment.", "api/payments");
  }
}
