import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db/prisma";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { AppError, safeErrorResponse } from "@/lib/security/errors";
import { deleteAccountSchema } from "@/lib/security/schemas";

export async function DELETE(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);

    const user = await requireAuthenticatedUser();
    await enforceRateLimit({
      key: `account:delete:user:${user.id}`,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });

    deleteAccountSchema.parse(await req.json());

    const admin = createSupabaseAdminClient();
    if (!admin) {
      throw new AppError(
        "Account deletion requires SUPABASE_SERVICE_ROLE_KEY on the server.",
        503
      );
    }

    const prisma = getPrisma();
    const ownedBusinesses = await prisma.business.findMany({
      where: { ownerUserId: user.id },
      select: { id: true },
    });

    await prisma.business.deleteMany({
      where: { ownerUserId: user.id },
    });

    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      throw new AppError("Could not erase authentication account.", 500);
    }

    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut().catch(() => null);

    await logSecurityEvent({
      eventType: "ACCOUNT_DELETED",
      ipAddress: ip,
      metadata: {
        deletedBusinessCount: ownedBusinesses.length,
      },
    });

    const response = NextResponse.json({ ok: true });
    for (const cookie of req.cookies.getAll()) {
      if (cookie.name.startsWith("sb-")) {
        response.cookies.delete(cookie.name);
      }
    }
    return response;
  } catch (error) {
    return safeErrorResponse(
      error,
      "Unable to delete account right now.",
      "account/delete"
    );
  }
}
