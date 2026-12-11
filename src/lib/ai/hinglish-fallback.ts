import {
  ParsedLineItemDraft,
  ParsedTransactionDraft,
  ProductDTO,
  ShopAliasDTO,
  SupplierDTO,
} from "../types";
import { resolveRelativeDueDate } from "../erp/calculations";
import { resolveProductMatch, resolveSupplierMatch } from "../erp/memory-engine";

const UNITS = [
  "packets",
  "packet",
  "pkt",
  "boxes",
  "box",
  "bottles",
  "bottle",
  "kg",
  "kilo",
  "kilogram",
  "litres",
  "litre",
  "liter",
  "l",
  "pieces",
  "piece",
  "pcs",
  "bags",
  "bag",
];

function extractSupplierText(text: string): string {
  // e.g., "Sharma ji se ...", "from Sharma Traders ...", "Ramesh ko 10,000 diye"
  const seMatch = text.match(/^([a-zA-Z\s.]+?)\s+(?:se|ko)\b/i);
  if (seMatch) return seMatch[1].trim();

  const fromMatch = text.match(/\b(?:from|to)\s+([a-zA-Z][a-zA-Z\s.]{1,30}?)(?=\s+(?:for|total|ka|ki|ke|on|payment|paid|₹|\d|$))/i);
  if (fromMatch) return fromMatch[1].trim();

  const midSeMatch = text.match(/\b([a-zA-Z][a-zA-Z\s.]{1,25}?)\s+(?:se|ko)\b/i);
  if (midSeMatch) return midSeMatch[1].trim();

  return "";
}

function extractDuePhrase(text: string): string | null {
  const m = text.match(
    /\b(?:payment|baaki|baki|due|pay)\s*(?:is|on|ko|by|:)?\s*(today|tomorrow|aaj|kal|parso|monday|tuesday|wednesday|thursday|friday|saturday|sunday|somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar|next week|\d{4}-\d{2}-\d{2})\b/i
  );
  if (m) return m[1];
  const dayOnly = text.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|kal)\b/i
  );
  return dayOnly ? dayOnly[1] : null;
}

function parseMoneyNumber(raw: string): number {
  return Number(raw.replace(/,/g, ""));
}

