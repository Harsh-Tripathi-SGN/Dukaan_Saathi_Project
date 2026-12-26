import { connection, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/guard";
import { safeErrorResponse } from "@/lib/security/errors";

export async function GET() {
  await connection();
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ session: null });
    }
    return NextResponse.json({
      session: {
        userId: user.id,
        email: user.email,
        ownerName: user.ownerName,
        shopName: user.shopName,
      },
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Failed to read session.",
      "auth/session"
    );
  }
}
