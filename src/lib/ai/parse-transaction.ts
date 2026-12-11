import { GoogleGenAI } from "@google/genai";
import * as z from "zod";
import {
  ParsedLineItemDraft,
  ParsedTransactionDraft,
  ProductDTO,
  ShopAliasDTO,
  SupplierDTO,
} from "../types";
import { resolveRelativeDueDate } from "../erp/calculations";
import { resolveProductMatch, resolveSupplierMatch } from "../erp/memory-engine";
import { fallbackParseHinglish } from "./hinglish-fallback";
import { sanitizeTransactionInput } from "./privacy";

const GeminiParsedSchema = z.object({
  intent: z.enum(["PURCHASE", "SUPPLIER_PAYMENT", "UNKNOWN"]),
  supplierName: z.string().nullable().default(null),
  items: z
    .array(
      z.object({
        productName: z.string(),
        quantity: z.number().nullable(),
        unit: z.string().nullable(),
        lineTotal: z.number().nullable(),
      })
    )
    .default([]),
  totalAmount: z.number().nullable().default(null),
  paidAmount: z.number().nullable().default(null),
  dueDatePhrase: z.string().nullable().default(null),
  paymentMode: z.enum(["CASH", "UPI", "BANK"]).nullable().default("CASH"),
  uncertainQuestions: z.array(z.string()).default([]),
});

const GEMINI_JSON_SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["PURCHASE", "SUPPLIER_PAYMENT", "UNKNOWN"] },
    supplierName: { type: "string", nullable: true },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          productName: { type: "string" },
          quantity: { type: "number", nullable: true },
          unit: { type: "string", nullable: true },
          lineTotal: { type: "number", nullable: true },
        },
        required: ["productName"],
      },
    },
    totalAmount: { type: "number", nullable: true },
    paidAmount: { type: "number", nullable: true },
    dueDatePhrase: { type: "string", nullable: true },
    paymentMode: { type: "string", enum: ["CASH", "UPI", "BANK"], nullable: true },
    uncertainQuestions: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["intent", "items", "uncertainQuestions"],
};

export async function parseBusinessTransaction(params: {
  rawInput: string;
  suppliers: SupplierDTO[];
  products: ProductDTO[];
  aliases: ShopAliasDTO[];
  now?: Date;
}): Promise<ParsedTransactionDraft> {
  const sanitized = sanitizeTransactionInput(params.rawInput);
  const now = params.now ?? new Date();
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return fallbackParseHinglish({
      rawInput: params.rawInput,
      sanitizedInput: sanitized,
      suppliers: params.suppliers,
      products: params.products,
      aliases: params.aliases,
      now,
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const aliasContext = params.aliases
      .slice(0, 25)
      .map((a) => `"${a.rawAlias}" => ${a.targetType}:${a.targetName}`)
      .join("; ");
    const supplierList = params.suppliers.map((s) => s.name).join(", ");
    const productList = params.products
      .slice(0, 40)
      .map((p) => `${p.name} (${p.unit})`)
      .join(", ");

    const prompt = [
      `Today (IST): ${now.toISOString().slice(0, 10)}`,
      `Shop Adaptive Memory: ${aliasContext || "None yet"}`,
      `Known Suppliers: ${supplierList || "None"}`,
      `Known Products: ${productList || "None"}`,
      `Shopkeeper input: "${sanitized}"`,
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      store: false,
      system_instruction:
        "You interpret Indian small-business English, Hindi, and Hinglish statements into structured purchase or supplier payment drafts. NEVER guess missing prices, quantities, or ambiguous products; leave missing numbers null and add a concise clarifying question in uncertainQuestions.",
      input: prompt,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: GEMINI_JSON_SCHEMA,
      },
    });

    const parsed = GeminiParsedSchema.parse(
      JSON.parse(interaction.output_text || "{}")
    );

    const learnedMappingsUsed: ParsedTransactionDraft["learnedMappingsUsed"] = [];
    const uncertainQuestions = [...parsed.uncertainQuestions];

    const supplierRawText = parsed.supplierName?.trim() || "";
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
    }

    const items: ParsedLineItemDraft[] = parsed.items.map((it) => {
      const prodMatch = resolveProductMatch(
        it.productName,
        params.products,
        params.aliases
      );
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
      const matchedProd = prodMatch.matchedId
        ? params.products.find((p) => p.id === prodMatch.matchedId)
        : undefined;
      const missingFields: string[] = [];
      if (!it.quantity || it.quantity <= 0) missingFields.push("quantity");
      if (!it.lineTotal && !parsed.totalAmount) missingFields.push("price");

      return {
        rawProductText: it.productName,
        productId: prodMatch.matchedId,
        productName: prodMatch.matchedName || it.productName,
        quantity: it.quantity,
        unit: matchedProd?.unit || it.unit || "packet",
        lineTotal: it.lineTotal,
        needsDisambiguation: prodMatch.needsDisambiguation,
        candidates: prodMatch.candidates,
        missingFields,
      };
    });

    if (items.length === 1 && items[0].lineTotal === null && parsed.totalAmount !== null) {
      items[0].lineTotal = parsed.totalAmount;
    }

    const dueResolved = resolveRelativeDueDate(parsed.dueDatePhrase, now);

    return {
      intent: parsed.intent,
      rawInput: params.rawInput,
      sanitizedInput: sanitized,
      supplierRawText,
      supplierId: supMatch.matchedId,
      supplierName: supMatch.matchedName || supplierRawText,
      supplierNeedsDisambiguation: supMatch.needsDisambiguation,
      supplierCandidates: supMatch.candidates,
      items,
      totalAmount: parsed.totalAmount,
      paidAmount: parsed.paidAmount ?? 0,
      dueDateIso: dueResolved.iso,
      dueDateLabel: dueResolved.label,
      paymentMode: parsed.paymentMode || "CASH",
      confidence: uncertainQuestions.length === 0 ? 0.95 : 0.72,
      notes: null,
      learnedMappingsUsed,
      uncertainQuestions: Array.from(new Set(uncertainQuestions)),
    };
  } catch {
    return fallbackParseHinglish({
      rawInput: params.rawInput,
      sanitizedInput: sanitized,
      suppliers: params.suppliers,
      products: params.products,
      aliases: params.aliases,
      now,
    });
  }
}
