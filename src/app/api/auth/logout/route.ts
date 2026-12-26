import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertSameOrigin,
  getAuthenticatedUser,
  getTrustedClientIp,
} from "@/lib/security/guard";
import { logSecurityEvent } from "@/lib/security/audit-log";
import { safeErrorResponse } from "@/lib/security/errors";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    const user = await getAuthenticatedUser();
    const supabase = await createSupabaseServerClient();

    if (supabase) {
      await supabase.auth.signOut().catch(() => null);
    }

    if (user) {
      await logSecurityEvent({
        userId: user.id,
        eventType: "LOGOUT",
        ipAddress: ip,
      });
    }

    const response = NextResponse.json({ ok: true });
    for (const cookie of req.cookies.getAll()) {
      if (cookie.name.startsWith("sb-")) {
        response.cookies.delete(cookie.name);
      }
    }
    return response;
  } catch (error) {
    return safeErrorResponse(error, "Could not log out cleanly.", "auth/logout");
  }
}
