import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";
import { resetDemoStore } from "@/lib/store/demo-store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body?.action === "RESET_DEMO") {
      resetDemoStore();
      return NextResponse.json({ ok: true });
    }
    const snapshot = await erpService.onboard(body);
    return NextResponse.json({ snapshot });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Onboarding failed" },
      { status: 400 }
    );
  }
}
