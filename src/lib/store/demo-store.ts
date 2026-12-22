import fs from "fs";
import path from "path";
import { SEED_ALIASES, SEED_PRODUCTS, SEED_QUOTES, SEED_SUPPLIERS } from "../seed-data";
import {
  AlertDTO,
  BusinessDTO,
  InventoryMovementDTO,
  PilotMetricEventDTO,
  ProductDTO,
  PurchaseDTO,
  QuoteRequestDTO,
  ShopAliasDTO,
  SupplierDTO,
  SupplierPaymentDTO,
} from "../types";
import { evaluateAlertsForState } from "../erp/calculations";

export interface DemoStoreState {
  activeBusinessId: string;
  businesses: BusinessDTO[];
  products: ProductDTO[];
  suppliers: SupplierDTO[];
  purchases: PurchaseDTO[];
  payments: SupplierPaymentDTO[];
  movements: InventoryMovementDTO[];
  alerts: AlertDTO[];
  aliases: ShopAliasDTO[];
  pilotEvents: PilotMetricEventDTO[];
  quoteRequests: QuoteRequestDTO[];
}

const STORE_FILE = path.join(process.cwd(), ".dukaan-saathi-store.json");

function createInitialState(): DemoStoreState {
  const now = new Date();
  const nowIso = now.toISOString();
  const kiranaId = "biz_demo_kirana";
  const secondShopId = "biz_demo_hardware";

  const businesses: BusinessDTO[] = [
    {
      id: kiranaId,
      ownerUserId: "demo-user-001",
      name: "Apna Kirana Store",
      ownerName: "Rajesh",
      businessType: "KIRANA",
      enabledModules: ["PURCHASING", "INVENTORY", "SUPPLIERS", "PAYMENTS", "ALERTS"],
      aiConsentAcceptedAt: nowIso,
      onboardingCompleted: true,
    },
    {
      id: secondShopId,
      ownerUserId: "demo-user-001",
      name: "Verma Hardware & Electrical",
      ownerName: "Rajesh",
      businessType: "HARDWARE",
      enabledModules: ["PURCHASING", "INVENTORY", "SUPPLIERS", "PAYMENTS", "ALERTS"],
      aiConsentAcceptedAt: nowIso,
      onboardingCompleted: true,
    },
  ];

  const products: ProductDTO[] = [
    ...SEED_PRODUCTS.map((p) => ({
      id: p.id,
      businessId: kiranaId,
      name: p.name,
      category: p.category,
      unit: p.unit,
      currentStock: p.currentStock,
      lowStockThreshold: p.lowStockThreshold,
      defaultBuyPrice: p.defaultBuyPrice,
      isActive: true,
      updatedAt: nowIso,
    })),
    // Tenant 2 products (to demonstrate strict multi-tenant adaptive memory isolation)
    {
      id: "prod_hw_wire",
      businessId: secondShopId,
      name: "Polycab 1.5mm Wire Coil",
      category: "Electrical",
      unit: "box",
      currentStock: 6,
      lowStockThreshold: 4,
      defaultBuyPrice: 1450,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      id: "prod_hw_led",
      businessId: secondShopId,
      name: "Philips 9W LED Bulb",
      category: "Lighting",
      unit: "piece",
      currentStock: 8,
      lowStockThreshold: 12,
      defaultBuyPrice: 68,
      isActive: true,
      updatedAt: nowIso,
    },
  ];

  const suppliers: SupplierDTO[] = [
    ...SEED_SUPPLIERS.map((s) => ({
      id: s.id,
      businessId: kiranaId,
      name: s.name,
      contactPerson: s.contactPerson,
      role: s.role,
      email: s.email,
      phone: s.phone,
      whatsapp: s.whatsapp,
      city: s.city,
      category: s.category,
      kind: s.kind,
      starred: s.starred,
      rating: s.rating,
      paymentTerms: s.paymentTerms,
      leadTimeDays: s.leadTimeDays,
      onTimeRate: s.onTimeRate,
      openingDue: s.openingDue,
      totalPurchases: s.totalPurchases,
      totalPaid: s.totalPaid,
      currentDue: s.currentDue,
      nextDueDate:
        s.daysUntilDue !== null
          ? new Date(now.getTime() + s.daysUntilDue * 86400000).toISOString()
          : null,
      isActive: true,
      createdAt: nowIso,
    })),
    {
      id: "sup_hw_sharma",
      businessId: secondShopId,
      name: "Sharma General & Electricals",
      contactPerson: "Anil Sharma",
      role: "Owner",
      email: "anil@sharmaelectricals.in",
      phone: "+919811998877",
      whatsapp: "919811998877",
      city: "Delhi",
      category: "Electrical & Lighting",
      kind: "SUPPLIER",
      starred: true,
      rating: 5,
      paymentTerms: 15,
      leadTimeDays: 2,
      onTimeRate: 0.94,
      openingDue: 2500,
      totalPurchases: 2500,
      totalPaid: 0,
      currentDue: 2500,
      nextDueDate: new Date(now.getTime() + 2 * 86400000).toISOString(),
      isActive: true,
      createdAt: nowIso,
    },
  ];

  const samplePurchaseTime = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
  const purchases: PurchaseDTO[] = [
    {
      id: "pur_seed_1",
      businessId: kiranaId,
      supplierId: "sup_sharma",
      supplierName: "Sharma Traders",
      totalAmount: 4500,
      paidAmount: 0,
      dueAmount: 4500,
      dueDate: new Date(now.getTime() + 1 * 86400000).toISOString(),
      status: "CONFIRMED",
      sourceType: "VOICE",
      rawInputText: "Sharma ji se 20 box Parle-G biscuits aaye, 4500 ka bill, payment kal",
      notes: "Morning delivery",
      purchasedAt: samplePurchaseTime,
      reversedAt: null,
      reversalReason: null,
      items: [
        {
          id: "pitem_seed_1",
          purchaseId: "pur_seed_1",
          productId: "prod_parle_g_box",
          productName: "Parle-G Biscuits",
          quantity: 20,
          unit: "box",
          unitPrice: 225,
          lineTotal: 4500,
        },
      ],
    },
    {
      id: "pur_seed_2",
      businessId: kiranaId,
      supplierId: "sup_gupta",
      supplierName: "Gupta Wholesale",
      totalAmount: 3950,
      paidAmount: 2000,
      dueAmount: 1950,
      dueDate: new Date(now.getTime() + 3 * 86400000).toISOString(),
      status: "CONFIRMED",
      sourceType: "TEXT",
      rawInputText: "Gupta se 10 packet atta 5kg aur 10 bottle mustard oil aaye, total 3950, 2000 diye",
      notes: null,
      purchasedAt: samplePurchaseTime,
      reversedAt: null,
      reversalReason: null,
      items: [
        {
          id: "pitem_seed_2a",
          purchaseId: "pur_seed_2",
          productId: "prod_atta_5kg",
          productName: "Aashirvaad Atta 5kg",
          quantity: 10,
          unit: "packet",
          unitPrice: 225,
          lineTotal: 2250,
        },
        {
          id: "pitem_seed_2b",
          purchaseId: "pur_seed_2",
          productId: "prod_mustard_oil_1l",
          productName: "Dhara Mustard Oil 1L",
          quantity: 10,
          unit: "bottle",
          unitPrice: 170,
          lineTotal: 1700,
        },
      ],
    },
  ];

  const payments: SupplierPaymentDTO[] = [
    {
      id: "pay_seed_1",
      businessId: kiranaId,
      supplierId: "sup_gupta",
      supplierName: "Gupta Wholesale",
      purchaseId: "pur_seed_2",
      amount: 2000,
      paymentMode: "UPI",
      paymentType: "PURCHASE_UPFRONT",
      note: "Paid upfront during bill delivery",
      paidAt: samplePurchaseTime,
    },
  ];

  const movements: InventoryMovementDTO[] = [
    {
      id: "mov_seed_1",
      businessId: kiranaId,
      productId: "prod_parle_g_box",
      productName: "Parle-G Biscuits",
      unit: "box",
      purchaseId: "pur_seed_1",
      deltaQuantity: 20,
      balanceAfter: 6,
      movementType: "PURCHASE_IN",
      note: "Purchase from Sharma Traders",
      createdAt: samplePurchaseTime,
    },
    {
      id: "mov_seed_2",
      businessId: kiranaId,
      productId: "prod_atta_5kg",
      productName: "Aashirvaad Atta 5kg",
      unit: "packet",
      purchaseId: "pur_seed_2",
      deltaQuantity: 10,
      balanceAfter: 12,
      movementType: "PURCHASE_IN",
      note: "Purchase from Gupta Wholesale",
      createdAt: samplePurchaseTime,
    },
  ];

  const aliases: ShopAliasDTO[] = [
    ...SEED_ALIASES.map((a, idx) => ({
      id: `alias_seed_${idx + 1}`,
      businessId: kiranaId,
      aliasText: a.aliasText,
      rawAlias: a.rawAlias,
      targetType: a.targetType,
      targetId: a.targetId,
      targetName: a.targetName,
      usageCount: 3,
      confidence: 1,
      lastUsedAt: nowIso,
    })),
    {
      id: "alias_hw_sharma",
      businessId: secondShopId,
      aliasText: "sharma ji",
      rawAlias: "Sharma ji",
      targetType: "SUPPLIER",
      targetId: "sup_hw_sharma",
      targetName: "Sharma General & Electricals",
      usageCount: 2,
      confidence: 1,
      lastUsedAt: nowIso,
    },
  ];

  const alerts = [
    ...evaluateAlertsForState(
      kiranaId,
      products.filter((p) => p.businessId === kiranaId),
      suppliers.filter((s) => s.businessId === kiranaId),
      [],
      now
    ),
    ...evaluateAlertsForState(
      secondShopId,
      products.filter((p) => p.businessId === secondShopId),
      suppliers.filter((s) => s.businessId === secondShopId),
      [],
      now
    ),
  ];

  const pilotEvents: PilotMetricEventDTO[] = [
    {
      id: "pm_seed_1",
      businessId: kiranaId,
      sessionId: "sess_seed_1",
      inputMode: "VOICE",
      intentType: "PURCHASE",
      aiGenerated: true,
      confirmedWithoutEdit: true,
      editedFields: [],
      wasRejected: false,
      durationMs: 14200,
      alertAction: null,
      createdAt: samplePurchaseTime,
    },
    {
      id: "pm_seed_2",
      businessId: kiranaId,
      sessionId: "sess_seed_2",
      inputMode: "TEXT",
      intentType: "PURCHASE",
      aiGenerated: true,
      confirmedWithoutEdit: false,
      editedFields: ["paidAmount"],
      wasRejected: false,
      durationMs: 18500,
      alertAction: null,
      createdAt: samplePurchaseTime,
    },
  ];

  const quoteRequests: QuoteRequestDTO[] = SEED_QUOTES.map((q, qIdx) => {
    const prod = SEED_PRODUCTS.find((p) => p.id === q.productId);
    return {
      id: q.id,
      businessId: kiranaId,
      number: q.number,
      title: q.title,
      productId: q.productId,
      productName: prod?.name ?? "Item",
      productUnit: prod?.unit ?? "packet",
      currentUnitCost: prod?.defaultBuyPrice ?? null,
      quantity: q.quantity,
      dueDays: q.dueDays,
      status: q.status,
      awardedSupplierId: q.awardedSupplierId,
      createdAt: new Date(now.getTime() - (qIdx + 1) * 86400000).toISOString(),
      bids: q.bids.map((b) => {
        const sup = suppliers.find((s) => s.id === b.supplierId);
        return {
          id: b.id,
          quoteId: q.id,
          supplierId: b.supplierId,
          supplierName: sup?.name ?? "Supplier",
          unitPrice: b.unitPrice,
          leadDays: b.leadDays,
          note: b.note,
          substituteOf: b.substituteOf,
          createdAt: nowIso,
        };
      }),
    };
  });

  return {
    activeBusinessId: kiranaId,
    businesses,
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

function hydrateLegacyDemoState(rawState: DemoStoreState): DemoStoreState {
  const seed = createInitialState();
  const suppliers = (rawState.suppliers || []).map((s) => {
    const seedMatch = seed.suppliers.find((ss) => ss.id === s.id);
    return {
      ...s,
      contactPerson: s.contactPerson ?? seedMatch?.contactPerson ?? null,
      role: s.role ?? seedMatch?.role ?? null,
      email: s.email ?? seedMatch?.email ?? null,
      city: s.city ?? seedMatch?.city ?? null,
      category: s.category ?? seedMatch?.category ?? "General",
      kind: s.kind ?? seedMatch?.kind ?? "SUPPLIER",
      starred: s.starred ?? seedMatch?.starred ?? false,
      rating: s.rating ?? seedMatch?.rating ?? 4,
      paymentTerms: s.paymentTerms ?? seedMatch?.paymentTerms ?? 15,
      leadTimeDays: s.leadTimeDays ?? seedMatch?.leadTimeDays ?? 2,
      onTimeRate: s.onTimeRate ?? seedMatch?.onTimeRate ?? 0.95,
    };
  });
  return {
    ...rawState,
    suppliers,
    quoteRequests: Array.isArray(rawState.quoteRequests)
      ? rawState.quoteRequests
      : seed.quoteRequests,
  };
}

let inMemoryFallback: DemoStoreState | null = null;

export function readDemoStore(): DemoStoreState {
  if (process.env.NODE_ENV === "test") {
    if (!inMemoryFallback) {
      inMemoryFallback = createInitialState();
    }
    return structuredClone(inMemoryFallback);
  }
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      return hydrateLegacyDemoState(JSON.parse(raw) as DemoStoreState);
    }
  } catch {
    // Re-initialize on corrupt file
  }
  const initial = createInitialState();
  writeDemoStore(initial);
  return initial;
}

export function writeDemoStore(state: DemoStoreState): void {
  if (process.env.NODE_ENV === "test") {
    inMemoryFallback = structuredClone(state);
    return;
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), "utf8");
}

export function resetDemoStore(): DemoStoreState {
  const initial = createInitialState();
  writeDemoStore(initial);
  return initial;
}
