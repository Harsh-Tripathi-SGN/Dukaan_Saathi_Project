import { NextRequest, NextResponse } from "next/server";
import { parseBusinessTransaction } from "@/lib/ai/parse-transaction";
import { erpService } from "@/lib/erp/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawInput = String(body?.text || "").trim();
    if (!rawInput) {
      return NextResponse.json({ error: "Please speak or type a transaction." }, { status: 400 });
    }

    const snapshot = await erpService.getSnapshot(body?.businessId);
    const draft = await parseBusinessTransaction({
      rawInput,
      suppliers: snapshot.suppliers,
      products: snapshot.products,
      aliases: snapshot.aliases,
    });

    return NextResponse.json({
      draft,
      mode: process.env.GEMINI_API_KEY ? "gemini-4-hydrogen" : "local-hinglish-engine",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not interpret input" },
      { status: 500 }
    );
  }
}
