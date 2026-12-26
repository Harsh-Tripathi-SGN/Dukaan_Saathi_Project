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
import { rfqActionSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:rfqs:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const parsed = rfqActionSchema.parse(await req.json());

    if (parsed.action === "create_quote") {
      const result = await erpService.createQuote(user.id, parsed);
      await logSecurityEvent({
        userId: user.id,
        businessId: result.snapshot.business.id,
        eventType: "RFQ_CREATED",
        ipAddress: ip,
        metadata: { quoteId: result.quote.id },
      });
      return NextResponse.json(result);
    }

    if (parsed.action === "add_bid") {
      const snapshot = await erpService.addQuoteBid(user.id, parsed);
      await logSecurityEvent({
        userId: user.id,
        businessId: snapshot.business.id,
        eventType: "RFQ_BID_ADDED",
        ipAddress: ip,
        metadata: { quoteId: parsed.quoteId },
      });
      return NextResponse.json({ snapshot });
    }

    const snapshot = await erpService.awardQuote(user.id, {
      businessId: parsed.businessId,
      quoteId: parsed.quoteId,
      supplierId: parsed.supplierId ?? null,
    });
    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "RFQ_AWARD_UPDATED",
      ipAddress: ip,
      metadata: { quoteId: parsed.quoteId },
    });
    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(error, "Failed to process quote.", "api/rfqs");
  }
}
