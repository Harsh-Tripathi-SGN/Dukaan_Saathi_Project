# Supplier Form Fields Guide — Dukaan Saathi

This document explains every field in the **New Supplier / Edit Supplier** modal (`SupplierFormModal` in `src/components/SetupAndMemoryModals.tsx`), how it maps to the database/API payload, and where each field is used across the **Suppliers** hub (`Contacts`, `Analytics`, `Quotes & Bids`, and `Ledger`).

> **Scope:** Small Indian kirana shops work with **Suppliers** and **Wholesalers** only (`PARTNER` has been removed).

---

## Field Reference

| UI Field | Payload / DB Field | Required | Default | Input Type & Rules | Purpose & Where It Is Used |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Supplier / Business Name \*** | `name` | **Yes** | `""` | Text | Primary display name of the distributor or shop across **Contacts**, **Analytics**, **Quotes & Bids**, **Ledger**, and purchase bills. Also matched during voice/text entry and **Shop Adaptive Memory** lookups. |
| **Type** (`Supplier` \| `Wholesaler`) | `kind` | No | `"SUPPLIER"` | Toggle (`"SUPPLIER"` \| `"WHOLESALER"`) | Classifies the contact for the Contacts filter pill (`All \| Suppliers \| Wholesalers`), row badge color, and the **Who’s in the book** SVG donut chart. |
| **Contact Person** | `contactPerson` | No | `null` | Text | Individual person you speak with or order from (e.g., *Ramesh Verma*). Shown as the subtitle in the Contacts directory row and as the primary person card inside the Contact Detail drawer. |
| **Role** | `role` | No | `"Owner"` (voice) / `null` (manual) | Text | Role or designation of the contact person (e.g., *Owner*, *Sales Rep*, *Dispatch*), displayed under the Contact Person name. |
| **Phone Number** | `phone` | No | `null` | Text / Phone | Enables 1-tap **Call** (`tel:`) buttons across Contacts, Starred quick-call, Analytics, and Ledger. |
| **WhatsApp Number** | `whatsapp` | No | Same as `phone` | Text / Digits | Enables 1-tap **WhatsApp** (`https://wa.me/...`) chat shortcuts. Automatically mirrors **Phone Number** while typing if left blank or unchanged. Stored as digits only; 10-digit Indian numbers are automatically prefixed with `91` when building the WhatsApp link. |
| **Email** | `email` | No | `null` | Email | Optional `mailto:` shortcut shown in the Contacts directory row, Contact Detail drawer, and Vendor Analytics drawer. *(Note: During voice parsing, email addresses are redacted before reaching Gemini for privacy, so type emails directly in the form.)* |
| **City / Market Area** | `city` | No | `null` | Text | Location or mandi area (e.g., *Kanpur · Nayaganj Mandi*). Searchable in Contacts and Analytics, and displayed as quick location context on cards and drawers. |
| **Category / Supplies** | `category` | No | `"General"` | Text | Types of items this supplier provides (e.g., *Dairy, Butter, Beverages*). Used for searching in Contacts and shown on Analytics cards and the Vendor Analytics drawer. |
| **Delivery (days)** | `leadTimeDays` | No | `2` | Whole number (`>= 1`) | Average delivery lead time in days. Shown on Analytics cards, used when sorting by **Lead time**, and pre-fills the default delivery duration when logging a bid inside **Quotes & Bids**. |
| **Payment Terms (days)** | `paymentTerms` | No | `15` | Whole number (`>= 0`; `0` = Cash / COD) | Credit period in days agreed with the supplier. Rendered as `Cash / COD` when `0`, or `Net <N>d` (e.g., `Net 15d`) in the Contacts sidebar, drawers, and Analytics cards. |
| **Opening Due (₹)** *(Create only)* | `openingDue` | No | `0` | Whole or decimal number (`>= 0`) | Any pre-existing pending balance owed to this supplier before onboarding them into Dukaan Saathi. Seeds `totalPurchases`, `currentDue`, and creates a `nextDueDate` in **Supplier Ledger** if greater than `0`. |
| **Current Balance** *(Edit only)* | `currentDue` | Read-only | Computed | Display only (`₹`) | Replaces **Opening Due (₹)** when editing an existing supplier so balances remain audit-safe and are only changed through confirmed bills, payments, or reversals. |
| **Rating** (1–5 stars) | `rating` | No | `4` | Integer (`1`–`5`) | Shopkeeper’s reliability scorecard for the supplier. Used for sorting by **Rating** in **Analytics** and displayed/editable in both the Contact Detail and Vendor Analytics drawers. |

---

## Voice Pre-fill Behavior (`ADD_SUPPLIER`)

When the shopkeeper speaks or types a command such as:

> *"Add supplier Tripathi Ji phone 9876543210 city Kanpur"*

1. `parseBusinessTransaction` (`src/lib/ai/parse-transaction.ts`) — or `fallbackParseHinglish` (`src/lib/ai/hinglish-fallback.ts`) when offline/rate-limited — returns `intent: "ADD_SUPPLIER"` with a `newSupplierDraft`.
2. `SmartEntrySheet` closes automatically and opens `SupplierFormModal` pre-filled with the extracted fields so the user can review and click **Save Supplier**.
3. If the modal is opened manually via **+ New Supplier**, it starts blank with neutral defaults.

---

## API & Source File Map

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Form Modal UI** | `src/components/SetupAndMemoryModals.tsx` | `SupplierFormModal` (create & edit UI, input sanitization) |
| **Create Supplier API** | `src/app/api/suppliers/route.ts` | `POST /api/suppliers` |
| **Update Supplier API** | `src/app/api/suppliers/[id]/route.ts` | `PATCH /api/suppliers/[id]` |
| **Domain Types** | `src/lib/types.ts` | `SupplierKind`, `SupplierDTO`, `ParsedSupplierDraft` |
| **Database Schema** | `prisma/schema.prisma` | `Supplier` model columns |
| **Transactions / Demo Store** | `src/lib/erp/transactions.ts` | `upsertSupplier` validation & balance initialization |
| **Database Repository** | `src/lib/erp/prisma-repo.ts` | Prisma persistence & DTO mapping |
| **UI Helpers** | `src/components/suppliers/supplier-utils.ts` | `getKindLabel`, `formatPaymentTerms`, `getTelHref`, `getWhatsAppHref` |
| **AI Parsers** | `src/lib/ai/parse-transaction.ts`, `src/lib/ai/hinglish-fallback.ts` | `ADD_SUPPLIER` voice/text extraction |
