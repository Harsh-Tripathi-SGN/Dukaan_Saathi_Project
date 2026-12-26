export type PurchaseStatus = "CONFIRMED" | "REVERSED";
export type InputSourceType = "VOICE" | "TEXT" | "MANUAL";
export type MovementType =
  | "OPENING_STOCK"
  | "PURCHASE_IN"
  | "PURCHASE_REVERSAL"
  | "MANUAL_ADJUSTMENT";
export type PaymentMode = "CASH" | "UPI" | "BANK";
export type PaymentType =
  | "PURCHASE_UPFRONT"
  | "DUE_SETTLEMENT"
  | "OPENING_BALANCE"
  | "REVERSAL_CREDIT";
export type AlertType = "LOW_STOCK" | "PAYMENT_DUE";
export type AlertSeverity = "INFO" | "WARNING" | "URGENT";
export type AlertStatus = "ACTIVE" | "DONE" | "IGNORED" | "SNOOZED";
export type AliasTargetType = "PRODUCT" | "SUPPLIER";

export interface BusinessDTO {
  id: string;
  ownerUserId?: string;
  name: string;
  ownerName: string;
  businessType: string;
  enabledModules: string[];
  aiConsentAcceptedAt: string | null;
  onboardingCompleted: boolean;
}

export interface ProductDTO {
  id: string;
  businessId: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  defaultBuyPrice: number | null;
  isActive: boolean;
  updatedAt: string;
}

export type SupplierKind = "SUPPLIER" | "WHOLESALER";

export interface SupplierDTO {
  id: string;
  businessId: string;
  name: string;
  contactPerson: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  city: string | null;
  category: string;
  kind: SupplierKind;
  starred: boolean;
  rating: number;
  paymentTerms: number;
  leadTimeDays: number;
  onTimeRate: number;
  openingDue: number;
  totalPurchases: number;
  totalPaid: number;
  currentDue: number;
  nextDueDate: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface QuoteBidDTO {
  id: string;
  quoteId: string;
  supplierId: string;
  supplierName: string;
  unitPrice: number;
  leadDays: number;
  note: string | null;
  substituteOf: string | null;
  createdAt: string;
}

export interface QuoteRequestDTO {
  id: string;
  businessId: string;
  number: string;
  title: string;
  productId: string;
  productName: string;
  productUnit: string;
  currentUnitCost: number | null;
  quantity: number;
  dueDays: number;
  status: "OPEN" | "AWARDED";
  awardedSupplierId: string | null;
  createdAt: string;
  bids: QuoteBidDTO[];
}

export interface PurchaseItemDTO {
  id: string;
  purchaseId: string;
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
}

export interface PurchaseDTO {
  id: string;
  businessId: string;
  supplierId: string;
  supplierName: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  dueDate: string | null;
  status: PurchaseStatus;
  sourceType: InputSourceType;
  rawInputText: string | null;
  notes: string | null;
  purchasedAt: string;
  reversedAt: string | null;
  reversalReason: string | null;
  items: PurchaseItemDTO[];
}

export interface InventoryMovementDTO {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  unit: string;
  purchaseId: string | null;
  deltaQuantity: number;
  balanceAfter: number;
  movementType: MovementType;
  note: string | null;
  createdAt: string;
}

export interface SupplierPaymentDTO {
  id: string;
  businessId: string;
  supplierId: string;
  supplierName: string;
  purchaseId: string | null;
  amount: number;
  paymentMode: PaymentMode;
  paymentType: PaymentType;
  note: string | null;
  paidAt: string;
}

export interface AlertDTO {
  id: string;
  businessId: string;
  type: AlertType;
  entityType: string;
  entityId: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  snoozedUntil: string | null;
  dueAt: string | null;
  updatedAt: string;
}

export interface ShopAliasDTO {
  id: string;
  businessId: string;
  aliasText: string;
  rawAlias: string;
  targetType: AliasTargetType;
  targetId: string;
  targetName: string;
  usageCount: number;
  confidence: number;
  lastUsedAt: string;
}

export interface PilotMetricEventDTO {
  id: string;
  businessId: string;
  sessionId: string;
  inputMode: string;
  intentType: string;
  aiGenerated: boolean;
  confirmedWithoutEdit: boolean;
  editedFields: string[];
  wasRejected: boolean;
  durationMs: number | null;
  alertAction: string | null;
  createdAt: string;
}

export interface DisambiguationOption {
  id: string;
  label: string;
  subtitle?: string;
}

export interface ParsedLineItemDraft {
  rawProductText: string;
  productId: string | null;
  productName: string;
  quantity: number | null;
  unit: string;
  lineTotal: number | null;
  needsDisambiguation: boolean;
  candidates: DisambiguationOption[];
  missingFields: string[];
}

export interface ParsedSupplierDraft {
  name: string;
  contactPerson: string | null;
  role: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  city: string | null;
  category: string | null;
  kind: SupplierKind;
  openingDue: number | null;
  paymentTerms: number | null;
}

export interface ParsedTransactionDraft {
  intent: "PURCHASE" | "SUPPLIER_PAYMENT" | "ADD_SUPPLIER" | "UNKNOWN";
  rawInput: string;
  sanitizedInput: string;
  supplierRawText: string;
  supplierId: string | null;
  supplierName: string;
  supplierNeedsDisambiguation: boolean;
  supplierCandidates: DisambiguationOption[];
  newSupplierDraft?: ParsedSupplierDraft | null;
  items: ParsedLineItemDraft[];
  totalAmount: number | null;
  paidAmount: number;
  dueDateIso: string | null;
  dueDateLabel: string | null;
  paymentMode: PaymentMode;
  confidence: number;
  notes: string | null;
  learnedMappingsUsed: Array<{ alias: string; resolvedTo: string; targetType: AliasTargetType }>;
  uncertainQuestions: string[];
}

export interface DashboardSnapshot {
  business: BusinessDTO;
  allBusinesses: BusinessDTO[];
  metrics: {
    purchasesToday: number;
    paymentsToday: number;
    totalSupplierDue: number;
    lowStockCount: number;
    paymentsDueSoonCount: number;
    totalPurchasesAllTime: number;
    totalPaidAllTime: number;
  };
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
