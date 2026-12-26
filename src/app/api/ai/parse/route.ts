import { NextRequest, NextResponse } from "next/server";
import { parseBusinessTransaction } from "@/lib/ai/parse-transaction";
import { erpService } from "@/lib/erp/service";
import {
  assertJsonContentType,
  assertSameOrigin,
  getTrustedClientIp,
  requireAuthenticatedUser,
} from "@/lib/security/guard";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { safeErrorResponse } from "@/lib/security/errors";
import { aiParseSchema } from "@/lib/security/schemas";

export async function POST(req: NextRequest) {
  const ip = getTrustedClientIp(req);
  try {
    assertSameOrigin(req);
    assertJsonContentType(req);
    const user = await requireAuthenticatedUser();

    await enforceRateLimit({
      key: `ai:parse:user:${user.id}`,
      limit: 25,
      windowMs: 60 * 1000,
    });
    await enforceRateLimit({
      key: `ai:parse:ip:${ip}`,
      limit: 60,
      windowMs: 60 * 60 * 1000,
    });

    const parsed = aiParseSchema.parse(await req.json());
    const snapshot = await erpService.getSnapshot(user.id, parsed.businessId, {
      ownerName: user.ownerName,
      shopName: user.shopName,
    });

    const draft = await parseBusinessTransaction({
      rawInput: parsed.text,
      suppliers: snapshot.suppliers,
      products: snapshot.products,
      aliases: snapshot.aliases,
    });

    return NextResponse.json({
      draft,
      mode: process.env.GEMINI_API_KEY
        ? "gemini"
        : process.env.GROQ_API_KEY
        ? "groq"
        : "local-hinglish-engine",
    });
  } catch (error) {
    return safeErrorResponse(
      error,
      "Could not interpret input right now.",
      "api/ai/parse"
    );
  }
}