export function fallbackParseHinglish(params: {
  rawInput: string;
  sanitizedInput: string;
  suppliers: SupplierDTO[];
  products: ProductDTO[];
  aliases: ShopAliasDTO[];
  now?: Date;
}): ParsedTransactionDraft {
  const text = params.sanitizedInput;
  const lower = text.toLowerCase();
  const now = params.now ?? new Date();

  const learnedMappingsUsed: ParsedTransactionDraft["learnedMappingsUsed"] = [];
  const uncertainQuestions: string[] = [];

  // Detect supplier
  const supplierRawText = extractSupplierText(text);
  const supMatch = resolveSupplierMatch(
    supplierRawText,
    params.suppliers,
    params.aliases
  );
  if (supMatch.learnedFromAlias) {
    learnedMappingsUsed.push({
      alias: supMatch.learnedFromAlias.alias,
      resolvedTo: supMatch.learnedFromAlias.resolvedTo,
      targetType: "SUPPLIER",
    });
  }
  if (supMatch.needsDisambiguation) {
    uncertainQuestions.push(
      `Did you mean ${supMatch.candidates.map((c) => c.label).join(" or ")}?`
    );
  } else if (!supplierRawText) {
    uncertainQuestions.push("Which supplier is this transaction with?");
  }

  // Detect Supplier Payment intent vs Purchase intent
  const isPaymentOnly =
    /\b(diye|diya|paid|pay kiya|payment kiya|settle|jama)\b/i.test(lower) &&
    !/\b(aaye|aaya|aayi|bought|purchased|khareeda|kharida|received|packet|box|kg|kilo|bottle|litre)\b/i.test(
      lower
    );

  if (isPaymentOnly) {
    const amtMatch = text.match(/(?:₹|rs\.?|rupaye|rupees)?\s*([\d,]+(?:\.\d+)?)/i);
    const amount = amtMatch ? parseMoneyNumber(amtMatch[1]) : null;
    const paymentMode = /\bupi|gpay|phonepe|paytm\b/i.test(lower)
      ? "UPI"
      : /\bbank|neft|imps|rtgs\b/i.test(lower)
      ? "BANK"
      : "CASH";

    if (!amount) {
      uncertainQuestions.push("How much did you pay to the supplier?");
    }

    return {
      intent: "SUPPLIER_PAYMENT",
      rawInput: params.rawInput,
      sanitizedInput: text,
      supplierRawText,
      supplierId: supMatch.matchedId,
      supplierName: supMatch.matchedName || supplierRawText,
      supplierNeedsDisambiguation: supMatch.needsDisambiguation,
      supplierCandidates: supMatch.candidates,
      items: [],
      totalAmount: amount,
      paidAmount: amount ?? 0,
      dueDateIso: null,
      dueDateLabel: null,
      paymentMode,
      confidence: supMatch.matchedId && amount ? 0.9 : 0.65,
      notes: null,
      learnedMappingsUsed,
      uncertainQuestions,
    };
  }

  // Purchase intent: extract total, paid, due date
  let totalAmount: number | null = null;
  const totalExplicit = text.match(
    /(?:total|bill|ka hai|ke|for)\s*(?:₹|rs\.?)?\s*([\d,]+(?:\.\d+)?)/i
  );
  if (totalExplicit) {
    totalAmount = parseMoneyNumber(totalExplicit[1]);
  } else {
    const rupeeMatch = text.match(
      /(?:₹|rs\.?)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:rupaye|rupees|rs)/i
    );
    if (rupeeMatch) {
      totalAmount = parseMoneyNumber(rupeeMatch[1] || rupeeMatch[2]);
    }
  }

  let paidAmount = 0;
  if (/\b(pura payment|full paid|all paid|pura de diya|pura de diye)\b/i.test(lower)) {
    paidAmount = totalAmount ?? 0;
  } else if (/\b(aadhe|aadha|half)\b/i.test(lower) && totalAmount) {
    paidAmount = Math.round(totalAmount / 2);
  } else {
    const paidMatch = text.match(
      /(?:paid|de diye|de diya|diya|diye)\s*(?:₹|rs\.?)?\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:de diye|de diya|paid)/i
    );
    if (paidMatch) {
      paidAmount = parseMoneyNumber(paidMatch[1] || paidMatch[2]);
    }
  }

  const duePhrase = extractDuePhrase(text);
  const dueResolved = resolveRelativeDueDate(duePhrase, now);

  // Extract items: split by "aur" / "and" / ","
  const unitRegex = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*(${UNITS.join("|")})\\s+(?:of\\s+)?([a-zA-Z0-9\\s-]+?)(?=\\s+(?:aaye|aaya|aayi|aur|and|,|total|for|ka|ki|ke|₹|rs|\\d|$))`,
    "gi"
  );

  const items: ParsedLineItemDraft[] = [];
  let match: RegExpExecArray | null;
  while ((match = unitRegex.exec(text)) !== null) {
    const qty = Number(match[1]);
    let unit = match[2].toLowerCase();
    if (unit === "packets" || unit === "pkt") unit = "packet";
    if (unit === "boxes") unit = "box";
    if (unit === "bottles") unit = "bottle";
    if (unit === "kilo" || unit === "kilogram") unit = "kg";
    if (unit === "litres" || unit === "liter" || unit === "l") unit = "litre";
    if (unit === "pieces" || unit === "pcs") unit = "piece";

    const rawProd = match[3].trim();
    const prodMatch = resolveProductMatch(rawProd, params.products, params.aliases);

    if (prodMatch.learnedFromAlias) {
      learnedMappingsUsed.push({
        alias: prodMatch.learnedFromAlias.alias,
        resolvedTo: prodMatch.learnedFromAlias.resolvedTo,
        targetType: "PRODUCT",
      });
    }
    if (prodMatch.needsDisambiguation) {
      uncertainQuestions.push(
        `Did you mean ${prodMatch.candidates.map((c) => c.label).join(" or ")}?`
      );
    }

    const matchedProdObj = prodMatch.matchedId
      ? params.products.find((p) => p.id === prodMatch.matchedId)
      : undefined;

    items.push({
      rawProductText: rawProd,
      productId: prodMatch.matchedId,
      productName: prodMatch.matchedName || rawProd,
      quantity: qty,
      unit: matchedProdObj?.unit || unit,
      lineTotal: null,
      needsDisambiguation: prodMatch.needsDisambiguation,
      candidates: prodMatch.candidates,
      missingFields: [],
    });
  }

  // Distribute total across items deterministically if parsed
  if (items.length === 1 && totalAmount !== null) {
    items[0].lineTotal = totalAmount;
  } else if (items.length > 1 && totalAmount !== null) {
    const perItem = Math.round((totalAmount / items.length) * 100) / 100;
    items.forEach((it, i) => {
      it.lineTotal =
        i === items.length - 1
          ? Math.round((totalAmount! - perItem * (items.length - 1)) * 100) / 100
          : perItem;
    });
  } else {
    items.forEach((it) => {
      if (it.lineTotal === null) it.missingFields.push("price");
    });
  }

  if (items.length === 0) {
    uncertainQuestions.push("Which product and quantity did you buy?");
  }
  if (totalAmount === null) {
    uncertainQuestions.push("What is the total bill amount (₹)?");
  }

  return {
    intent: "PURCHASE",
    rawInput: params.rawInput,
    sanitizedInput: text,
    supplierRawText,
    supplierId: supMatch.matchedId,
    supplierName: supMatch.matchedName || supplierRawText,
    supplierNeedsDisambiguation: supMatch.needsDisambiguation,
    supplierCandidates: supMatch.candidates,
    items,
    totalAmount,
    paidAmount,
    dueDateIso: dueResolved.iso,
    dueDateLabel: dueResolved.label,
    paymentMode: "CASH",
    confidence: uncertainQuestions.length === 0 ? 0.92 : 0.7,
    notes: null,
    learnedMappingsUsed,
    uncertainQuestions,
  };
}
