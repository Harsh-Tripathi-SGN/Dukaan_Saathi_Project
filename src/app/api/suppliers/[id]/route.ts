import { NextRequest, NextResponse } from "next/server";
import { erpService } from "@/lib/erp/service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const result = await erpService.upsertSupplier({
      businessId: body?.businessId,
      supplierId: id,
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
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update supplier",
      },
      { status: 400 }
    );
  }
}
