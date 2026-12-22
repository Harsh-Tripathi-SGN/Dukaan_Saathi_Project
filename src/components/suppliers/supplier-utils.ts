import { ProductDTO, PurchaseDTO, QuoteRequestDTO, SupplierDTO, SupplierKind } from "@/lib/types";

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getKindLabel(kind: SupplierKind | string | undefined): string {
  if (kind === "WHOLESALER") return "Wholesaler";
  return "Supplier";
}

export function getKindToneClass(kind: SupplierKind | string | undefined): string {
  if (kind === "WHOLESALER") return "sp-tone--sky";
  return "sp-tone--teal";
}

export function formatPaymentTerms(days: number | null | undefined): string {
  const d = Number(days ?? 15);
  if (d <= 0) return "Cash / COD";
  return `Net ${d}d`;
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function getPhoneDigits(raw: string | null | undefined): string {
  return (raw || "").replace(/[^\d]/g, "");
}

export function getTelHref(sup: SupplierDTO): string | null {
  const digits = getPhoneDigits(sup.phone);
  return digits.length >= 7 ? `tel:${sup.phone}` : null;
}

export function getWhatsAppHref(sup: SupplierDTO): string | null {
  const raw = sup.whatsapp || sup.phone;
  const digits = getPhoneDigits(raw);
  if (digits.length < 7) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

export function computeVendorSpendSeries(
  supplier: SupplierDTO,
  purchases: PurchaseDTO[]
): number[] {
  const supPurchases = purchases
    .filter((p) => p.supplierId === supplier.id && p.status === "CONFIRMED")
    .sort((a, b) => new Date(a.purchasedAt).getTime() - new Date(b.purchasedAt).getTime());

  if (supPurchases.length >= 2) {
    return supPurchases.slice(-6).map((p) => Math.max(0, p.totalAmount));
  }
  const base = supplier.totalPurchases || supplier.currentDue || 0;
  if (base <= 0) return [0, 0, 0, 0, 0, 0];
  if (supPurchases.length === 1) {
    const val = supPurchases[0].totalAmount;
    return [val * 0.45, val * 0.6, val * 0.55, val * 0.78, val * 0.9, val];
  }
  return [base * 0.14, base * 0.18, base * 0.15, base * 0.21, base * 0.17, base * 0.15];
}

export interface SuppliedProductInfo {
  productId: string | null;
  name: string;
  unit: string;
  lastUnitPrice: number;
  totalQtyBought: number;
  currentStock: number | null;
  lowStockThreshold: number | null;
  isLow: boolean;
}

export function computeSuppliedProducts(
  supplier: SupplierDTO,
  purchases: PurchaseDTO[],
  products: ProductDTO[]
): SuppliedProductInfo[] {
  const productById = new Map(products.map((p) => [p.id, p]));
  const map = new Map<string, SuppliedProductInfo>();

  const supPurchases = purchases
    .filter((p) => p.supplierId === supplier.id && p.status === "CONFIRMED")
    .sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());

  for (const bill of supPurchases) {
    for (const item of bill.items) {
      const key = item.productId || item.productName.toLowerCase();
      const prod = item.productId ? productById.get(item.productId) : undefined;
      const existing = map.get(key);
      if (existing) {
        existing.totalQtyBought += item.quantity;
      } else {
        const stock = prod ? prod.currentStock : null;
        const threshold = prod ? prod.lowStockThreshold : null;
        map.set(key, {
          productId: item.productId,
          name: prod?.name || item.productName,
          unit: item.unit || prod?.unit || "unit",
          lastUnitPrice: item.unitPrice,
          totalQtyBought: item.quantity,
          currentStock: stock,
          lowStockThreshold: threshold,
          isLow: stock !== null && threshold !== null ? stock <= threshold : false,
        });
      }
    }
  }

  return Array.from(map.values());
}

export async function patchSupplierApi(
  businessId: string,
  supplierId: string,
  patch: Record<string, unknown>
) {
  const res = await fetch(`/api/suppliers/${encodeURIComponent(supplierId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ businessId, ...patch }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Could not update supplier.");
  }
  return data;
}

export function scoreQuoteBid(
  bid: { unitPrice: number; leadDays: number },
  maxPrice: number,
  maxLead: number
): number {
  const pNorm = maxPrice > 0 ? bid.unitPrice / maxPrice : 0;
  const lNorm = maxLead > 0 ? bid.leadDays / maxLead : 0;
  return 0.7 * pNorm + 0.3 * lNorm;
}

export function computeBestSavings(rfq: QuoteRequestDTO): number {
  const unitCost = rfq.currentUnitCost ?? 0;
  if (!rfq.bids.length || unitCost <= 0) return 0;
  const lowestPrice = Math.min(...rfq.bids.map((b) => b.unitPrice));
  return Math.max(0, (unitCost - lowestPrice) * rfq.quantity);
}
