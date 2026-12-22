import { beforeEach, describe, expect, it } from "vitest";
import { sanitizeTransactionInput } from "@/lib/ai/privacy";
import { fallbackParseHinglish } from "@/lib/ai/hinglish-fallback";
import {
  addQuoteBid,
  awardQuoteBid,
  confirmPurchase,
  createQuoteRequest,
  createShopAlias,
  getDashboardSnapshot,
  recordSupplierPayment,
  reversePurchase,
  upsertSupplier,
} from "@/lib/erp/transactions";
import { resetDemoStore } from "@/lib/store/demo-store";

describe("Dukaan Saathi Core ERP & Adaptive Memory", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("atomically updates stock, audit log, purchase, payment, and supplier due on confirm, and reverses cleanly", () => {
    const before = getDashboardSnapshot("biz_demo_kirana");
    const coffeeBefore = before.products.find((p) => p.id === "prod_coffee_50g")!;
    const guptaBefore = before.suppliers.find((s) => s.id === "sup_gupta")!;

    const { purchase, snapshot: afterConfirm } = confirmPurchase({
      businessId: "biz_demo_kirana",
      supplierId: guptaBefore.id,
      supplierName: guptaBefore.name,
      items: [
        {
          productId: coffeeBefore.id,
          productName: coffeeBefore.name,
          unit: "packet",
          quantity: 10,
          lineTotal: 2000,
        },
        {
          productId: "prod_maggi_70g",
          productName: "Maggi 70g",
          unit: "packet",
          quantity: 10,
          lineTotal: 120,
        },
      ],
      paidAmount: 500,
      paymentMode: "CASH",
      sourceType: "VOICE",
      rawInputText: "Gupta se 10 packet coffee aur 10 packet maggi aaye",
    });

    expect(purchase.totalAmount).toBe(2120);
    expect(purchase.paidAmount).toBe(500);
    expect(purchase.dueAmount).toBe(1620);

    const coffeeAfter = afterConfirm.products.find((p) => p.id === "prod_coffee_50g")!;
    const guptaAfter = afterConfirm.suppliers.find((s) => s.id === "sup_gupta")!;
    expect(coffeeAfter.currentStock).toBe(coffeeBefore.currentStock + 10);
    expect(guptaAfter.currentDue).toBe(guptaBefore.currentDue + 1620);

    // Reverse purchase
    const afterReverse = reversePurchase(purchase.id, "Wrong bill", "biz_demo_kirana");
    const coffeeReversed = afterReverse.products.find((p) => p.id === "prod_coffee_50g")!;
    const guptaReversed = afterReverse.suppliers.find((s) => s.id === "sup_gupta")!;
    const reversedBill = afterReverse.purchases.find((p) => p.id === purchase.id)!;

    expect(reversedBill.status).toBe("REVERSED");
    expect(coffeeReversed.currentStock).toBe(coffeeBefore.currentStock);
    expect(guptaReversed.currentDue).toBe(guptaBefore.currentDue);
  });

  it("supports partial supplier payments down to zero and blocks overpayment", () => {
    const { purchase } = confirmPurchase({
      businessId: "biz_demo_kirana",
      supplierId: "sup_patel",
      supplierName: "Patel Dairy & Beverages",
      items: [
        {
          productId: "prod_amul_milk_500ml",
          productName: "Amul Taaza Milk 500ml",
          unit: "packet",
          quantity: 100,
          lineTotal: 10000,
        },
      ],
      paidAmount: 4000,
      sourceType: "TEXT",
    });
    expect(purchase.dueAmount).toBe(6000);

    const p1 = recordSupplierPayment({
      businessId: "biz_demo_kirana",
      supplierId: "sup_patel",
      amount: 3000,
      paymentMode: "UPI",
    });
    expect(
      p1.snapshot.suppliers.find((s) => s.id === "sup_patel")!.currentDue
    ).toBe(3000);

    const p2 = recordSupplierPayment({
      businessId: "biz_demo_kirana",
      supplierId: "sup_patel",
      amount: 3000,
      paymentMode: "CASH",
    });
    expect(
      p2.snapshot.suppliers.find((s) => s.id === "sup_patel")!.currentDue
    ).toBe(0);

    expect(() =>
      recordSupplierPayment({
        businessId: "biz_demo_kirana",
        supplierId: "sup_patel",
        amount: 100,
        paymentMode: "CASH",
      })
    ).toThrow();
  });

  it("isolates shop-specific adaptive memory between tenants and flags ambiguous SKUs", () => {
    const shopA = getDashboardSnapshot("biz_demo_kirana");
    const shopB = getDashboardSnapshot("biz_demo_hardware");

    const parsedA = fallbackParseHinglish({
      rawInput: "Sharma ji se 12 bottle Chhoti Coke aayi, total 216",
      sanitizedInput: "Sharma ji se 12 bottle Chhoti Coke aayi, total 216",
      suppliers: shopA.suppliers,
      products: shopA.products,
      aliases: shopA.aliases,
    });
    expect(parsedA.supplierName).toBe("Sharma Traders");
    expect(parsedA.items[0].productName).toBe("Coke 250 ml");

    const parsedB = fallbackParseHinglish({
      rawInput: "Sharma ji ko 1000 diye",
      sanitizedInput: "Sharma ji ko 1000 diye",
      suppliers: shopB.suppliers,
      products: shopB.products,
      aliases: shopB.aliases,
    });
    expect(parsedB.supplierName).toBe("Sharma General & Electricals");
    expect(parsedB.intent).toBe("SUPPLIER_PAYMENT");

    // Ambiguity check: "Coke" without size should ask rather than guess
    const ambiguous = fallbackParseHinglish({
      rawInput: "Gupta se 10 bottle Coke aayi, total 350",
      sanitizedInput: "Gupta se 10 bottle Coke aayi, total 350",
      suppliers: shopA.suppliers,
      products: shopA.products,
      aliases: shopA.aliases,
    });
    expect(ambiguous.items[0].needsDisambiguation).toBe(true);
    expect(ambiguous.items[0].candidates.length).toBeGreaterThanOrEqual(2);
  });

  it("scrubs Aadhaar, card numbers, and UPI PINs before AI calls", () => {
    const cleaned = sanitizeTransactionInput(
      "Sharma ji se 10 packet Maggi aaye UPI PIN 123456 Aadhaar 1234 5678 9012"
    );
    expect(cleaned).not.toContain("123456");
    expect(cleaned).not.toContain("9012");
    expect(cleaned).toContain("[REDACTED]");
    expect(cleaned).toContain("[REDACTED_ID]");
  });

  it("creates, updates, stars, and rates suppliers", () => {
    const { supplier, snapshot: afterCreate } = upsertSupplier({
      businessId: "biz_demo_kirana",
      name: "Tripathi Wholesalers",
      phone: "9876543210",
      city: "Kanpur",
      category: "Beverages",
      kind: "WHOLESALER",
      openingDue: 1200,
    });
    expect(supplier.name).toBe("Tripathi Wholesalers");
    expect(supplier.whatsapp).toBe("9876543210");
    expect(supplier.currentDue).toBe(1200);
    expect(afterCreate.suppliers.some((s) => s.id === supplier.id)).toBe(true);

    const { supplier: updated } = upsertSupplier({
      businessId: "biz_demo_kirana",
      supplierId: supplier.id,
      starred: true,
      rating: 5,
    });
    expect(updated.starred).toBe(true);
    expect(updated.rating).toBe(5);
  });

  it("supports creating quote requests, adding substitute bids, awarding, and undoing", () => {
    const { quote } = createQuoteRequest({
      businessId: "biz_demo_kirana",
      title: "Tata Salt restock",
      productId: "prod_tata_salt_1kg",
      quantity: 50,
      dueDays: 4,
    });
    expect(quote.status).toBe("OPEN");

    const afterBid = addQuoteBid({
      businessId: "biz_demo_kirana",
      quoteId: quote.id,
      supplierId: "sup_gupta",
      unitPrice: 21,
      leadDays: 2,
      substituteOf: "Aashirvaad Salt 1kg",
      note: "Alternate pack ready",
    });
    const updatedQuote = afterBid.quoteRequests.find((q) => q.id === quote.id)!;
    expect(updatedQuote.bids.length).toBe(1);
    expect(updatedQuote.bids[0].substituteOf).toBe("Aashirvaad Salt 1kg");

    const afterAward = awardQuoteBid({
      businessId: "biz_demo_kirana",
      quoteId: quote.id,
      supplierId: "sup_gupta",
    });
    expect(afterAward.quoteRequests.find((q) => q.id === quote.id)?.status).toBe("AWARDED");

    const afterUndo = awardQuoteBid({
      businessId: "biz_demo_kirana",
      quoteId: quote.id,
      supplierId: null,
    });
    expect(afterUndo.quoteRequests.find((q) => q.id === quote.id)?.status).toBe("OPEN");
  });

  it("saves manual shop adaptive memory aliases and parses ADD_SUPPLIER voice intents", () => {
    const afterAlias = createShopAlias({
      businessId: "biz_demo_kirana",
      rawAlias: "Cheeni",
      targetType: "PRODUCT",
      targetId: "prod_sugar_1kg",
    });
    expect(afterAlias.aliases.some((a) => a.rawAlias === "Cheeni")).toBe(true);

    const input = "Add supplier Tripathi Ji phone 9876543210 city Kanpur";
    const parsed = fallbackParseHinglish({
      rawInput: input,
      sanitizedInput: input,
      suppliers: afterAlias.suppliers,
      products: afterAlias.products,
      aliases: afterAlias.aliases,
    });
    expect(parsed.intent).toBe("ADD_SUPPLIER");
    expect(parsed.newSupplierDraft?.name).toContain("Tripathi");
    expect(parsed.newSupplierDraft?.phone).toContain("9876543210");
  });
});
