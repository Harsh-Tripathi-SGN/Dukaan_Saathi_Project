import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const snapshot = await erpService.reversePurchase(
      id,
      body?.reason || "Reversed by shopkeeper",
      body?.businessId
    );
    return NextResponse.json({ snapshot });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to reverse purchase" },
      { status: 400 }
    );
  }
}
