import { getPrisma } from "../db/prisma";
import { AppError } from "../security/errors";
import {
  AlertDTO,
  AliasTargetType,
  BusinessDTO,
  DashboardSnapshot,
  InputSourceType,
  InventoryMovementDTO,
  PilotMetricEventDTO,
  ProductDTO,
  PurchaseDTO,
  QuoteRequestDTO,
  ShopAliasDTO,
  SupplierDTO,
  SupplierPaymentDTO,
} from "../types";
import {
  calculatePurchaseTotals,
  evaluateAlertsForState,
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

interface ProfileHint {
  ownerName?: string;
  shopName?: string;
}

function getLocalDayBounds(now: Date): { start: Date; end: Date } {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();
  const startUtcMs = Date.UTC(y, m, d, 0, 0, 0, 0) - istOffsetMs;
  const endUtcMs = startUtcMs + 24 * 60 * 60 * 1000;
  return { start: new Date(startUtcMs), end: new Date(endUtcMs) };
}

async function resolveOwnedBusinessDb(
  userId: string,
  requestedBusinessId?: string,
  profileHint?: ProfileHint
) {
  if (!userId) {
    throw new AppError("Please log in to continue.", 401);
  }

  const prisma = getPrisma();
  let allBizRows = await prisma.business.findMany({
    where: { ownerUserId: userId },
    orderBy: { createdAt: "asc" },
  });

  if (allBizRows.length === 0) {
    if (requestedBusinessId) {
      throw new AppError("Shop not found or access denied.", 403);
    }
    const created = await prisma.business.create({
      data: {
        ownerUserId: userId,
        name: profileHint?.shopName?.trim() || "My Shop",
        ownerName: profileHint?.ownerName?.trim() || "Shopkeeper",
        businessType: "KIRANA",
        onboardingCompleted: true,
        aiConsentAcceptedAt: new Date(),
      },
    });
    allBizRows = [created];
  }

  const activeBizRow = requestedBusinessId
    ? allBizRows.find((b) => b.id === requestedBusinessId)
    : allBizRows[0];

  if (!activeBizRow) {
    throw new AppError("Shop not found or access denied.", 403);
  }

  return { activeBizRow, allBizRows };
}

export async function getDashboardSnapshotDb(
  userId: string,
  requestedBusinessId?: string,
  profileHint?: ProfileHint
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow, allBizRows } = await resolveOwnedBusinessDb(
    userId,
    requestedBusinessId,
    profileHint
  );

  const bizId = activeBizRow.id;
  const now = new Date();
  const { start: dayStart, end: dayEnd } = getLocalDayBounds(now);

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
    purchasesTodayAgg,
    paymentsTodayAgg,
  ] = await Promise.all([
    prisma.product.findMany({
      where: { businessId: bizId, isActive: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
    prisma.supplier.findMany({
      where: { businessId: bizId, isActive: true },
      orderBy: [{ currentDue: "desc" }, { name: "asc" }],
      take: 500,
    }),
    prisma.purchase.findMany({
      where: { businessId: bizId },
      include: { items: { include: { product: true } }, supplier: true },
      orderBy: { purchasedAt: "desc" },
      take: 250,
    }),
    prisma.supplierPayment.findMany({
      where: { businessId: bizId },
      include: { supplier: true },
      orderBy: { paidAt: "desc" },
      take: 250,
    }),
    prisma.inventoryMovement.findMany({
      where: { businessId: bizId },
      include: { product: true },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    prisma.alert.findMany({
      where: { businessId: bizId },
      take: 300,
    }),
    prisma.shopAlias.findMany({
      where: { businessId: bizId },
      orderBy: { usageCount: "desc" },
      take: 300,
    }),
    prisma.pilotMetricEvent.findMany({
      where: { businessId: bizId },
      orderBy: { createdAt: "desc" },
      take: 250,
    }),
    prisma.quoteRequest.findMany({
      where: { businessId: bizId },
      include: {
        product: true,
        bids: { include: { supplier: true }, orderBy: { unitPrice: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.purchase.aggregate({
      where: {
        businessId: bizId,
        status: "CONFIRMED",
        purchasedAt: { gte: dayStart, lt: dayEnd },
      },
      _sum: { totalAmount: true },
    }),
    prisma.supplierPayment.aggregate({
      where: {
        businessId: bizId,
        paymentType: { not: "REVERSAL_CREDIT" },
        paidAt: { gte: dayStart, lt: dayEnd },
      },
      _sum: { amount: true },
    }),
  ]);

  // Never serialize internal ownerUserId in API/SSR client snapshots
  const mapBiz = (b: (typeof allBizRows)[number]): BusinessDTO => ({
    id: b.id,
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

  const purchasesToday = roundMoney(num(purchasesTodayAgg._sum.totalAmount));
  const paymentsToday = roundMoney(num(paymentsTodayAgg._sum.amount));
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

export async function confirmPurchaseDb(
  userId: string,
  input: ConfirmPurchaseInput
): Promise<{
  purchase: PurchaseDTO;
  snapshot: DashboardSnapshot;
}> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );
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

    if (!supplier && input.supplierId) {
      throw new AppError("Selected supplier not found in your shop.", 404);
    }

    if (!supplier) {
      const cleanName = input.supplierName.trim();
      if (!cleanName) throw new AppError("Supplier name is required.", 400);
      supplier = await tx.supplier.create({
        data: {
          businessId,
          name: cleanName,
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
        dueDate:
          dueAmount > 0 && input.dueDateIso ? new Date(input.dueDateIso) : null,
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

      if (!product && rawItem.productId) {
        throw new AppError("Selected product not found in your shop.", 404);
      }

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

  const snapshot = await getDashboardSnapshotDb(userId, businessId);
  const purchase = snapshot.purchases.find((p) => p.id === createdId)!;
  return { purchase, snapshot };
}

export async function reversePurchaseDb(
  userId: string,
  purchaseId: string,
  reason = "Reversed by shopkeeper",
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(userId, businessId);

  const purchase = await prisma.purchase.findFirst({
    where: {
      id: purchaseId,
      businessId: biz.id,
      business: { ownerUserId: userId },
    },
    include: { items: true, supplier: true },
  });
  if (!purchase) throw new AppError("Purchase not found.", 404);
  if (purchase.status === "REVERSED") {
    throw new AppError("Purchase is already reversed.", 400);
  }

  await prisma.$transaction(async (tx) => {
    for (const item of purchase.items) {
      const prod = await tx.product.findFirst({
        where: { id: item.productId, businessId: purchase.businessId },
      });
      if (prod) {
        const nextStock = roundQty(
          Math.max(0, num(prod.currentStock) - num(item.quantity))
        );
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
          Math.max(
            0,
            num(purchase.supplier.totalPurchases) - num(purchase.totalAmount)
          )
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

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function recordSupplierPaymentDb(
  userId: string,
  input: RecordSupplierPaymentInput
): Promise<{ payment: SupplierPaymentDTO; snapshot: DashboardSnapshot }> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  const supplier = await prisma.supplier.findFirst({
    where: { id: input.supplierId, businessId: biz.id },
  });
  if (!supplier) throw new AppError("Supplier not found.", 404);

  const amount = roundMoney(input.amount);
  const currentDue = num(supplier.currentDue);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Payment amount must be greater than zero.", 400);
  }
  if (amount > currentDue) {
    throw new AppError(
      `Payment (${amount}) cannot exceed current due (${currentDue}).`,
      400
    );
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

  const snapshot = await getDashboardSnapshotDb(userId, supplier.businessId);
  const payment = snapshot.payments.find((p) => p.id === created.id)!;
  return { payment, snapshot };
}

export async function adjustInventoryStockDb(
  userId: string,
  input: {
    businessId?: string;
    productId?: string | null;
    name?: string;
    category?: string;
    unit?: string;
    newStock: number;
    lowStockThreshold?: number;
    note?: string;
  }
): Promise<DashboardSnapshot> {
  if (!Number.isFinite(input.newStock) || input.newStock < 0) {
    throw new AppError("Stock quantity cannot be negative.", 400);
  }
  if (
    input.lowStockThreshold !== undefined &&
    (!Number.isFinite(input.lowStockThreshold) || input.lowStockThreshold < 0)
  ) {
    throw new AppError("Low-stock alert threshold cannot be negative.", 400);
  }

  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  await prisma.$transaction(async (tx) => {
    if (input.productId) {
      const existing = await tx.product.findFirst({
        where: { id: input.productId, businessId: biz.id },
      });
      if (!existing) throw new AppError("Product not found.", 404);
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
      const cleanName = input.name?.trim();
      if (!cleanName) throw new AppError("Product name is required.", 400);
      const prod = await tx.product.create({
        data: {
          businessId: biz.id,
          name: cleanName,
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

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function actOnAlertDb(
  userId: string,
  alertId: string,
  action: "DONE" | "IGNORED" | "SNOOZED" | "ACTIVE",
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(userId, businessId);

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

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function deleteShopAliasDb(
  userId: string,
  aliasId: string,
  businessId?: string
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(userId, businessId);

  const res = await prisma.shopAlias.deleteMany({
    where: { id: aliasId, businessId: biz.id },
  });
  if (res.count === 0) {
    throw new AppError("Alias not found.", 404);
  }
  return getDashboardSnapshotDb(userId, biz.id);
}

export async function createShopAliasDb(
  userId: string,
  input: {
    businessId?: string;
    rawAlias: string;
    targetType: AliasTargetType;
    targetId: string;
  }
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  const rawAlias = input.rawAlias.trim();
  const aliasText = normalizeAliasKey(rawAlias);
  if (!aliasText) {
    throw new AppError("Spoken phrase / nickname is required.", 400);
  }

  let targetName = "";
  if (input.targetType === "SUPPLIER") {
    const sup = await prisma.supplier.findFirst({
      where: { id: input.targetId, businessId: biz.id },
    });
    if (!sup) throw new AppError("Selected supplier not found.", 404);
    targetName = sup.name;
  } else {
    const prod = await prisma.product.findFirst({
      where: { id: input.targetId, businessId: biz.id },
    });
    if (!prod) throw new AppError("Selected product not found.", 404);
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

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function upsertSupplierDb(
  userId: string,
  input: UpsertSupplierInput
): Promise<{
  supplier: SupplierDTO;
  snapshot: DashboardSnapshot;
}> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  if (input.supplierId) {
    const existing = await prisma.supplier.findFirst({
      where: { id: input.supplierId, businessId: biz.id },
    });
    if (!existing) throw new AppError("Supplier not found.", 404);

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
        ...(input.rating !== undefined && Number.isFinite(input.rating)
          ? { rating: Math.min(5, Math.max(1, Math.round(input.rating))) }
          : {}),
        ...(input.paymentTerms !== undefined &&
        Number.isFinite(input.paymentTerms)
          ? { paymentTerms: Math.max(0, Math.round(input.paymentTerms)) }
          : {}),
        ...(input.leadTimeDays !== undefined &&
        Number.isFinite(input.leadTimeDays)
          ? { leadTimeDays: Math.max(1, Math.round(input.leadTimeDays)) }
          : {}),
      },
    });

    const snapshot = await getDashboardSnapshotDb(userId, biz.id);
    const dto = snapshot.suppliers.find((s) => s.id === updated.id)!;
    return { supplier: dto, snapshot };
  }

  const name = input.name?.trim();
  if (!name) throw new AppError("Supplier name is required.", 400);

  const dup = await prisma.supplier.findFirst({
    where: {
      businessId: biz.id,
      name: { equals: name, mode: "insensitive" },
    },
  });
  if (dup) throw new AppError(`${name} is already in your suppliers.`, 400);

  const due = roundMoney(
    Math.max(0, Number.isFinite(input.openingDue) ? input.openingDue! : 0)
  );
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
      rating: Math.min(
        5,
        Math.max(1, Math.round(Number.isFinite(input.rating) ? input.rating! : 4))
      ),
      paymentTerms: Math.max(
        0,
        Math.round(Number.isFinite(input.paymentTerms) ? input.paymentTerms! : 15)
      ),
      leadTimeDays: Math.max(
        1,
        Math.round(Number.isFinite(input.leadTimeDays) ? input.leadTimeDays! : 2)
      ),
      onTimeRate: 0.95,
      openingDue: due,
      totalPurchases: due,
      totalPaid: 0,
      currentDue: due,
      nextDueDate: due > 0 ? new Date(Date.now() + 2 * 86400000) : null,
    },
  });

  const snapshot = await getDashboardSnapshotDb(userId, biz.id);
  const dto = snapshot.suppliers.find((s) => s.id === created.id)!;
  return { supplier: dto, snapshot };
}

export async function createQuoteRequestDb(
  userId: string,
  input: {
    businessId?: string;
    title: string;
    productId: string;
    quantity: number;
    dueDays: number;
  }
): Promise<{ quote: QuoteRequestDTO; snapshot: DashboardSnapshot }> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  if (!input.title.trim()) throw new AppError("Request title is required.", 400);
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new AppError("Quantity must be greater than zero.", 400);
  }

  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId: biz.id },
  });
  if (!product) throw new AppError("Selected product not found.", 404);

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
      productId: product.id,
      quantity: roundQty(input.quantity),
      dueDays: Math.max(1, Math.round(input.dueDays || 5)),
      status: "OPEN",
    },
  });

  const snapshot = await getDashboardSnapshotDb(userId, biz.id);
  const quote = snapshot.quoteRequests.find((q) => q.id === created.id)!;
  return { quote, snapshot };
}

export async function addQuoteBidDb(
  userId: string,
  input: {
    businessId?: string;
    quoteId: string;
    supplierId: string;
    unitPrice: number;
    leadDays: number;
    note?: string | null;
    substituteOf?: string | null;
  }
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  const [quote, supplier] = await Promise.all([
    prisma.quoteRequest.findFirst({
      where: { id: input.quoteId, businessId: biz.id },
    }),
    prisma.supplier.findFirst({
      where: { id: input.supplierId, businessId: biz.id },
    }),
  ]);
  if (!quote) throw new AppError("Quote request not found.", 404);
  if (!supplier) throw new AppError("Supplier not found.", 404);
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) {
    throw new AppError("Quoted unit price must be above zero.", 400);
  }

  await prisma.quoteBid.upsert({
    where: {
      quoteId_supplierId: {
        quoteId: quote.id,
        supplierId: supplier.id,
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
      supplierId: supplier.id,
      unitPrice: roundMoney(input.unitPrice),
      leadDays: Math.max(1, Math.round(input.leadDays || 1)),
      note: input.note?.trim() || "Quoted directly.",
      substituteOf: input.substituteOf?.trim() || null,
    },
  });

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function awardQuoteBidDb(
  userId: string,
  input: {
    businessId?: string;
    quoteId: string;
    supplierId: string | null;
  }
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  const quote = await prisma.quoteRequest.findFirst({
    where: { id: input.quoteId, businessId: biz.id },
  });
  if (!quote) throw new AppError("Quote request not found.", 404);

  if (input.supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: input.supplierId, businessId: biz.id },
    });
    if (!supplier) throw new AppError("Selected supplier not found.", 404);
  }

  await prisma.quoteRequest.update({
    where: { id: quote.id },
    data: input.supplierId
      ? { status: "AWARDED", awardedSupplierId: input.supplierId }
      : { status: "OPEN", awardedSupplierId: null },
  });

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function onboardShopDb(
  userId: string,
  input: {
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
  }
): Promise<DashboardSnapshot> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  await prisma.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: biz.id },
      data: {
        name: input.shopName.trim() || biz.name,
        ownerName: input.ownerName.trim() || biz.ownerName,
        businessType: input.businessType || biz.businessType,
        onboardingCompleted: true,
        ...(input.aiConsentAccepted ? { aiConsentAcceptedAt: new Date() } : {}),
      },
    });

    for (const item of input.openingStock) {
      const name = item.name.trim();
      if (!name || !Number.isFinite(item.currentStock) || item.currentStock < 0) {
        continue;
      }
      const existing = await tx.product.findFirst({
        where: {
          businessId: biz.id,
          name: { equals: name, mode: "insensitive" },
        },
      });
      if (existing) {
        const delta = roundQty(item.currentStock - num(existing.currentStock));
        await tx.product.update({
          where: { id: existing.id },
          data: {
            currentStock: roundQty(item.currentStock),
            ...(item.lowStockThreshold !== undefined
              ? { lowStockThreshold: roundQty(Math.max(0, item.lowStockThreshold)) }
              : {}),
          },
        });
        if (delta !== 0) {
          await tx.inventoryMovement.create({
            data: {
              businessId: biz.id,
              productId: existing.id,
              deltaQuantity: delta,
              balanceAfter: roundQty(item.currentStock),
              movementType: "MANUAL_ADJUSTMENT",
              note: "Opening stock onboarding update",
            },
          });
        }
      } else {
        const createdProd = await tx.product.create({
          data: {
            businessId: biz.id,
            name,
            category: "Opening Stock",
            unit: item.unit || "packet",
            currentStock: roundQty(item.currentStock),
            lowStockThreshold: roundQty(Math.max(0, item.lowStockThreshold ?? 5)),
          },
        });
        await tx.inventoryMovement.create({
          data: {
            businessId: biz.id,
            productId: createdProd.id,
            deltaQuantity: roundQty(item.currentStock),
            balanceAfter: roundQty(item.currentStock),
            movementType: "OPENING_STOCK",
            note: "Opening stock onboarding",
          },
        });
      }
    }

    for (const sup of input.openingSuppliers) {
      const name = sup.name.trim();
      if (!name || !Number.isFinite(sup.existingDue) || sup.existingDue < 0) {
        continue;
      }
      const due = roundMoney(Math.max(0, sup.existingDue));
      const existing = await tx.supplier.findFirst({
        where: {
          businessId: biz.id,
          name: { equals: name, mode: "insensitive" },
        },
      });
      if (existing) {
        await tx.supplier.update({
          where: { id: existing.id },
          data: {
            openingDue: due,
            currentDue: roundMoney(num(existing.currentDue) + due),
          },
        });
      } else {
        const cleanPhone = sup.phone?.trim() || null;
        await tx.supplier.create({
          data: {
            businessId: biz.id,
            name,
            role: "Owner",
            phone: cleanPhone,
            whatsapp: cleanPhone ? cleanPhone.replace(/\D/g, "") : null,
            openingDue: due,
            totalPurchases: due,
            totalPaid: 0,
            currentDue: due,
            nextDueDate: due > 0 ? new Date(Date.now() + 2 * 86400000) : null,
          },
        });
      }
    }
  });

  return getDashboardSnapshotDb(userId, biz.id);
}

export async function recordPilotRejectionDb(
  userId: string,
  input: {
    businessId?: string;
    inputMode: InputSourceType;
    intentType: string;
    durationMs?: number | null;
  }
): Promise<void> {
  const prisma = getPrisma();
  const { activeBizRow: biz } = await resolveOwnedBusinessDb(
    userId,
    input.businessId
  );

  await prisma.pilotMetricEvent.create({
    data: {
      businessId: biz.id,
      sessionId: `sess_${Date.now()}`,
      inputMode: input.inputMode,
      intentType: input.intentType,
      aiGenerated: true,
      confirmedWithoutEdit: false,
      editedFields: [],
      wasRejected: true,
      durationMs: input.durationMs ?? null,
    },
  });
}
