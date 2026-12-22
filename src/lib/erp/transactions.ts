import {
  AlertDTO,
  AliasTargetType,
  DashboardSnapshot,
  InputSourceType,
  InventoryMovementDTO,
  PaymentMode,
  ProductDTO,
  PurchaseDTO,
  PurchaseItemDTO,
  QuoteRequestDTO,
  SupplierDTO,
  SupplierKind,
  SupplierPaymentDTO,
} from "../types";
import { DemoStoreState, readDemoStore, writeDemoStore } from "../store/demo-store";
import {
  calculatePurchaseTotals,
  evaluateAlertsForState,
  isSameLocalDay,
  roundMoney,
  roundQty,
} from "./calculations";
import { upsertAliasInMemory } from "./memory-engine";

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function recalculateSupplierNextDueDate(
  supplierId: string,
  purchases: PurchaseDTO[]
): string | null {
  const activeWithDue = purchases
    .filter(
      (p) =>
        p.supplierId === supplierId &&
        p.status === "CONFIRMED" &&
        p.dueAmount > 0 &&
        p.dueDate
    )
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());
  return activeWithDue[0]?.dueDate ?? null;
}

function refreshBusinessAlerts(state: DemoStoreState, businessId: string, now: Date) {
  const otherAlerts = state.alerts.filter((a) => a.businessId !== businessId);
  const bizProducts = state.products.filter((p) => p.businessId === businessId);
  const bizSuppliers = state.suppliers.filter((s) => s.businessId === businessId);
  const bizExisting = state.alerts.filter((a) => a.businessId === businessId);
  const updated = evaluateAlertsForState(
    businessId,
    bizProducts,
    bizSuppliers,
    bizExisting,
    now
  );
  state.alerts = [...otherAlerts, ...updated];
}

