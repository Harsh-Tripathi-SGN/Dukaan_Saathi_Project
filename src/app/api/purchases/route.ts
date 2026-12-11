import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await erpService.confirmPurchase(body);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save purchase" },
      { status: 400 }
    );
  }
}
