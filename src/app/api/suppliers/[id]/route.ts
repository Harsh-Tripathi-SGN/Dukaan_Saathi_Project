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
import { upsertSupplierSchema } from "@/lib/security/schemas";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:supplier-patch:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const { id } = await context.params;
    const parsed = upsertSupplierSchema.parse(await req.json());
    const result = await erpService.upsertSupplier(user.id, {
      ...parsed,
      supplierId: id,
      email: parsed.email === undefined ? undefined : parsed.email || null,
    });

    await logSecurityEvent({
      userId: user.id,
      businessId: result.snapshot.business.id,
      eventType: "SUPPLIER_UPDATED",
      ipAddress: ip,
      metadata: { supplierId: id },
    });

    return NextResponse.json(result);
  } catch (error) {
    return safeErrorResponse(error, "Failed to update supplier.", "api/suppliers/id");
  }
}
