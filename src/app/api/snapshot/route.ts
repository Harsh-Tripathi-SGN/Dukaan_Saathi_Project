import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { safeErrorResponse } from "@/lib/security/errors";
import { snapshotSwitchSchema } from "@/lib/security/schemas";
import { logSecurityEvent } from "@/lib/security/audit-log";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const ip = getTrustedClientIp(req);
    await enforceRateLimit({
      key: `snapshot:read:${user.id}:${ip}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const businessId = req.nextUrl.searchParams.get("businessId")?.trim() || undefined;
    const snapshot = await erpService.getSnapshot(user.id, businessId, {
      ownerName: user.ownerName,
      shopName: user.shopName,
    });
    return NextResponse.json(snapshot);
  } catch (error) {
    return safeErrorResponse(error, "Failed to load shop data.", "api/snapshot:get");
  }
}

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `snapshot:switch:${user.id}`,
      limit: 60,
      windowMs: 60 * 1000,
    });

    const parsed = snapshotSwitchSchema.parse(await req.json());
    const snapshot = await erpService.switchBusiness(user.id, parsed.businessId);

    await logSecurityEvent({
      userId: user.id,
      businessId: snapshot.business.id,
      eventType: "SHOP_SWITCHED",
      ipAddress: ip,
    });

    return NextResponse.json(snapshot);
  } catch (error) {
    return safeErrorResponse(error, "Failed to switch shop.", "api/snapshot:post");
  }
}
