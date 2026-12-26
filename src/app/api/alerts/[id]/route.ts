import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import {
  assertJsonContentType,
  assertSameOrigin,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { safeErrorResponse } from "@/lib/security/errors";
import { alertActionSchema } from "@/lib/security/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `mut:alert:${user.id}`,
      limit: 120,
      windowMs: 60 * 1000,
    });

    const { id } = await context.params;
    const parsed = alertActionSchema.parse(await req.json());
    const snapshot = await erpService.actOnAlert(
      user.id,
      id,
      parsed.action,
      parsed.businessId
    );
    return NextResponse.json({ snapshot });
  } catch (error) {
    return safeErrorResponse(error, "Failed to update alert.", "api/alerts");
  }
}
