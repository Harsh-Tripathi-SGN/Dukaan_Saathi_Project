import { DashboardSnapshot } from "../types";
import {
  actOnAlertDb,
  adjustInventoryStockDb,
  confirmPurchaseDb,
  deleteShopAliasDb,
  getDashboardSnapshotDb,
  onboardShopDb,
  recordSupplierPaymentDb,
  reversePurchaseDb,
} from "./prisma-repo";
import {
  actOnAlert,
  adjustInventoryStock,
  confirmPurchase,
  ConfirmPurchaseInput,
  deleteShopAlias,
  getDashboardSnapshot,
  onboardShop,
  recordPilotRejection,
  recordSupplierPayment,
  RecordSupplierPaymentInput,
  reversePurchase,
  switchActiveBusiness,
} from "./transactions";

function useLiveDatabase(): boolean {
  return (
    process.env.NODE_ENV !== "test" &&
    process.env.DUKAAN_DEMO_MODE !== "true" &&
    Boolean(process.env.DATABASE_URL?.trim())
  );
}

export const erpService = {
  async getSnapshot(businessId?: string): Promise<DashboardSnapshot> {
    return useLiveDatabase()
      ? getDashboardSnapshotDb(businessId)
      : getDashboardSnapshot(businessId);
  },
  async switchBusiness(businessId: string): Promise<DashboardSnapshot> {
    return useLiveDatabase()
      ? getDashboardSnapshotDb(businessId)
      : switchActiveBusiness(businessId);
  },
  async confirmPurchase(input: ConfirmPurchaseInput) {
    return useLiveDatabase()
      ? confirmPurchaseDb(input)
      : confirmPurchase(input);
  },
  async reversePurchase(
    purchaseId: string,
    reason = "Reversed by shopkeeper",
    businessId?: string
  ) {
    return useLiveDatabase()
      ? reversePurchaseDb(purchaseId, reason, businessId)
      : reversePurchase(purchaseId, reason, businessId);
  },
  async recordPayment(input: RecordSupplierPaymentInput) {
    return useLiveDatabase()
      ? recordSupplierPaymentDb(input)
      : recordSupplierPayment(input);
  },
  async adjustStock(input: Parameters<typeof adjustInventoryStock>[0]) {
    return useLiveDatabase()
      ? adjustInventoryStockDb(input)
      : adjustInventoryStock(input);
  },
  async onboard(input: Parameters<typeof onboardShop>[0]) {
    return useLiveDatabase() ? onboardShopDb(input) : onboardShop(input);
  },
  async actOnAlert(
    alertId: string,
    action: "DONE" | "IGNORED" | "SNOOZED" | "ACTIVE",
    businessId?: string
  ) {
    return useLiveDatabase()
      ? actOnAlertDb(alertId, action, businessId)
      : actOnAlert(alertId, action, businessId);
  },
  async deleteAlias(aliasId: string, businessId?: string) {
    return useLiveDatabase()
      ? deleteShopAliasDb(aliasId, businessId)
      : deleteShopAlias(aliasId, businessId);
  },
  async recordRejection(input: Parameters<typeof recordPilotRejection>[0]) {
    recordPilotRejection(input);
  },
};
