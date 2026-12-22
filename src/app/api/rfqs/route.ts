import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "create_quote") {
      const result = await erpService.createQuote({
        businessId: body?.businessId,
        title: String(body?.title || ""),
        productId: String(body?.productId || ""),
        quantity: Number(body?.quantity || 0),
        dueDays: Number(body?.dueDays || 5),
      });
      return NextResponse.json(result);
    }

    if (action === "add_bid") {
      const snapshot = await erpService.addQuoteBid({
        businessId: body?.businessId,
        quoteId: String(body?.quoteId || ""),
        supplierId: String(body?.supplierId || ""),
        unitPrice: Number(body?.unitPrice || 0),
        leadDays: Number(body?.leadDays || 1),
        note: body?.note ?? null,
        substituteOf: body?.substituteOf ?? null,
      });
      return NextResponse.json({ snapshot });
    }

    if (action === "award") {
      const snapshot = await erpService.awardQuote({
        businessId: body?.businessId,
        quoteId: String(body?.quoteId || ""),
        supplierId: body?.supplierId ? String(body.supplierId) : null,
      });
      return NextResponse.json({ snapshot });
    }

    return NextResponse.json(
      { error: "Unknown quote action." },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process quote",
      },
      { status: 400 }
    );
  }
}