export function getDashboardSnapshot(requestedBusinessId?: string): DashboardSnapshot {
  const state = readDemoStore();
  const businessId = requestedBusinessId || state.activeBusinessId;
  const business =
    state.businesses.find((b) => b.id === businessId) ?? state.businesses[0];

  const now = new Date();
  const products = state.products
    .filter((p) => p.businessId === business.id && p.isActive)
    .sort((a, b) => a.name.localeCompare(b.name));
  const suppliers = state.suppliers
    .filter((s) => s.businessId === business.id && s.isActive)
    .sort((a, b) => b.currentDue - a.currentDue || a.name.localeCompare(b.name));
  const purchases = state.purchases
    .filter((p) => p.businessId === business.id)
    .sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());
  const payments = state.payments
    .filter((p) => p.businessId === business.id)
    .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  const movements = state.movements
    .filter((m) => m.businessId === business.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const alerts = state.alerts
    .filter((a) => a.businessId === business.id)
    .sort((a, b) => {
      const order = { URGENT: 0, WARNING: 1, INFO: 2 };
      return order[a.severity] - order[b.severity];
    });
  const aliases = state.aliases
    .filter((a) => a.businessId === business.id)
    .sort((a, b) => b.usageCount - a.usageCount);
  const pilotEvents = state.pilotEvents
    .filter((e) => e.businessId === business.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const quoteRequests = (state.quoteRequests || [])
    .filter((q) => q.businessId === business.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const confirmedPurchases = purchases.filter((p) => p.status === "CONFIRMED");
  const purchasesToday = roundMoney(
    confirmedPurchases
      .filter((p) => isSameLocalDay(p.purchasedAt, now))
      .reduce((sum, p) => sum + p.totalAmount, 0)
  );
  const paymentsToday = roundMoney(
    payments
      .filter(
        (p) =>
          p.paymentType !== "REVERSAL_CREDIT" && isSameLocalDay(p.paidAt, now)
      )
      .reduce((sum, p) => sum + p.amount, 0)
  );
  const totalSupplierDue = roundMoney(
    suppliers.reduce((sum, s) => sum + s.currentDue, 0)
  );
  const lowStockCount = products.filter(
    (p) => p.currentStock <= p.lowStockThreshold
  ).length;
  const paymentsDueSoonCount = alerts.filter(
    (a) => a.type === "PAYMENT_DUE" && a.status === "ACTIVE"
  ).length;

  const totalPurchasesAllTime = roundMoney(
    suppliers.reduce((sum, s) => sum + s.totalPurchases, 0)
  );
  const totalPaidAllTime = roundMoney(
    suppliers.reduce((sum, s) => sum + s.totalPaid, 0)
  );

  return {
    business,
    allBusinesses: state.businesses,
    metrics: {
      purchasesToday,
      paymentsToday,
      totalSupplierDue,
      lowStockCount,
      paymentsDueSoonCount,
      totalPurchasesAllTime,
      totalPaidAllTime,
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

export function switchActiveBusiness(businessId: string): DashboardSnapshot {
  const state = readDemoStore();
  const exists = state.businesses.some((b) => b.id === businessId);
  if (!exists) throw new Error("Business not found.");
  state.activeBusinessId = businessId;
  writeDemoStore(state);
  return getDashboardSnapshot(businessId);
}

export interface ConfirmPurchaseInput {
  businessId?: string;
  supplierId: string | null;
  supplierName: string;
  supplierPhone?: string | null;
  supplierRawAlias?: string | null;
  items: Array<{
    productId: string | null;
    productName: string;
    rawAlias?: string | null;
    category?: string;
    unit: string;
    quantity: number;
    lineTotal: number;
  }>;
  paidAmount: number;
  paymentMode?: PaymentMode;
  dueDateIso?: string | null;
  sourceType: InputSourceType;
  rawInputText?: string | null;
  notes?: string | null;
  pilotMeta?: {
    sessionId?: string;
    aiGenerated?: boolean;
    confirmedWithoutEdit?: boolean;
    editedFields?: string[];
    durationMs?: number | null;
  };
}

export function confirmPurchase(input: ConfirmPurchaseInput): {
  purchase: PurchaseDTO;
  snapshot: DashboardSnapshot;
} {
  const state = readDemoStore();
  const businessId = input.businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  const { totalAmount, paidAmount, dueAmount } = calculatePurchaseTotals(
    input.items,
    input.paidAmount
  );

  if (!input.supplierName.trim()) {
    throw new Error("Supplier name is required.");
  }

  // 1. Resolve or create Supplier
  let supplier: SupplierDTO | undefined = input.supplierId
    ? state.suppliers.find((s) => s.id === input.supplierId && s.businessId === businessId)
    : state.suppliers.find(
        (s) =>
          s.businessId === businessId &&
          s.name.toLowerCase() === input.supplierName.trim().toLowerCase()
      );

  if (!supplier) {
    const cleanPhone = input.supplierPhone?.trim() || null;
    supplier = {
      id: uid("sup"),
      businessId,
      name: input.supplierName.trim(),
      contactPerson: null,
      role: "Owner",
      email: null,
      phone: cleanPhone,
      whatsapp: cleanPhone ? cleanPhone.replace(/\D/g, "") : null,
      city: null,
      category: "General",
      kind: "SUPPLIER",
      starred: false,
      rating: 4,
      paymentTerms: 15,
      leadTimeDays: 2,
      onTimeRate: 0.95,
      openingDue: 0,
      totalPurchases: 0,
      totalPaid: 0,
      currentDue: 0,
      nextDueDate: null,
      isActive: true,
      createdAt: nowIso,
    };
    state.suppliers.push(supplier);
  }

  // Learn supplier alias if raw spoken text differs from official name
  if (input.supplierRawAlias) {
    state.aliases = upsertAliasInMemory(state.aliases, {
      businessId,
      rawAlias: input.supplierRawAlias,
      targetType: "SUPPLIER",
      targetId: supplier.id,
      targetName: supplier.name,
      nowIso,
    });
  }

  // 2. Create Purchase & Items + Update Stock + Movements
  const purchaseId = uid("pur");
  const purchaseItems: PurchaseItemDTO[] = [];

  for (const rawItem of input.items) {
    let product = rawItem.productId
      ? state.products.find((p) => p.id === rawItem.productId && p.businessId === businessId)
      : state.products.find(
          (p) =>
            p.businessId === businessId &&
            p.name.toLowerCase() === rawItem.productName.trim().toLowerCase()
        );

    if (!product) {
      product = {
        id: uid("prod"),
        businessId,
        name: rawItem.productName.trim(),
        category: rawItem.category || "General",
        unit: rawItem.unit || "packet",
        currentStock: 0,
        lowStockThreshold: 5,
        defaultBuyPrice: roundMoney(rawItem.lineTotal / rawItem.quantity),
        isActive: true,
        updatedAt: nowIso,
      };
      state.products.push(product);
    }

    // Atomic stock increment
    product.currentStock = roundQty(product.currentStock + rawItem.quantity);
    product.updatedAt = nowIso;

    // Learn product alias if raw spoken text differs
    if (rawItem.rawAlias) {
      state.aliases = upsertAliasInMemory(state.aliases, {
        businessId,
        rawAlias: rawItem.rawAlias,
        targetType: "PRODUCT",
        targetId: product.id,
        targetName: product.name,
        nowIso,
      });
    }

    const movement: InventoryMovementDTO = {
      id: uid("mov"),
      businessId,
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      purchaseId,
      deltaQuantity: roundQty(rawItem.quantity),
      balanceAfter: product.currentStock,
      movementType: "PURCHASE_IN",
      note: `Purchase from ${supplier.name}`,
      createdAt: nowIso,
    };
    state.movements.push(movement);

    purchaseItems.push({
      id: uid("pitem"),
      purchaseId,
      productId: product.id,
      productName: product.name,
      quantity: roundQty(rawItem.quantity),
      unit: rawItem.unit || product.unit,
      unitPrice: roundMoney(rawItem.lineTotal / rawItem.quantity),
      lineTotal: roundMoney(rawItem.lineTotal),
    });
  }

  const purchase: PurchaseDTO = {
    id: purchaseId,
    businessId,
    supplierId: supplier.id,
    supplierName: supplier.name,
    totalAmount,
    paidAmount,
    dueAmount,
    dueDate: dueAmount > 0 ? input.dueDateIso ?? null : null,
    status: "CONFIRMED",
    sourceType: input.sourceType,
    rawInputText: input.rawInputText ?? null,
    notes: input.notes ?? null,
    purchasedAt: nowIso,
    reversedAt: null,
    reversalReason: null,
    items: purchaseItems,
  };
  state.purchases.push(purchase);

  // 3. Upfront Payment Ledger entry
  if (paidAmount > 0) {
    state.payments.push({
      id: uid("pay"),
      businessId,
      supplierId: supplier.id,
      supplierName: supplier.name,
      purchaseId,
      amount: paidAmount,
      paymentMode: input.paymentMode || "CASH",
      paymentType: "PURCHASE_UPFRONT",
      note: `Upfront payment for bill`,
      paidAt: nowIso,
    });
  }

  // 4. Update Supplier Balances & Next Due Date
  supplier.totalPurchases = roundMoney(supplier.totalPurchases + totalAmount);
  supplier.totalPaid = roundMoney(supplier.totalPaid + paidAmount);
  supplier.currentDue = roundMoney(supplier.currentDue + dueAmount);
  const earliestDue = recalculateSupplierNextDueDate(supplier.id, state.purchases);
  supplier.nextDueDate = earliestDue ?? supplier.nextDueDate;

  // 5. Re-evaluate Alerts
  refreshBusinessAlerts(state, businessId, now);

  // 6. Pilot Telemetry
  if (input.pilotMeta) {
    state.pilotEvents.push({
      id: uid("pm"),
      businessId,
      sessionId: input.pilotMeta.sessionId || uid("sess"),
      inputMode: input.sourceType,
      intentType: "PURCHASE",
      aiGenerated: Boolean(input.pilotMeta.aiGenerated),
      confirmedWithoutEdit: Boolean(input.pilotMeta.confirmedWithoutEdit),
      editedFields: input.pilotMeta.editedFields ?? [],
      wasRejected: false,
      durationMs: input.pilotMeta.durationMs ?? null,
      alertAction: null,
      createdAt: nowIso,
    });
  }

  writeDemoStore(state);
  return { purchase, snapshot: getDashboardSnapshot(businessId) };
}

export function reversePurchase(
  purchaseId: string,
  reason = "Reversed by shopkeeper",
  businessId?: string
): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  const purchase = state.purchases.find(
    (p) => p.id === purchaseId && p.businessId === bizId
  );
  if (!purchase) throw new Error("Purchase not found.");
  if (purchase.status === "REVERSED") {
    throw new Error("Purchase is already reversed.");
  }

  // 1. Reverse stock for each item
  for (const item of purchase.items) {
    const product = state.products.find(
      (p) => p.id === item.productId && p.businessId === bizId
    );
    if (product) {
      product.currentStock = roundQty(Math.max(0, product.currentStock - item.quantity));
      product.updatedAt = nowIso;

      state.movements.push({
        id: uid("mov"),
        businessId: bizId,
        productId: product.id,
        productName: product.name,
        unit: product.unit,
        purchaseId: purchase.id,
        deltaQuantity: roundQty(-item.quantity),
        balanceAfter: product.currentStock,
        movementType: "PURCHASE_REVERSAL",
        note: `Reversed bill from ${purchase.supplierName}`,
        createdAt: nowIso,
      });
    }
  }

  // 2. Reverse Supplier Totals & Due
  const supplier = state.suppliers.find(
    (s) => s.id === purchase.supplierId && s.businessId === bizId
  );
  if (supplier) {
    supplier.totalPurchases = roundMoney(
      Math.max(0, supplier.totalPurchases - purchase.totalAmount)
    );
    supplier.totalPaid = roundMoney(
      Math.max(0, supplier.totalPaid - purchase.paidAmount)
    );
    supplier.currentDue = roundMoney(
      Math.max(0, supplier.currentDue - purchase.dueAmount)
    );

    if (purchase.paidAmount > 0) {
      state.payments.push({
        id: uid("pay"),
        businessId: bizId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        purchaseId: purchase.id,
        amount: -purchase.paidAmount,
        paymentMode: "CASH",
        paymentType: "REVERSAL_CREDIT",
        note: `Reversal of upfront payment (${reason})`,
        paidAt: nowIso,
      });
    }
  }

  // 3. Mark purchase REVERSED (never hard deleted)
  purchase.status = "REVERSED";
  purchase.reversedAt = nowIso;
  purchase.reversalReason = reason;

  if (supplier) {
    supplier.nextDueDate = recalculateSupplierNextDueDate(
      supplier.id,
      state.purchases
    );
  }

  refreshBusinessAlerts(state, bizId, now);
  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export interface RecordSupplierPaymentInput {
  businessId?: string;
  supplierId: string;
  amount: number;
  paymentMode: PaymentMode;
  note?: string | null;
  supplierRawAlias?: string | null;
  pilotMeta?: {
    sessionId?: string;
    inputMode?: InputSourceType;
    aiGenerated?: boolean;
    confirmedWithoutEdit?: boolean;
    editedFields?: string[];
    durationMs?: number | null;
  };
}

export function recordSupplierPayment(input: RecordSupplierPaymentInput): {
  payment: SupplierPaymentDTO;
  snapshot: DashboardSnapshot;
} {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  const supplier = state.suppliers.find(
    (s) => s.id === input.supplierId && s.businessId === bizId
  );
  if (!supplier) throw new Error("Supplier not found.");

  const amount = roundMoney(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (amount > supplier.currentDue) {
    throw new Error(
      `Payment (${amount}) cannot exceed current due (${supplier.currentDue}).`
    );
  }

  if (input.supplierRawAlias) {
    state.aliases = upsertAliasInMemory(state.aliases, {
      businessId: bizId,
      rawAlias: input.supplierRawAlias,
      targetType: "SUPPLIER",
      targetId: supplier.id,
      targetName: supplier.name,
      nowIso,
    });
  }

  // Reduce due on oldest open purchases for clean tracking
  let remainingToAllocate = amount;
  const openPurchases = state.purchases
    .filter(
      (p) =>
        p.businessId === bizId &&
        p.supplierId === supplier.id &&
        p.status === "CONFIRMED" &&
        p.dueAmount > 0
    )
    .sort((a, b) => new Date(a.purchasedAt).getTime() - new Date(b.purchasedAt).getTime());

  for (const p of openPurchases) {
    if (remainingToAllocate <= 0) break;
    const apply = roundMoney(Math.min(remainingToAllocate, p.dueAmount));
    p.paidAmount = roundMoney(p.paidAmount + apply);
    p.dueAmount = roundMoney(p.dueAmount - apply);
    remainingToAllocate = roundMoney(remainingToAllocate - apply);
  }

  supplier.totalPaid = roundMoney(supplier.totalPaid + amount);
  supplier.currentDue = roundMoney(Math.max(0, supplier.currentDue - amount));
  supplier.nextDueDate =
    supplier.currentDue === 0
      ? null
      : recalculateSupplierNextDueDate(supplier.id, state.purchases) ??
        supplier.nextDueDate;

  const payment: SupplierPaymentDTO = {
    id: uid("pay"),
    businessId: bizId,
    supplierId: supplier.id,
    supplierName: supplier.name,
    purchaseId: null,
    amount,
    paymentMode: input.paymentMode,
    paymentType: "DUE_SETTLEMENT",
    note: input.note || "Supplier due payment",
    paidAt: nowIso,
  };
  state.payments.push(payment);

  if (input.pilotMeta) {
    state.pilotEvents.push({
      id: uid("pm"),
      businessId: bizId,
      sessionId: input.pilotMeta.sessionId || uid("sess"),
      inputMode: input.pilotMeta.inputMode || "MANUAL",
      intentType: "SUPPLIER_PAYMENT",
      aiGenerated: Boolean(input.pilotMeta.aiGenerated),
      confirmedWithoutEdit: Boolean(input.pilotMeta.confirmedWithoutEdit),
      editedFields: input.pilotMeta.editedFields ?? [],
      wasRejected: false,
      durationMs: input.pilotMeta.durationMs ?? null,
      alertAction: null,
      createdAt: nowIso,
    });
  }

  refreshBusinessAlerts(state, bizId, now);
  writeDemoStore(state);
  return { payment, snapshot: getDashboardSnapshot(bizId) };
}

export function adjustInventoryStock(input: {
  businessId?: string;
  productId?: string | null;
  name?: string;
  category?: string;
  unit?: string;
  newStock: number;
  lowStockThreshold?: number;
  note?: string;
}): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  if (!Number.isFinite(input.newStock) || input.newStock < 0) {
    throw new Error("Stock quantity cannot be negative.");
  }

  let product = input.productId
    ? state.products.find((p) => p.id === input.productId && p.businessId === bizId)
    : undefined;

  if (!product) {
    if (!input.name?.trim()) throw new Error("Product name is required.");
    product = {
      id: uid("prod"),
      businessId: bizId,
      name: input.name.trim(),
      category: input.category?.trim() || "General",
      unit: input.unit?.trim() || "packet",
      currentStock: roundQty(input.newStock),
      lowStockThreshold: roundQty(input.lowStockThreshold ?? 5),
      defaultBuyPrice: null,
      isActive: true,
      updatedAt: nowIso,
    };
    state.products.push(product);
    state.movements.push({
      id: uid("mov"),
      businessId: bizId,
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      purchaseId: null,
      deltaQuantity: product.currentStock,
      balanceAfter: product.currentStock,
      movementType: "OPENING_STOCK",
      note: input.note || "Opening stock added",
      createdAt: nowIso,
    });
  } else {
    const delta = roundQty(input.newStock - product.currentStock);
    product.currentStock = roundQty(input.newStock);
    if (input.lowStockThreshold !== undefined) {
      product.lowStockThreshold = roundQty(Math.max(0, input.lowStockThreshold));
    }
    product.updatedAt = nowIso;
    if (delta !== 0) {
      state.movements.push({
        id: uid("mov"),
        businessId: bizId,
        productId: product.id,
        productName: product.name,
        unit: product.unit,
        purchaseId: null,
        deltaQuantity: delta,
        balanceAfter: product.currentStock,
        movementType: "MANUAL_ADJUSTMENT",
        note: input.note || "Manual stock update",
        createdAt: nowIso,
      });
    }
  }

  refreshBusinessAlerts(state, bizId, now);
  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function onboardShop(input: {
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
}): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  const biz = state.businesses.find((b) => b.id === bizId);
  if (!biz) throw new Error("Business not found.");

  biz.name = input.shopName.trim() || biz.name;
  biz.ownerName = input.ownerName.trim() || biz.ownerName;
  biz.businessType = input.businessType || biz.businessType;
  biz.aiConsentAcceptedAt = input.aiConsentAccepted ? nowIso : biz.aiConsentAcceptedAt;
  biz.onboardingCompleted = true;

  for (const item of input.openingStock) {
    if (!item.name.trim()) continue;
    const existing = state.products.find(
      (p) =>
        p.businessId === bizId &&
        p.name.toLowerCase() === item.name.trim().toLowerCase()
    );
    if (existing) {
      existing.currentStock = roundQty(item.currentStock);
      if (item.lowStockThreshold !== undefined) {
        existing.lowStockThreshold = roundQty(item.lowStockThreshold);
      }
      existing.updatedAt = nowIso;
    } else {
      const prod: ProductDTO = {
        id: uid("prod"),
        businessId: bizId,
        name: item.name.trim(),
        category: "Opening Stock",
        unit: item.unit || "packet",
        currentStock: roundQty(item.currentStock),
        lowStockThreshold: roundQty(item.lowStockThreshold ?? 5),
        defaultBuyPrice: null,
        isActive: true,
        updatedAt: nowIso,
      };
      state.products.push(prod);
      state.movements.push({
        id: uid("mov"),
        businessId: bizId,
        productId: prod.id,
        productName: prod.name,
        unit: prod.unit,
        purchaseId: null,
        deltaQuantity: prod.currentStock,
        balanceAfter: prod.currentStock,
        movementType: "OPENING_STOCK",
        note: "Opening stock onboarding",
        createdAt: nowIso,
      });
    }
  }

  for (const sup of input.openingSuppliers) {
    if (!sup.name.trim()) continue;
    const due = roundMoney(Math.max(0, sup.existingDue));
    const existing = state.suppliers.find(
      (s) =>
        s.businessId === bizId &&
        s.name.toLowerCase() === sup.name.trim().toLowerCase()
    );
    if (existing) {
      existing.openingDue = due;
      existing.currentDue = roundMoney(existing.currentDue + due);
    } else {
      const cleanPhone = sup.phone?.trim() || null;
      state.suppliers.push({
        id: uid("sup"),
        businessId: bizId,
        name: sup.name.trim(),
        contactPerson: null,
        role: "Owner",
        email: null,
        phone: cleanPhone,
        whatsapp: cleanPhone ? cleanPhone.replace(/\D/g, "") : null,
        city: null,
        category: "General",
        kind: "SUPPLIER",
        starred: false,
        rating: 4,
        paymentTerms: 15,
        leadTimeDays: 2,
        onTimeRate: 0.95,
        openingDue: due,
        totalPurchases: due,
        totalPaid: 0,
        currentDue: due,
        nextDueDate: due > 0 ? new Date(now.getTime() + 2 * 86400000).toISOString() : null,
        isActive: true,
        createdAt: nowIso,
      });
    }
  }

  refreshBusinessAlerts(state, bizId, now);
  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function actOnAlert(
  alertId: string,
  action: "DONE" | "IGNORED" | "SNOOZED" | "ACTIVE",
  businessId?: string
): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  const alert = state.alerts.find((a) => a.id === alertId && a.businessId === bizId);
  if (!alert) throw new Error("Alert not found.");

  alert.status = action;
  alert.snoozedUntil =
    action === "SNOOZED"
      ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
      : null;
  alert.updatedAt = nowIso;

  state.pilotEvents.push({
    id: uid("pm"),
    businessId: bizId,
    sessionId: uid("sess"),
    inputMode: "MANUAL",
    intentType: "ALERT_ACTION",
    aiGenerated: false,
    confirmedWithoutEdit: true,
    editedFields: [],
    wasRejected: false,
    durationMs: null,
    alertAction: action,
    createdAt: nowIso,
  });

  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function deleteShopAlias(aliasId: string, businessId?: string): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = businessId || state.activeBusinessId;
  state.aliases = state.aliases.filter(
    (a) => !(a.id === aliasId && a.businessId === bizId)
  );
  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function createShopAlias(input: {
  businessId?: string;
  rawAlias: string;
  targetType: AliasTargetType;
  targetId: string;
}): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const nowIso = new Date().toISOString();
  const cleanAlias = input.rawAlias.trim();
  if (!cleanAlias) throw new Error("Spoken phrase / nickname is required.");

  let targetName = "";
  if (input.targetType === "SUPPLIER") {
    const sup = state.suppliers.find((s) => s.id === input.targetId && s.businessId === bizId);
    if (!sup) throw new Error("Selected supplier not found.");
    targetName = sup.name;
  } else {
    const prod = state.products.find((p) => p.id === input.targetId && p.businessId === bizId);
    if (!prod) throw new Error("Selected product not found.");
    targetName = prod.name;
  }

  state.aliases = upsertAliasInMemory(state.aliases, {
    businessId: bizId,
    rawAlias: cleanAlias,
    targetType: input.targetType,
    targetId: input.targetId,
    targetName,
    nowIso,
  });

  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export interface UpsertSupplierInput {
  businessId?: string;
  supplierId?: string;
  name?: string;
  contactPerson?: string | null;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  city?: string | null;
  category?: string;
  kind?: SupplierKind;
  starred?: boolean;
  rating?: number;
  paymentTerms?: number;
  leadTimeDays?: number;
  openingDue?: number;
}

export function upsertSupplier(input: UpsertSupplierInput): {
  supplier: SupplierDTO;
  snapshot: DashboardSnapshot;
} {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const now = new Date();
  const nowIso = now.toISOString();

  if (input.supplierId) {
    const existing = state.suppliers.find(
      (s) => s.id === input.supplierId && s.businessId === bizId
    );
    if (!existing) throw new Error("Supplier not found.");

    if (input.name !== undefined && input.name.trim()) {
      existing.name = input.name.trim();
    }
    if (input.contactPerson !== undefined) existing.contactPerson = input.contactPerson?.trim() || null;
    if (input.role !== undefined) existing.role = input.role?.trim() || null;
    if (input.email !== undefined) existing.email = input.email?.trim() || null;
    if (input.phone !== undefined) existing.phone = input.phone?.trim() || null;
    if (input.whatsapp !== undefined) {
      const cleanedWa = input.whatsapp?.replace(/[^\d]/g, "") || null;
      existing.whatsapp = cleanedWa;
    } else if (input.phone !== undefined && !existing.whatsapp && input.phone) {
      existing.whatsapp = input.phone.replace(/[^\d]/g, "") || null;
    }
    if (input.city !== undefined) existing.city = input.city?.trim() || null;
    if (input.category !== undefined) existing.category = input.category.trim() || "General";
    if (input.kind !== undefined) existing.kind = input.kind;
    if (input.starred !== undefined) existing.starred = input.starred;
    if (input.rating !== undefined) existing.rating = Math.min(5, Math.max(1, Math.round(input.rating)));
    if (input.paymentTerms !== undefined) existing.paymentTerms = Math.max(0, Math.round(input.paymentTerms));
    if (input.leadTimeDays !== undefined) existing.leadTimeDays = Math.max(1, Math.round(input.leadTimeDays));

    writeDemoStore(state);
    return { supplier: existing, snapshot: getDashboardSnapshot(bizId) };
  }

  const name = input.name?.trim();
  if (!name) throw new Error("Supplier name is required.");
  const duplicate = state.suppliers.find(
    (s) => s.businessId === bizId && s.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) throw new Error(`${name} is already in your suppliers.`);

  const due = roundMoney(Math.max(0, input.openingDue ?? 0));
  const cleanPhone = input.phone?.trim() || null;
  const cleanWa =
    input.whatsapp?.replace(/[^\d]/g, "") ||
    (cleanPhone ? cleanPhone.replace(/[^\d]/g, "") : null);

  const created: SupplierDTO = {
    id: uid("sup"),
    businessId: bizId,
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
    nextDueDate: due > 0 ? new Date(now.getTime() + 2 * 86400000).toISOString() : null,
    isActive: true,
    createdAt: nowIso,
  };

  state.suppliers.push(created);
  refreshBusinessAlerts(state, bizId, now);
  writeDemoStore(state);
  return { supplier: created, snapshot: getDashboardSnapshot(bizId) };
}

export function createQuoteRequest(input: {
  businessId?: string;
  title: string;
  productId: string;
  quantity: number;
  dueDays: number;
}): { quote: QuoteRequestDTO; snapshot: DashboardSnapshot } {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const nowIso = new Date().toISOString();

  const prod = state.products.find((p) => p.id === input.productId && p.businessId === bizId);
  if (!prod) throw new Error("Product not found.");
  if (!input.title.trim()) throw new Error("Request title is required.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  const maxNum = (state.quoteRequests || [])
    .filter((q) => q.businessId === bizId)
    .reduce((max, q) => {
      const n = parseInt(q.number.replace(/\D/g, ""), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 100);

  const created: QuoteRequestDTO = {
    id: uid("rfq"),
    businessId: bizId,
    number: `RFQ-${maxNum + 1}`,
    title: input.title.trim(),
    productId: prod.id,
    productName: prod.name,
    productUnit: prod.unit,
    currentUnitCost: prod.defaultBuyPrice,
    quantity: roundQty(input.quantity),
    dueDays: Math.max(1, Math.round(input.dueDays || 5)),
    status: "OPEN",
    awardedSupplierId: null,
    createdAt: nowIso,
    bids: [],
  };

  state.quoteRequests = [created, ...(state.quoteRequests || [])];
  writeDemoStore(state);
  return { quote: created, snapshot: getDashboardSnapshot(bizId) };
}

export function addQuoteBid(input: {
  businessId?: string;
  quoteId: string;
  supplierId: string;
  unitPrice: number;
  leadDays: number;
  note?: string | null;
  substituteOf?: string | null;
}): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  const nowIso = new Date().toISOString();

  const quote = (state.quoteRequests || []).find(
    (q) => q.id === input.quoteId && q.businessId === bizId
  );
  if (!quote) throw new Error("Quote request not found.");

  const sup = state.suppliers.find((s) => s.id === input.supplierId && s.businessId === bizId);
  if (!sup) throw new Error("Supplier not found.");

  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) {
    throw new Error("Quoted unit price must be above zero.");
  }

  const cleanPrice = roundMoney(input.unitPrice);
  const cleanLead = Math.max(1, Math.round(input.leadDays || 1));
  const existing = quote.bids.find((b) => b.supplierId === sup.id);

  if (existing) {
    existing.unitPrice = cleanPrice;
    existing.leadDays = cleanLead;
    existing.note = input.note?.trim() || existing.note;
    existing.substituteOf = input.substituteOf?.trim() || null;
  } else {
    quote.bids.push({
      id: uid("bid"),
      quoteId: quote.id,
      supplierId: sup.id,
      supplierName: sup.name,
      unitPrice: cleanPrice,
      leadDays: cleanLead,
      note: input.note?.trim() || "Quoted directly.",
      substituteOf: input.substituteOf?.trim() || null,
      createdAt: nowIso,
    });
  }

  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function awardQuoteBid(input: {
  businessId?: string;
  quoteId: string;
  supplierId: string | null;
}): DashboardSnapshot {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;

  const quote = (state.quoteRequests || []).find(
    (q) => q.id === input.quoteId && q.businessId === bizId
  );
  if (!quote) throw new Error("Quote request not found.");

  if (input.supplierId) {
    quote.status = "AWARDED";
    quote.awardedSupplierId = input.supplierId;
  } else {
    quote.status = "OPEN";
    quote.awardedSupplierId = null;
  }

  writeDemoStore(state);
  return getDashboardSnapshot(bizId);
}

export function recordPilotRejection(input: {
  businessId?: string;
  inputMode: InputSourceType;
  intentType: string;
  durationMs?: number | null;
}): void {
  const state = readDemoStore();
  const bizId = input.businessId || state.activeBusinessId;
  state.pilotEvents.push({
    id: uid("pm"),
    businessId: bizId,
    sessionId: uid("sess"),
    inputMode: input.inputMode,
    intentType: input.intentType,
    aiGenerated: true,
    confirmedWithoutEdit: false,
    editedFields: [],
    wasRejected: true,
    durationMs: input.durationMs ?? null,
    alertAction: null,
    createdAt: new Date().toISOString(),
  });
  writeDemoStore(state);
}
