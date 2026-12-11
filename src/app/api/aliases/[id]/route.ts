import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const businessId = req.nextUrl.searchParams.get("businessId") || undefined;
    const snapshot = await erpService.deleteAlias(id, businessId);
    return NextResponse.json({ snapshot });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete alias" },
      { status: 400 }
    );
  }
}
