import { NextRequest, NextResponse } from "next/server";
import { recordPilotRejection } from "@/lib/erp/transactions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    recordPilotRejection(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to log rejection" },
      { status: 400 }
    );
  }
}
