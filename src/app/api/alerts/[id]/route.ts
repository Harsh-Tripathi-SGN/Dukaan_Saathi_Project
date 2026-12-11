import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = body?.action;
    if (!["DONE", "IGNORED", "SNOOZED", "ACTIVE"].includes(action)) {
      return NextResponse.json({ error: "Invalid alert action" }, { status: 400 });
    }
    const snapshot = await erpService.actOnAlert(id, action, body?.businessId);
    return NextResponse.json({ snapshot });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update alert" },
      { status: 400 }
    );
  }
}
