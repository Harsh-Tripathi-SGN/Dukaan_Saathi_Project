import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const targetType =
      body?.targetType === "SUPPLIER" ? "SUPPLIER" : "PRODUCT";
    const snapshot = await erpService.createAlias({
      businessId: body?.businessId,
      rawAlias: String(body?.rawAlias || ""),
      targetType,
      targetId: String(body?.targetId || ""),
    });
    return NextResponse.json({ snapshot });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save memory alias",
      },
      { status: 400 }
    );
  }
}
