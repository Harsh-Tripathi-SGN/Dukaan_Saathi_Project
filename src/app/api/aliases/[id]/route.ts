import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { safeErrorResponse } from "@/lib/security/errors";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:alias-del:${user.id}`,
      limit: 60,
      windowMs: 60 * 1000,
    });

    const { id } = await context.params;
    const businessId = req.nextUrl.searchParams.get("businessId")?.trim() || undefined;
    const snapshot = await erpService.deleteAlias(user.id, id, businessId);

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "ALIAS_DELETED",
      ipAddress: ip,
      metadata: { aliasId: id },
    });

    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Failed to delete alias.",
      "api/aliases:delete"
    );
  }
}
