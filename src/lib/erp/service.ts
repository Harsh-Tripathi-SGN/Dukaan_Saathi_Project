import { AliasTargetType, DashboardSnapshot, InputSourceType } from "../types";
import {
  actOnAlertDb,
  addQuoteBidDb,
  adjustInventoryStockDb,
  awardQuoteBidDb,
  confirmPurchaseDb,
  createQuoteRequestDb,
  createShopAliasDb,
  deleteShopAliasDb,
  getDashboardSnapshotDb,
  onboardShopDb,
  recordPilotRejectionDb,
  recordSupplierPaymentDb,
  reversePurchaseDb,
  upsertSupplierDb,
} from "./prisma-repo";
import {
  actOnAlert,
  addQuoteBid,
  adjustInventoryStock,
  awardQuoteBid,
  confirmPurchase,
  ConfirmPurchaseInput,
  createQuoteRequest,
  createShopAlias,
  deleteShopAlias,
  getDashboardSnapshot,
  onboardShop,
  recordPilotRejection,
  recordSupplierPayment,
  RecordSupplierPaymentInput,
  reversePurchase,
  switchActiveBusiness,
  upsertSupplier,
  UpsertSupplierInput,
} from "./transactions";

function isLiveDatabaseEnabled(): boolean {
  if (process.env.NODE_ENV === "test") return false;
  if (process.env.NODE_ENV !== "production" && process.env.DUKAAN_DEMO_MODE === "true") {
    return false;
  }
  return Boolean(process.env.DATABASE_URL?.trim());
}

export const erpService = {
  async getSnapshot(
    userId: string,
    businessId?: string,
    profileHint?: { ownerName?: string; shopName?: string }
  ): Promise<DashboardSnapshot> {
    return isLiveDatabaseEnabled()
      ? getDashboardSnapshotDb(userId, businessId, profileHint)
      : getDashboardSnapshot(businessId);
  },
  async switchBusiness(userId: string, businessId: string): Promise<DashboardSnapshot> {
    return isLiveDatabaseEnabled()
      ? getDashboardSnapshotDb(userId, businessId)
      : switchActiveBusiness(businessId);
  },
  async confirmPurchase(userId: string, input: ConfirmPurchaseInput) {
    return isLiveDatabaseEnabled()
      ? confirmPurchaseDb(userId, input)
      : confirmPurchase(input);
  },
  async reversePurchase(
    userId: string,
    purchaseId: string,
    reason = "Reversed by shopkeeper",
    businessId?: string
  ) {
    return isLiveDatabaseEnabled()
      ? reversePurchaseDb(userId, purchaseId, reason, businessId)
      : reversePurchase(purchaseId, reason, businessId);
  },
  async recordPayment(userId: string, input: RecordSupplierPaymentInput) {
    return isLiveDatabaseEnabled()
      ? recordSupplierPaymentDb(userId, input)
      : recordSupplierPayment(input);
  },
  async adjustStock(
    userId: string,
    input: Parameters<typeof adjustInventoryStock>[0]
  ) {
    return isLiveDatabaseEnabled()
      ? adjustInventoryStockDb(userId, input)
      : adjustInventoryStock(input);
  },
  async onboard(userId: string, input: Parameters<typeof onboardShop>[0]) {
    return isLiveDatabaseEnabled()
      ? onboardShopDb(userId, input)
      : onboardShop(input);
  },
  async actOnAlert(
    userId: string,
    alertId: string,
    action: "DONE" | "IGNORED" | "SNOOZED" | "ACTIVE",
    businessId?: string
  ) {
    return isLiveDatabaseEnabled()
      ? actOnAlertDb(userId, alertId, action, businessId)
      : actOnAlert(alertId, action, businessId);
  },
  async deleteAlias(userId: string, aliasId: string, businessId?: string) {
    return isLiveDatabaseEnabled()
      ? deleteShopAliasDb(userId, aliasId, businessId)
      : deleteShopAlias(aliasId, businessId);
  },
  async createAlias(
    userId: string,
    input: {
      businessId?: string;
      rawAlias: string;
      targetType: AliasTargetType;
      targetId: string;
    }
  ) {
    return isLiveDatabaseEnabled()
      ? createShopAliasDb(userId, input)
      : createShopAlias(input);
  },
  async upsertSupplier(userId: string, input: UpsertSupplierInput) {
    return isLiveDatabaseEnabled()
      ? upsertSupplierDb(userId, input)
      : upsertSupplier(input);
  },
  async createQuote(
    userId: string,
    input: {
      businessId?: string;
      title: string;
      productId: string;
      quantity: number;
      dueDays: number;
    }
  ) {
    return isLiveDatabaseEnabled()
      ? createQuoteRequestDb(userId, input)
      : createQuoteRequest(input);
  },
  async addQuoteBid(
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
  ) {
    return isLiveDatabaseEnabled()
      ? addQuoteBidDb(userId, input)
      : addQuoteBid(input);
  },
  async awardQuote(
    userId: string,
    input: {
      businessId?: string;
      quoteId: string;
      supplierId: string | null;
    }
  ) {
    return isLiveDatabaseEnabled()
      ? awardQuoteBidDb(userId, input)
      : awardQuoteBid(input);
  },
  async recordRejection(
    userId: string,
    input: {
      businessId?: string;
      inputMode: InputSourceType;
      intentType: string;
      durationMs?: number | null;
    }
  ) {
    return isLiveDatabaseEnabled()
      ? recordPilotRejectionDb(userId, input)
      : recordPilotRejection(input);
  },
};
