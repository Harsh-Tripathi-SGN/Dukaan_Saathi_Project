import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await erpService.upsertSupplier({
      businessId: body?.businessId,
      supplierId: body?.supplierId,
      name: body?.name,
      contactPerson: body?.contactPerson,
      role: body?.role,
      email: body?.email,
      phone: body?.phone,
      whatsapp: body?.whatsapp,
      city: body?.city,
      category: body?.category,
      kind: body?.kind,
      starred: typeof body?.starred === "boolean" ? body.starred : undefined,
      rating: body?.rating !== undefined ? Number(body.rating) : undefined,
      paymentTerms:
        body?.paymentTerms !== undefined ? Number(body.paymentTerms) : undefined,
      leadTimeDays:
        body?.leadTimeDays !== undefined ? Number(body.leadTimeDays) : undefined,
      openingDue:
        body?.openingDue !== undefined ? Number(body.openingDue) : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save supplier",
      },
      { status: 400 }
    );
  }
}
