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
import { aliasCreateSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:alias-create:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const parsed = aliasCreateSchema.parse(await req.json());
    const snapshot = await erpService.createAlias(user.id, parsed);

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "ALIAS_CREATED",
      ipAddress: ip,
      metadata: { targetType: parsed.targetType },
    });

    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Failed to save memory alias.",
      "api/aliases:post"
    );
  }
}
