import * as z from "zod";

const idString = z.string().trim().min(1).max(80);
const optionalId = z.string().trim().min(1).max(80).nullish();

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(180),
  password: z.string().min(1, "Enter your password.").max(200),
  captchaToken: z.string().max(4000).optional(),
  website: z.string().max(0, "Invalid submission.").optional(),
});

export const signupSchema = z.object({
  ownerName: z
    .string()
    .trim()
    .min(1, "Enter the shop owner's name.")
    .max(80),
  shopName: z.string().trim().min(1, "Enter your shop name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(180),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200),
  aiConsent: z.literal(true, {
    error: "Please accept the AI notice to continue.",
  }),
  ageConfirmed: z.literal(true, {
    error: "Please confirm that you are 18 or older to continue.",
  }),
  captchaToken: z.string().max(4000).optional(),
  website: z.string().max(0, "Invalid submission.").optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(180),
  captchaToken: z.string().max(4000).optional(),
  website: z.string().max(0, "Invalid submission.").optional(),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200),
});

export const deleteAccountSchema = z.object({
  confirmText: z.literal("DELETE", {
    error: 'Type "DELETE" to confirm permanent deletion.',
  }),
});

export const snapshotSwitchSchema = z.object({
  businessId: idString,
});

export const confirmPurchaseSchema = z.object({
  businessId: idString.optional(),
  supplierId: optionalId.transform((v) => v ?? null),
  supplierName: z.string().trim().min(1, "Supplier name is required.").max(120),
  supplierPhone: z.string().trim().max(30).nullish(),
  supplierRawAlias: z.string().trim().max(120).nullish(),
  items: z
    .array(
      z.object({
        productId: optionalId.transform((v) => v ?? null),
        productName: z
          .string()
          .trim()
          .min(1, "Product name is required.")
          .max(120),
        rawAlias: z.string().trim().max(120).nullish(),
        category: z.string().trim().max(60).optional(),
        unit: z.string().trim().max(30).default("packet"),
        quantity: z.number().finite().positive().max(1_000_000),
        lineTotal: z.number().finite().positive().max(100_000_000),
      })
    )
    .min(1, "At least one product item is required.")
    .max(50),
  paidAmount: z.number().finite().nonnegative().max(100_000_000).default(0),
  dueDateIso: z.string().trim().max(50).nullish(),
  paymentMode: z.enum(["CASH", "UPI", "BANK"]).default("CASH"),
  sourceType: z.enum(["VOICE", "TEXT", "MANUAL"]).default("TEXT"),
  rawInputText: z.string().trim().max(1500).nullish(),
  notes: z.string().trim().max(500).nullish(),
  pilotMeta: z
    .object({
      sessionId: z.string().trim().max(100).optional(),
      aiGenerated: z.boolean(),
      confirmedWithoutEdit: z.boolean(),
      editedFields: z.array(z.string().trim().max(60)).max(25),
      durationMs: z.number().int().nonnegative().max(86_400_000).nullish(),
    })
    .optional(),
});

export const reversePurchaseSchema = z.object({
  businessId: idString.optional(),
  reason: z.string().trim().max(300).default("Reversed by shopkeeper"),
});

export const recordPaymentSchema = z.object({
  businessId: idString.optional(),
  supplierId: idString,
  amount: z.number().finite().positive().max(100_000_000),
  paymentMode: z.enum(["CASH", "UPI", "BANK"]).default("CASH"),
  note: z.string().trim().max(300).optional(),
});

export const adjustInventorySchema = z.object({
  businessId: idString.optional(),
  productId: optionalId,
  name: z.string().trim().min(1).max(120).optional(),
  category: z.string().trim().max(60).optional(),
  unit: z.string().trim().max(30).optional(),
  newStock: z
    .number()
    .finite()
    .nonnegative("Stock quantity cannot be negative.")
    .max(1_000_000),
  lowStockThreshold: z.number().finite().nonnegative().max(1_000_000).optional(),
  note: z.string().trim().max(300).optional(),
});

export const upsertSupplierSchema = z.object({
  businessId: idString.optional(),
  supplierId: idString.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  contactPerson: z.string().trim().max(100).nullish(),
  role: z.string().trim().max(80).nullish(),
  email: z
    .union([z.string().trim().email("Enter a valid supplier email.").max(180), z.literal("")])
    .nullish(),
  phone: z.string().trim().max(30).nullish(),
  whatsapp: z.string().trim().max(30).nullish(),
  city: z.string().trim().max(80).nullish(),
  category: z.string().trim().max(60).optional(),
  kind: z.enum(["SUPPLIER", "WHOLESALER"]).optional(),
  starred: z.boolean().optional(),
  rating: z.number().finite().min(1).max(5).optional(),
  paymentTerms: z.number().finite().nonnegative().max(3650).optional(),
  leadTimeDays: z.number().finite().min(1).max(365).optional(),
  openingDue: z.number().finite().nonnegative().max(100_000_000).optional(),
});

export const rfqActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_quote"),
    businessId: idString.optional(),
    title: z.string().trim().min(1, "Request title is required.").max(140),
    productId: idString,
    quantity: z.number().finite().positive().max(1_000_000),
    dueDays: z.number().finite().min(1).max(365).default(5),
  }),
  z.object({
    action: z.literal("add_bid"),
    businessId: idString.optional(),
    quoteId: idString,
    supplierId: idString,
    unitPrice: z.number().finite().positive().max(10_000_000),
    leadDays: z.number().finite().min(1).max(365).default(1),
    note: z.string().trim().max(400).nullish(),
    substituteOf: z.string().trim().max(120).nullish(),
  }),
  z.object({
    action: z.literal("award"),
    businessId: idString.optional(),
    quoteId: idString,
    supplierId: idString.nullable().optional(),
  }),
]);

export const aliasCreateSchema = z.object({
  businessId: idString.optional(),
  rawAlias: z.string().trim().min(1, "Spoken phrase is required.").max(100),
  targetType: z.enum(["PRODUCT", "SUPPLIER"]),
  targetId: idString,
});

export const alertActionSchema = z.object({
  businessId: idString.optional(),
  action: z.enum(["DONE", "IGNORED", "SNOOZED", "ACTIVE"]),
});

export const onboardingSchema = z.object({
  businessId: idString.optional(),
  shopName: z.string().trim().min(1, "Shop name is required.").max(100),
  ownerName: z.string().trim().min(1, "Owner name is required.").max(80),
  businessType: z.enum(["KIRANA", "HARDWARE", "PHARMA", "GENERAL"]).default("KIRANA"),
  aiConsentAccepted: z.boolean().default(true),
  openingStock: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        unit: z.string().trim().max(30).default("packet"),
        currentStock: z.number().finite().nonnegative().max(1_000_000),
        lowStockThreshold: z.number().finite().nonnegative().max(1_000_000).optional(),
      })
    )
    .max(50)
    .default([]),
  openingSuppliers: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        phone: z.string().trim().max(30).optional(),
        existingDue: z.number().finite().nonnegative().max(100_000_000),
      })
    )
    .max(50)
    .default([]),
});

export const pilotRejectSchema = z.object({
  businessId: idString.optional(),
  inputMode: z.enum(["VOICE", "TEXT", "MANUAL"]),
  intentType: z.string().trim().min(1).max(60),
  durationMs: z.number().int().nonnegative().max(86_400_000).nullish(),
});

export const aiParseSchema = z.object({
  businessId: idString.optional(),
  text: z
    .string()
    .trim()
    .min(1, "Please speak or type a transaction.")
    .max(1500, "Message is too long (max 1,500 characters)."),
});
