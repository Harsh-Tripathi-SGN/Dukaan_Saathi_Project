import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function GET(req: NextRequest) {
  try {
    const businessId = req.nextUrl.searchParams.get("businessId") || undefined;
    const snapshot = await erpService.getSnapshot(businessId);
    return NextResponse.json(snapshot);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load snapshot" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.businessId) {
      return NextResponse.json({ error: "businessId is required" }, { status: 400 });
    }
    const snapshot = await erpService.switchBusiness(String(body.businessId));
    return NextResponse.json(snapshot);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to switch shop" },
      { status: 400 }
    );
  }
}
