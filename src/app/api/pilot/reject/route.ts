import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertJsonContentType,
  assertSameOrigin,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { safeErrorResponse } from "@/lib/security/errors";
import { pilotRejectSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:pilot-reject:${user.id}`,
      limit: 60,
      windowMs: 60 * 1000,
    });

    const parsed = pilotRejectSchema.parse(await req.json());
    await erpService.recordRejection(user.id, parsed);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeErrorResponse(error, "Failed to log rejection.", "api/pilot/reject");
  }
}
