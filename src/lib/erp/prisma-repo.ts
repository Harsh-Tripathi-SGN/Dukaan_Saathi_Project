import { getPrisma } from "../db/prisma";
import {
  AlertDTO,
  AliasTargetType,
  BusinessDTO,
  DashboardSnapshot,
  InventoryMovementDTO,
  PilotMetricEventDTO,
  ProductDTO,
  PurchaseDTO,
  QuoteRequestDTO,
  ShopAliasDTO,
  SupplierDTO,
  SupplierKind,
  SupplierPaymentDTO,
} from "../types";
import {
  calculatePurchaseTotals,
  evaluateAlertsForState,
  isSameLocalDay,
  roundMoney,
  roundQty,
} from "./calculations";
import { normalizeAliasKey } from "./memory-engine";
import type {
  ConfirmPurchaseInput,
  RecordSupplierPaymentInput,
  UpsertSupplierInput,
} from "./transactions";

function num(v: unknown): number {
  return Number(v ?? 0);
}

export async function getDashboardSnapshotDb(
  requestedBusinessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const allBizRows = await prisma.business.findMany({
    orderBy: { createdAt: "asc" },
  });
  if (allBizRows.length === 0) {
    throw new Error("No business found in Supabase. Run npx tsx prisma/seed.ts.");
  }

  const activeBizRow =
    (requestedBusinessId
      ? allBizRows.find((b) => b.id === requestedBusinessId)
      : undefined) ?? allBizRows[0];

  const bizId = activeBizRow.id;
  const now = new Date();

  const [
    prodRows,
    supRows,
    purRows,
    payRows,
    movRows,
    alertRows,
    aliasRows,
    pilotRows,
    quoteRows,
  ] = await Promise.all([
    prisma.product.findMany({
      where: { businessId: bizId, isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({
      where: { businessId: bizId, isActive: true },
      orderBy: [{ currentDue: "desc" }, { name: "asc" }],
    }),
    prisma.purchase.findMany({
      where: { businessId: bizId },
      include: { items: { include: { product: true } }, supplier: true },
      orderBy: { purchasedAt: "desc" },
    }),
    prisma.supplierPayment.findMany({
      where: { businessId: bizId },
      include: { supplier: true },
      orderBy: { paidAt: "desc" },
    }),
    prisma.inventoryMovement.findMany({
      where: { businessId: bizId },
      include: { product: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.alert.findMany({ where: { businessId: bizId } }),
    prisma.shopAlias.findMany({
      where: { businessId: bizId },
      orderBy: { usageCount: "desc" },
    }),
    prisma.pilotMetricEvent.findMany({
      where: { businessId: bizId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.quoteRequest.findMany({
      where: { businessId: bizId },
      include: {
        product: true,
        bids: { include: { supplier: true }, orderBy: { unitPrice: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const mapBiz = (b: (typeof allBizRows)[number]): BusinessDTO => ({
    id: b.id,
    ownerUserId: b.ownerUserId,
    name: b.name,
    ownerName: b.ownerName,
    businessType: b.businessType,
    enabledModules: Array.isArray(b.enabledModules)
      ? (b.enabledModules as string[])
      : ["PURCHASING", "INVENTORY", "SUPPLIERS", "PAYMENTS", "ALERTS"],
    aiConsentAcceptedAt: b.aiConsentAcceptedAt?.toISOString() ?? null,
    onboardingCompleted: b.onboardingCompleted,
  });

  const products: ProductDTO[] = prodRows.map((p) => ({
    id: p.id,
    businessId: p.businessId,
    name: p.name,
    category: p.category,
    unit: p.unit,
    currentStock: num(p.currentStock),
    lowStockThreshold: num(p.lowStockThreshold),
    defaultBuyPrice: p.defaultBuyPrice !== null ? num(p.defaultBuyPrice) : null,
    isActive: p.isActive,
    updatedAt: p.updatedAt.toISOString(),
  }));

  const suppliers: SupplierDTO[] = supRows.map((s) => ({
    id: s.id,
    businessId: s.businessId,
    name: s.name,
    contactPerson: s.contactPerson,
    role: s.role,
    email: s.email,
    phone: s.phone,
    whatsapp: s.whatsapp,
    city: s.city,
    category: s.category || "General",
    kind: s.kind === "WHOLESALER" ? "WHOLESALER" : "SUPPLIER",
    starred: s.starred,
    rating: s.rating,
    paymentTerms: s.paymentTerms,
    leadTimeDays: s.leadTimeDays,
    onTimeRate: s.onTimeRate,
    openingDue: num(s.openingDue),
    totalPurchases: num(s.totalPurchases),
    totalPaid: num(s.totalPaid),
    currentDue: num(s.currentDue),
    nextDueDate: s.nextDueDate?.toISOString() ?? null,
    isActive: s.isActive,
    createdAt: s.createdAt.toISOString(),
  }));

  const quoteRequests: QuoteRequestDTO[] = quoteRows.map((q) => ({
    id: q.id,
    businessId: q.businessId,
    number: q.number,
    title: q.title,
    productId: q.productId,
    productName: q.product.name,
    productUnit: q.product.unit,
    currentUnitCost:
      q.product.defaultBuyPrice !== null ? num(q.product.defaultBuyPrice) : null,
    quantity: num(q.quantity),
    dueDays: q.dueDays,
    status: q.status === "AWARDED" ? "AWARDED" : "OPEN",
    awardedSupplierId: q.awardedSupplierId,
    createdAt: q.createdAt.toISOString(),
    bids: q.bids.map((b) => ({
      id: b.id,
      quoteId: b.quoteId,
      supplierId: b.supplierId,
      supplierName: b.supplier.name,
      unitPrice: num(b.unitPrice),
      leadDays: b.leadDays,
      note: b.note,
      substituteOf: b.substituteOf,
      createdAt: b.createdAt.toISOString(),
    })),
  }));

  const purchases: PurchaseDTO[] = purRows.map((p) => ({
    id: p.id,
    businessId: p.businessId,
    supplierId: p.supplierId,
    supplierName: p.supplier.name,
    totalAmount: num(p.totalAmount),
    paidAmount: num(p.paidAmount),
    dueAmount: num(p.dueAmount),
    dueDate: p.dueDate?.toISOString() ?? null,
    status: p.status,
    sourceType: p.sourceType,
    rawInputText: p.rawInputText,
    notes: p.notes,
    purchasedAt: p.purchasedAt.toISOString(),
    reversedAt: p.reversedAt?.toISOString() ?? null,
    reversalReason: p.reversalReason,
    items: p.items.map((it) => ({
      id: it.id,
      purchaseId: it.purchaseId,
      productId: it.productId,
      productName: it.product.name,
      quantity: num(it.quantity),
      unit: it.unit,
      unitPrice: num(it.unitPrice),
      lineTotal: num(it.lineTotal),
    })),
  }));

  const payments: SupplierPaymentDTO[] = payRows.map((pay) => ({
    id: pay.id,
    businessId: pay.businessId,
    supplierId: pay.supplierId,
    supplierName: pay.supplier.name,
    purchaseId: pay.purchaseId,
    amount: num(pay.amount),
    paymentMode: pay.paymentMode,
    paymentType: pay.paymentType,
    note: pay.note,
    paidAt: pay.paidAt.toISOString(),
  }));

  const movements: InventoryMovementDTO[] = movRows.map((m) => ({
    id: m.id,
    businessId: m.businessId,
    productId: m.productId,
    productName: m.product.name,
    unit: m.product.unit,
    purchaseId: m.purchaseId,
    deltaQuantity: num(m.deltaQuantity),
    balanceAfter: num(m.balanceAfter),
    movementType: m.movementType,
    note: m.note,
    createdAt: m.createdAt.toISOString(),
  }));

  const existingAlertDTOs: AlertDTO[] = alertRows.map((a) => ({
    id: a.id,
    businessId: a.businessId,
    type: a.type,
    entityType: a.entityType,
    entityId: a.entityId,
    title: a.title,
    message: a.message,
    severity: a.severity,
    status: a.status,
    snoozedUntil: a.snoozedUntil?.toISOString() ?? null,
    dueAt: a.dueAt?.toISOString() ?? null,
    updatedAt: a.updatedAt.toISOString(),
  }));

  const alerts = evaluateAlertsForState(
    bizId,
    products,
    suppliers,
    existingAlertDTOs,
    now
  ).sort((a, b) => {
    const order = { URGENT: 0, WARNING: 1, INFO: 2 };
    return order[a.severity] - order[b.severity];
  });

  const aliases: ShopAliasDTO[] = aliasRows.map((a) => ({
    id: a.id,
    businessId: a.businessId,
    aliasText: a.aliasText,
    rawAlias: a.rawAlias,
    targetType: a.targetType,
    targetId: a.targetId,
    targetName: a.targetName,
    usageCount: a.usageCount,
    confidence: a.confidence,
    lastUsedAt: a.lastUsedAt.toISOString(),
  }));

  const pilotEvents: PilotMetricEventDTO[] = pilotRows.map((e) => ({
    id: e.id,
    businessId: e.businessId,
    sessionId: e.sessionId,
    inputMode: e.inputMode,
    intentType: e.intentType,
    aiGenerated: e.aiGenerated,
    confirmedWithoutEdit: e.confirmedWithoutEdit,
    editedFields: Array.isArray(e.editedFields) ? (e.editedFields as string[]) : [],
    wasRejected: e.wasRejected,
    durationMs: e.durationMs,
    alertAction: e.alertAction,
    createdAt: e.createdAt.toISOString(),
  }));

  const confirmedPurchases = purchases.filter((p) => p.status === "CONFIRMED");
  const purchasesToday = roundMoney(
    confirmedPurchases
      .filter((p) => isSameLocalDay(p.purchasedAt, now))
      .reduce((s, p) => s + p.totalAmount, 0)
  );
  const paymentsToday = roundMoney(
    payments
      .filter(
        (p) =>
          p.paymentType !== "REVERSAL_CREDIT" && isSameLocalDay(p.paidAt, now)
      )
      .reduce((s, p) => s + p.amount, 0)
  );
  const totalSupplierDue = roundMoney(
    suppliers.reduce((s, x) => s + x.currentDue, 0)
  );
  const lowStockCount = products.filter(
    (p) => p.currentStock <= p.lowStockThreshold
  ).length;
  const paymentsDueSoonCount = alerts.filter(
    (a) => a.type === "PAYMENT_DUE" && a.status === "ACTIVE"
  ).length;

  return {
    business: mapBiz(activeBizRow),
    allBusinesses: allBizRows.map(mapBiz),
    metrics: {
      purchasesToday,
      paymentsToday,
      totalSupplierDue,
      lowStockCount,
      paymentsDueSoonCount,
      totalPurchasesAllTime: roundMoney(
        suppliers.reduce((s, x) => s + x.totalPurchases, 0)
      ),
      totalPaidAllTime: roundMoney(
        suppliers.reduce((s, x) => s + x.totalPaid, 0)
      ),
    },
    products,
    suppliers,
    purchases,
    payments,
    movements,
    alerts,
    aliases,
    pilotEvents,
    quoteRequests,
  };
}

export async function confirmPurchaseDb(input: ConfirmPurchaseInput): Promise<{
  purchase: PurchaseDTO;
  snapshot: DashboardSnapshot;
}> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");
  const businessId = biz.id;

  const { totalAmount, paidAmount, dueAmount } = calculatePurchaseTotals(
    input.items,
    input.paidAmount
  );

  const createdId = await prisma.$transaction(async (tx) => {
    let supplier = input.supplierId
      ? await tx.supplier.findFirst({
          where: { id: input.supplierId, businessId },
        })
      : await tx.supplier.findFirst({
          where: {
            businessId,
            name: { equals: input.supplierName.trim(), mode: "insensitive" },
          },
        });

    if (!supplier) {
      supplier = await tx.supplier.create({
        data: {
          businessId,
          name: input.supplierName.trim(),
          phone: input.supplierPhone?.trim() || null,
          whatsapp: input.supplierPhone?.replace(/\D/g, "") || null,
        },
      });
    }

    if (input.supplierRawAlias) {
      const norm = normalizeAliasKey(input.supplierRawAlias);
      if (norm && norm !== normalizeAliasKey(supplier.name)) {
        await tx.shopAlias.upsert({
          where: {
            businessId_aliasText_targetType: {
              businessId,
              aliasText: norm,
              targetType: "SUPPLIER",
            },
          },
          update: {
            targetId: supplier.id,
            targetName: supplier.name,
            usageCount: { increment: 1 },
            lastUsedAt: new Date(),
          },
          create: {
            businessId,
            aliasText: norm,
            rawAlias: input.supplierRawAlias.trim(),
            targetType: "SUPPLIER",
            targetId: supplier.id,
            targetName: supplier.name,
          },
        });
      }
    }

    const purchase = await tx.purchase.create({
      data: {
        businessId,
        supplierId: supplier.id,
        totalAmount,
        paidAmount,
        dueAmount,
        dueDate: dueAmount > 0 && input.dueDateIso ? new Date(input.dueDateIso) : null,
        status: "CONFIRMED",
        sourceType: input.sourceType,
        rawInputText: input.rawInputText ?? null,
        notes: input.notes ?? null,
      },
    });

    for (const rawItem of input.items) {
      let product = rawItem.productId
        ? await tx.product.findFirst({
            where: { id: rawItem.productId, businessId },
          })
        : await tx.product.findFirst({
            where: {
              businessId,
              name: { equals: rawItem.productName.trim(), mode: "insensitive" },
            },
          });

      if (!product) {
        product = await tx.product.create({
          data: {
            businessId,
            name: rawItem.productName.trim(),
            category: rawItem.category || "General",
            unit: rawItem.unit || "packet",
            currentStock: 0,
            lowStockThreshold: 5,
            defaultBuyPrice: roundMoney(rawItem.lineTotal / rawItem.quantity),
          },
        });
      }

      const newStock = roundQty(num(product.currentStock) + rawItem.quantity);
      await tx.product.update({
        where: { id: product.id },
        data: { currentStock: newStock },
      });

      if (rawItem.rawAlias) {
        const norm = normalizeAliasKey(rawItem.rawAlias);
        if (norm && norm !== normalizeAliasKey(product.name)) {
          await tx.shopAlias.upsert({
            where: {
              businessId_aliasText_targetType: {
                businessId,
                aliasText: norm,
                targetType: "PRODUCT",
              },
            },
            update: {
              targetId: product.id,
              targetName: product.name,
              usageCount: { increment: 1 },
              lastUsedAt: new Date(),
            },
            create: {
              businessId,
              aliasText: norm,
              rawAlias: rawItem.rawAlias.trim(),
              targetType: "PRODUCT",
              targetId: product.id,
              targetName: product.name,
            },
          });
        }
      }

      await tx.inventoryMovement.create({
        data: {
          businessId,
          productId: product.id,
          purchaseId: purchase.id,
          deltaQuantity: roundQty(rawItem.quantity),
          balanceAfter: newStock,
          movementType: "PURCHASE_IN",
          note: `Purchase from ${supplier.name}`,
        },
      });

      await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          productId: product.id,
          quantity: roundQty(rawItem.quantity),
          unit: rawItem.unit || product.unit,
          unitPrice: roundMoney(rawItem.lineTotal / rawItem.quantity),
          lineTotal: roundMoney(rawItem.lineTotal),
        },
      });
    }

    if (paidAmount > 0) {
      await tx.supplierPayment.create({
        data: {
          businessId,
          supplierId: supplier.id,
          purchaseId: purchase.id,
          amount: paidAmount,
          paymentMode: input.paymentMode || "CASH",
          paymentType: "PURCHASE_UPFRONT",
          note: "Upfront payment for bill",
        },
      });
    }

    await tx.supplier.update({
      where: { id: supplier.id },
      data: {
        totalPurchases: roundMoney(num(supplier.totalPurchases) + totalAmount),
        totalPaid: roundMoney(num(supplier.totalPaid) + paidAmount),
        currentDue: roundMoney(num(supplier.currentDue) + dueAmount),
        nextDueDate:
          dueAmount > 0 && input.dueDateIso
            ? new Date(input.dueDateIso)
            : supplier.nextDueDate,
      },
    });

    if (input.pilotMeta) {
      await tx.pilotMetricEvent.create({
        data: {
          businessId,
          sessionId: input.pilotMeta.sessionId || `sess_${Date.now()}`,
          inputMode: input.sourceType,
          intentType: "PURCHASE",
          aiGenerated: Boolean(input.pilotMeta.aiGenerated),
          confirmedWithoutEdit: Boolean(input.pilotMeta.confirmedWithoutEdit),
          editedFields: input.pilotMeta.editedFields ?? [],
          wasRejected: false,
          durationMs: input.pilotMeta.durationMs ?? null,
        },
      });
    }

    return purchase.id;
  });

  const snapshot = await getDashboardSnapshotDb(businessId);
  const purchase = snapshot.purchases.find((p) => p.id === createdId)!;
  return { purchase, snapshot };
}

export async function reversePurchaseDb(
  purchaseId: string,
  reason = "Reversed by shopkeeper",
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const purchase = await prisma.purchase.findUnique({
    where: { id: purchaseId },
    include: { items: true, supplier: true },
  });
  if (!purchase) throw new Error("Purchase not found.");
  if (purchase.status === "REVERSED") throw new Error("Purchase is already reversed.");

  await prisma.$transaction(async (tx) => {
    for (const item of purchase.items) {
      const prod = await tx.product.findUnique({ where: { id: item.productId } });
      if (prod) {
        const nextStock = roundQty(Math.max(0, num(prod.currentStock) - num(item.quantity)));
        await tx.product.update({
          where: { id: prod.id },
          data: { currentStock: nextStock },
        });
        await tx.inventoryMovement.create({
          data: {
            businessId: purchase.businessId,
            productId: prod.id,
            purchaseId: purchase.id,
            deltaQuantity: roundQty(-num(item.quantity)),
            balanceAfter: nextStock,
            movementType: "PURCHASE_REVERSAL",
            note: `Reversed bill from ${purchase.supplier.name}`,
          },
        });
      }
    }

    await tx.supplier.update({
      where: { id: purchase.supplierId },
      data: {
        totalPurchases: roundMoney(
          Math.max(0, num(purchase.supplier.totalPurchases) - num(purchase.totalAmount))
        ),
        totalPaid: roundMoney(
          Math.max(0, num(purchase.supplier.totalPaid) - num(purchase.paidAmount))
        ),
        currentDue: roundMoney(
          Math.max(0, num(purchase.supplier.currentDue) - num(purchase.dueAmount))
        ),
      },
    });

    if (num(purchase.paidAmount) > 0) {
      await tx.supplierPayment.create({
        data: {
          businessId: purchase.businessId,
          supplierId: purchase.supplierId,
          purchaseId: purchase.id,
          amount: -num(purchase.paidAmount),
          paymentMode: "CASH",
          paymentType: "REVERSAL_CREDIT",
          note: `Reversal of upfront payment (${reason})`,
        },
      });
    }

    await tx.purchase.update({
      where: { id: purchase.id },
      data: {
        status: "REVERSED",
        reversedAt: new Date(),
        reversalReason: reason,
      },
    });
  });

  return getDashboardSnapshotDb(businessId || purchase.businessId);
}

export async function recordSupplierPaymentDb(
  input: RecordSupplierPaymentInput
): Promise<{ payment: SupplierPaymentDTO; snapshot: DashboardSnapshot }> {
  const prisma = getPrisma();
  const supplier = await prisma.supplier.findUnique({
    where: { id: input.supplierId },
  });
  if (!supplier) throw new Error("Supplier not found.");

  const amount = roundMoney(input.amount);
  const currentDue = num(supplier.currentDue);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (amount > currentDue) {
    throw new Error(`Payment (${amount}) cannot exceed current due (${currentDue}).`);
  }

  const created = await prisma.$transaction(async (tx) => {
    const newDue = roundMoney(Math.max(0, currentDue - amount));
    await tx.supplier.update({
      where: { id: supplier.id },
      data: {
        totalPaid: roundMoney(num(supplier.totalPaid) + amount),
        currentDue: newDue,
        nextDueDate: newDue === 0 ? null : supplier.nextDueDate,
      },
    });

    return tx.supplierPayment.create({
      data: {
        businessId: supplier.businessId,
        supplierId: supplier.id,
        amount,
        paymentMode: input.paymentMode,
        paymentType: "DUE_SETTLEMENT",
        note: input.note || "Supplier due payment",
      },
    });
  });

  const snapshot = await getDashboardSnapshotDb(supplier.businessId);
  const payment = snapshot.payments.find((p) => p.id === created.id)!;
  return { payment, snapshot };
}

export async function adjustInventoryStockDb(input: {
  businessId?: string;
  productId?: string | null;
  name?: string;
  category?: string;
  unit?: string;
  newStock: number;
  lowStockThreshold?: number;
  note?: string;
}): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  await prisma.$transaction(async (tx) => {
    if (input.productId) {
      const existing = await tx.product.findUnique({ where: { id: input.productId } });
      if (!existing) throw new Error("Product not found.");
      const delta = roundQty(input.newStock - num(existing.currentStock));
      await tx.product.update({
        where: { id: existing.id },
        data: {
          currentStock: roundQty(input.newStock),
          lowStockThreshold:
            input.lowStockThreshold !== undefined
              ? roundQty(input.lowStockThreshold)
              : existing.lowStockThreshold,
        },
      });
      if (delta !== 0) {
        await tx.inventoryMovement.create({
          data: {
            businessId: biz.id,
            productId: existing.id,
            deltaQuantity: delta,
            balanceAfter: roundQty(input.newStock),
            movementType: "MANUAL_ADJUSTMENT",
            note: input.note || "Manual stock update",
          },
        });
      }
    } else {
      const prod = await tx.product.create({
        data: {
          businessId: biz.id,
          name: input.name!.trim(),
          category: input.category?.trim() || "General",
          unit: input.unit?.trim() || "packet",
          currentStock: roundQty(input.newStock),
          lowStockThreshold: roundQty(input.lowStockThreshold ?? 5),
        },
      });
      await tx.inventoryMovement.create({
        data: {
          businessId: biz.id,
          productId: prod.id,
          deltaQuantity: roundQty(input.newStock),
          balanceAfter: roundQty(input.newStock),
          movementType: "OPENING_STOCK",
          note: input.note || "Opening stock added",
        },
      });
    }
  });

  return getDashboardSnapshotDb(biz.id);
}

export async function actOnAlertDb(
  alertId: string,
  action: "DONE" | "IGNORED" | "SNOOZED" | "ACTIVE",
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const biz = businessId
    ? await prisma.business.findUnique({ where: { id: businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  const type = alertId.startsWith("alert_pd_") ? "PAYMENT_DUE" : "LOW_STOCK";
  const entityType = type === "PAYMENT_DUE" ? "SUPPLIER" : "PRODUCT";
  const entityId = alertId.replace(/^alert_(ls|pd)_/, "");

  await prisma.alert.upsert({
    where: {
      businessId_type_entityType_entityId: {
        businessId: biz.id,
        type,
        entityType,
        entityId,
      },
    },
    update: {
      status: action,
      snoozedUntil:
        action === "SNOOZED" ? new Date(Date.now() + 86400000) : null,
    },
    create: {
      businessId: biz.id,
      type,
      entityType,
      entityId,
      title: "Alert",
      message: "Alert",
      status: action,
      snoozedUntil:
        action === "SNOOZED" ? new Date(Date.now() + 86400000) : null,
    },
  });

  return getDashboardSnapshotDb(biz.id);
}

export async function deleteShopAliasDb(
  aliasId: string,
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  await prisma.shopAlias.deleteMany({ where: { id: aliasId } });
  return getDashboardSnapshotDb(businessId);
}

export async function createShopAliasDb(input: {
  businessId?: string;
  rawAlias: string;
  targetType: AliasTargetType;
  targetId: string;
}): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  const rawAlias = input.rawAlias.trim();
  const aliasText = normalizeAliasKey(rawAlias);
  if (!aliasText) throw new Error("Spoken phrase / nickname is required.");

  let targetName = "";
  if (input.targetType === "SUPPLIER") {
    const sup = await prisma.supplier.findFirst({
      where: { id: input.targetId, businessId: biz.id },
    });
    if (!sup) throw new Error("Selected supplier not found.");
    targetName = sup.name;
  } else {
    const prod = await prisma.product.findFirst({
      where: { id: input.targetId, businessId: biz.id },
    });
    if (!prod) throw new Error("Selected product not found.");
    targetName = prod.name;
  }

  await prisma.shopAlias.upsert({
    where: {
      businessId_aliasText_targetType: {
        businessId: biz.id,
        aliasText,
        targetType: input.targetType,
      },
    },
    update: {
      rawAlias,
      targetId: input.targetId,
      targetName,
      usageCount: { increment: 1 },
      confidence: 1.0,
      lastUsedAt: new Date(),
    },
    create: {
      businessId: biz.id,
      aliasText,
      rawAlias,
      targetType: input.targetType,
      targetId: input.targetId,
      targetName,
    },
  });

  return getDashboardSnapshotDb(biz.id);
}

export async function upsertSupplierDb(input: UpsertSupplierInput): Promise<{
  supplier: SupplierDTO;
  snapshot: DashboardSnapshot;
}> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  if (input.supplierId) {
    const existing = await prisma.supplier.findFirst({
      where: { id: input.supplierId, businessId: biz.id },
    });
    if (!existing) throw new Error("Supplier not found.");

    const cleanPhone =
      input.phone !== undefined ? input.phone?.trim() || null : existing.phone;
    const nextWhatsapp =
      input.whatsapp !== undefined
        ? input.whatsapp?.replace(/[^\d]/g, "") || null
        : input.phone !== undefined && !existing.whatsapp && cleanPhone
        ? cleanPhone.replace(/[^\d]/g, "") || null
        : existing.whatsapp;

    const updated = await prisma.supplier.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined && input.name.trim()
          ? { name: input.name.trim() }
          : {}),
        ...(input.contactPerson !== undefined
          ? { contactPerson: input.contactPerson?.trim() || null }
          : {}),
        ...(input.role !== undefined ? { role: input.role?.trim() || null } : {}),
        ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
        ...(input.phone !== undefined ? { phone: cleanPhone } : {}),
        ...(input.whatsapp !== undefined || input.phone !== undefined
          ? { whatsapp: nextWhatsapp }
          : {}),
        ...(input.city !== undefined ? { city: input.city?.trim() || null } : {}),
        ...(input.category !== undefined
          ? { category: input.category.trim() || "General" }
          : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.starred !== undefined ? { starred: input.starred } : {}),
        ...(input.rating !== undefined
          ? { rating: Math.min(5, Math.max(1, Math.round(input.rating))) }
          : {}),
        ...(input.paymentTerms !== undefined
          ? { paymentTerms: Math.max(0, Math.round(input.paymentTerms)) }
          : {}),
        ...(input.leadTimeDays !== undefined
          ? { leadTimeDays: Math.max(1, Math.round(input.leadTimeDays)) }
          : {}),
      },
    });

    const snapshot = await getDashboardSnapshotDb(biz.id);
    const dto = snapshot.suppliers.find((s) => s.id === updated.id)!;
    return { supplier: dto, snapshot };
  }

  const name = input.name?.trim();
  if (!name) throw new Error("Supplier name is required.");

  const dup = await prisma.supplier.findFirst({
    where: {
      businessId: biz.id,
      name: { equals: name, mode: "insensitive" },
    },
  });
  if (dup) throw new Error(`${name} is already in your suppliers.`);

  const due = roundMoney(Math.max(0, input.openingDue ?? 0));
  const cleanPhone = input.phone?.trim() || null;
  const cleanWa =
    input.whatsapp?.replace(/[^\d]/g, "") ||
    (cleanPhone ? cleanPhone.replace(/[^\d]/g, "") : null);

  const created = await prisma.supplier.create({
    data: {
      businessId: biz.id,
      name,
      contactPerson: input.contactPerson?.trim() || null,
      role: input.role?.trim() || "Owner",
      email: input.email?.trim() || null,
      phone: cleanPhone,
      whatsapp: cleanWa,
      city: input.city?.trim() || null,
      category: input.category?.trim() || "General",
      kind: input.kind || "SUPPLIER",
      starred: Boolean(input.starred),
      rating: Math.min(5, Math.max(1, Math.round(input.rating ?? 4))),
      paymentTerms: Math.max(0, Math.round(input.paymentTerms ?? 15)),
      leadTimeDays: Math.max(1, Math.round(input.leadTimeDays ?? 2)),
      onTimeRate: 0.95,
      openingDue: due,
      totalPurchases: due,
      totalPaid: 0,
      currentDue: due,
      nextDueDate: due > 0 ? new Date(Date.now() + 2 * 86400000) : null,
    },
  });

  const snapshot = await getDashboardSnapshotDb(biz.id);
  const dto = snapshot.suppliers.find((s) => s.id === created.id)!;
  return { supplier: dto, snapshot };
}

export async function createQuoteRequestDb(input: {
  businessId?: string;
  title: string;
  productId: string;
  quantity: number;
  dueDays: number;
}): Promise<{ quote: QuoteRequestDTO; snapshot: DashboardSnapshot }> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  if (!input.title.trim()) throw new Error("Request title is required.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  const existing = await prisma.quoteRequest.findMany({
    where: { businessId: biz.id },
    select: { number: true },
  });
  const maxNum = existing.reduce((max, q) => {
    const n = parseInt(q.number.replace(/\D/g, ""), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 100);

  const created = await prisma.quoteRequest.create({
    data: {
      businessId: biz.id,
      number: `RFQ-${maxNum + 1}`,
      title: input.title.trim(),
      productId: input.productId,
      quantity: roundQty(input.quantity),
      dueDays: Math.max(1, Math.round(input.dueDays || 5)),
      status: "OPEN",
    },
  });

  const snapshot = await getDashboardSnapshotDb(biz.id);
  const quote = snapshot.quoteRequests.find((q) => q.id === created.id)!;
  return { quote, snapshot };
}

export async function addQuoteBidDb(input: {
  businessId?: string;
  quoteId: string;
  supplierId: string;
  unitPrice: number;
  leadDays: number;
  note?: string | null;
  substituteOf?: string | null;
}): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const quote = await prisma.quoteRequest.findUnique({ where: { id: input.quoteId } });
  if (!quote) throw new Error("Quote request not found.");
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) {
    throw new Error("Quoted unit price must be above zero.");
  }

  await prisma.quoteBid.upsert({
    where: {
      quoteId_supplierId: {
        quoteId: quote.id,
        supplierId: input.supplierId,
      },
    },
    update: {
      unitPrice: roundMoney(input.unitPrice),
      leadDays: Math.max(1, Math.round(input.leadDays || 1)),
      note: input.note?.trim() || "Quoted directly.",
      substituteOf: input.substituteOf?.trim() || null,
    },
    create: {
      quoteId: quote.id,
      supplierId: input.supplierId,
      unitPrice: roundMoney(input.unitPrice),
      leadDays: Math.max(1, Math.round(input.leadDays || 1)),
      note: input.note?.trim() || "Quoted directly.",
      substituteOf: input.substituteOf?.trim() || null,
    },
  });

  return getDashboardSnapshotDb(quote.businessId);
}

export async function awardQuoteBidDb(input: {
  businessId?: string;
  quoteId: string;
  supplierId: string | null;
}): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const quote = await prisma.quoteRequest.findUnique({ where: { id: input.quoteId } });
  if (!quote) throw new Error("Quote request not found.");

  await prisma.quoteRequest.update({
    where: { id: quote.id },
    data: input.supplierId
      ? { status: "AWARDED", awardedSupplierId: input.supplierId }
      : { status: "OPEN", awardedSupplierId: null },
  });

  return getDashboardSnapshotDb(quote.businessId);
}

export async function onboardShopDb(input: {
  businessId?: string;
  shopName: string;
  ownerName: string;
  businessType: string;
  aiConsentAccepted: boolean;
  openingStock: Array<{
    name: string;
    unit: string;
    currentStock: number;
    lowStockThreshold?: number;
  }>;
  openingSuppliers: Array<{
    name: string;
    phone?: string;
    existingDue: number;
  }>;
}): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const biz = input.businessId
    ? await prisma.business.findUnique({ where: { id: input.businessId } })
    : await prisma.business.findFirst({ orderBy: { createdAt: "asc" } });
  if (!biz) throw new Error("Business not found.");

  await prisma.business.update({
    where: { id: biz.id },
    data: {
      name: input.shopName.trim() || biz.name,
      ownerName: input.ownerName.trim() || biz.ownerName,
      businessType: input.businessType || biz.businessType,
      onboardingCompleted: true,
      ...(input.aiConsentAccepted ? { aiConsentAcceptedAt: new Date() } : {}),
    },
  });

  return getDashboardSnapshotDb(biz.id);
}
