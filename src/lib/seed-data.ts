import { SupplierKind } from "./types";

export interface SeedProduct {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  defaultBuyPrice: number;
}

export interface SeedSupplier {
  id: string;
  name: string;
  contactPerson: string;
  role: string;
  email: string;
  phone: string;
  whatsapp: string;
  city: string;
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
  daysUntilDue: number | null;
}

export const SEED_PRODUCTS: SeedProduct[] = [
  { id: "prod_maggi_70g", name: "Maggi 70g", category: "Noodles & Snacks", unit: "packet", currentStock: 4, lowStockThreshold: 10, defaultBuyPrice: 12 },
  { id: "prod_coke_250ml", name: "Coke 250 ml", category: "Beverages", unit: "bottle", currentStock: 18, lowStockThreshold: 12, defaultBuyPrice: 18 },
  { id: "prod_coke_500ml", name: "Coke 500 ml", category: "Beverages", unit: "bottle", currentStock: 14, lowStockThreshold: 10, defaultBuyPrice: 34 },
  { id: "prod_coke_1l", name: "Coke 1 litre", category: "Beverages", unit: "bottle", currentStock: 8, lowStockThreshold: 6, defaultBuyPrice: 52 },
  { id: "prod_coffee_50g", name: "Coffee", category: "Beverages", unit: "packet", currentStock: 15, lowStockThreshold: 8, defaultBuyPrice: 200 },
  { id: "prod_atta_5kg", name: "Aashirvaad Atta 5kg", category: "Staples", unit: "packet", currentStock: 12, lowStockThreshold: 5, defaultBuyPrice: 225 },
  { id: "prod_atta_10kg", name: "Aashirvaad Atta 10kg", category: "Staples", unit: "packet", currentStock: 3, lowStockThreshold: 4, defaultBuyPrice: 430 },
  { id: "prod_sugar_1kg", name: "Loose Sugar", category: "Staples", unit: "kg", currentStock: 42, lowStockThreshold: 15, defaultBuyPrice: 42 },
  { id: "prod_rice_5kg", name: "Basmati Rice 5kg", category: "Staples", unit: "packet", currentStock: 9, lowStockThreshold: 5, defaultBuyPrice: 480 },
  { id: "prod_toor_dal_1kg", name: "Toor Dal 1kg", category: "Pulses", unit: "kg", currentStock: 22, lowStockThreshold: 10, defaultBuyPrice: 145 },
  { id: "prod_moong_dal_1kg", name: "Moong Dal 1kg", category: "Pulses", unit: "kg", currentStock: 16, lowStockThreshold: 8, defaultBuyPrice: 118 },
  { id: "prod_sunflower_oil_1l", name: "Fortune Sunflower Oil 1L", category: "Cooking Oil", unit: "bottle", currentStock: 7, lowStockThreshold: 10, defaultBuyPrice: 132 },
  { id: "prod_mustard_oil_1l", name: "Dhara Mustard Oil 1L", category: "Cooking Oil", unit: "bottle", currentStock: 19, lowStockThreshold: 8, defaultBuyPrice: 148 },
  { id: "prod_parle_g_box", name: "Parle-G Biscuits", category: "Biscuits & Bakery", unit: "box", currentStock: 6, lowStockThreshold: 4, defaultBuyPrice: 225 },
  { id: "prod_good_day_pkt", name: "Britannia Good Day", category: "Biscuits & Bakery", unit: "packet", currentStock: 24, lowStockThreshold: 10, defaultBuyPrice: 18 },
  { id: "prod_amul_milk_500ml", name: "Amul Taaza Milk 500ml", category: "Dairy", unit: "packet", currentStock: 20, lowStockThreshold: 12, defaultBuyPrice: 26 },
  { id: "prod_amul_butter_100g", name: "Amul Butter 100g", category: "Dairy", unit: "packet", currentStock: 5, lowStockThreshold: 8, defaultBuyPrice: 54 },
  { id: "prod_paneer_200g", name: "Fresh Paneer 200g", category: "Dairy", unit: "packet", currentStock: 0, lowStockThreshold: 5, defaultBuyPrice: 82 },
  { id: "prod_tata_salt_1kg", name: "Tata Salt 1kg", category: "Spices & Salt", unit: "packet", currentStock: 35, lowStockThreshold: 12, defaultBuyPrice: 24 },
  { id: "prod_haldi_200g", name: "MDH Haldi Powder 200g", category: "Spices & Salt", unit: "packet", currentStock: 18, lowStockThreshold: 6, defaultBuyPrice: 58 },
  { id: "prod_mirch_200g", name: "MDH Mirch Powder 200g", category: "Spices & Salt", unit: "packet", currentStock: 14, lowStockThreshold: 6, defaultBuyPrice: 72 },
  { id: "prod_tata_tea_250g", name: "Tata Tea Gold 250g", category: "Beverages", unit: "packet", currentStock: 11, lowStockThreshold: 6, defaultBuyPrice: 140 },
  { id: "prod_dettol_soap", name: "Dettol Soap 75g", category: "Personal Care", unit: "piece", currentStock: 28, lowStockThreshold: 10, defaultBuyPrice: 32 },
  { id: "prod_surf_excel_1kg", name: "Surf Excel 1kg", category: "Home Care", unit: "packet", currentStock: 10, lowStockThreshold: 5, defaultBuyPrice: 126 },
  { id: "prod_lays_classic", name: "Lays Classic 50g", category: "Noodles & Snacks", unit: "packet", currentStock: 30, lowStockThreshold: 12, defaultBuyPrice: 17 },
];

export const SEED_SUPPLIERS: SeedSupplier[] = [
  {
    id: "sup_sharma",
    name: "Sharma Traders",
    contactPerson: "Suresh Sharma",
    role: "Owner & Dispatch",
    email: "orders@sharmatraders.in",
    phone: "+919811023456",
    whatsapp: "919811023456",
    city: "Delhi NCR",
    category: "Noodles & Biscuits",
    kind: "SUPPLIER",
    starred: true,
    rating: 5,
    paymentTerms: 7,
    leadTimeDays: 1,
    onTimeRate: 0.96,
    openingDue: 4500,
    totalPurchases: 12500,
    totalPaid: 8000,
    currentDue: 4500,
    daysUntilDue: 1,
  },
  {
    id: "sup_gupta",
    name: "Gupta Wholesale",
    contactPerson: "Manoj Gupta",
    role: "Wholesale Manager",
    email: "manoj@guptawholesale.in",
    phone: "+919811234567",
    whatsapp: "919811234567",
    city: "Ghaziabad",
    category: "Staples & Oils",
    kind: "WHOLESALER",
    starred: false,
    rating: 4,
    paymentTerms: 15,
    leadTimeDays: 2,
    onTimeRate: 0.91,
    openingDue: 3200,
    totalPurchases: 8200,
    totalPaid: 5000,
    currentDue: 3200,
    daysUntilDue: 3,
  },
  {
    id: "sup_ramesh",
    name: "Ramesh Distributors",
    contactPerson: "Ramesh Agarwal",
    role: "Area Distributor",
    email: "billing@rameshdist.in",
    phone: "+919811445678",
    whatsapp: "919811445678",
    city: "Noida",
    category: "Pulses & Spices",
    kind: "WHOLESALER",
    starred: true,
    rating: 4,
    paymentTerms: 30,
    leadTimeDays: 3,
    onTimeRate: 0.84,
    openingDue: 9900,
    totalPurchases: 19900,
    totalPaid: 10000,
    currentDue: 9900,
    daysUntilDue: 5,
  },
  {
    id: "sup_patel",
    name: "Patel Dairy & Beverages",
    contactPerson: "Kiran Patel",
    role: "Route Supervisor",
    email: "dispatch@pateldairy.in",
    phone: "+919811656789",
    whatsapp: "919811656789",
    city: "Faridabad",
    category: "Dairy & Cold Drinks",
    kind: "SUPPLIER",
    starred: false,
    rating: 5,
    paymentTerms: 0,
    leadTimeDays: 1,
    onTimeRate: 0.98,
    openingDue: 0,
    totalPurchases: 6400,
    totalPaid: 6400,
    currentDue: 0,
    daysUntilDue: null,
  },
];

export const SEED_ALIASES = [
  {
    aliasText: "sharma ji",
    rawAlias: "Sharma ji",
    targetType: "SUPPLIER" as const,
    targetId: "sup_sharma",
    targetName: "Sharma Traders",
  },
  {
    aliasText: "gupta",
    rawAlias: "Gupta",
    targetType: "SUPPLIER" as const,
    targetId: "sup_gupta",
    targetName: "Gupta Wholesale",
  },
  {
    aliasText: "chhoti coke",
    rawAlias: "Chhoti Coke",
    targetType: "PRODUCT" as const,
    targetId: "prod_coke_250ml",
    targetName: "Coke 250 ml",
  },
  {
    aliasText: "badi coke",
    rawAlias: "Badi Coke",
    targetType: "PRODUCT" as const,
    targetId: "prod_coke_1l",
    targetName: "Coke 1 litre",
  },
  {
    aliasText: "cheeni",
    rawAlias: "Cheeni",
    targetType: "PRODUCT" as const,
    targetId: "prod_sugar_1kg",
    targetName: "Loose Sugar",
  },
  {
    aliasText: "tel",
    rawAlias: "Tel",
    targetType: "PRODUCT" as const,
    targetId: "prod_sunflower_oil_1l",
    targetName: "Fortune Sunflower Oil 1L",
  },
];

export interface SeedQuoteRequest {
  id: string;
  number: string;
  title: string;
  productId: string;
  quantity: number;
  dueDays: number;
  status: "OPEN" | "AWARDED";
  awardedSupplierId: string | null;
  bids: Array<{
    id: string;
    supplierId: string;
    unitPrice: number;
    leadDays: number;
    note: string;
    substituteOf: string | null;
  }>;
}

export const SEED_QUOTES: SeedQuoteRequest[] = [
  {
    id: "rfq_seed_1",
    number: "RFQ-101",
    title: "Fortune Sunflower Oil 1L — alternate mandi quotes",
    productId: "prod_sunflower_oil_1l",
    quantity: 60,
    dueDays: 3,
    status: "OPEN",
    awardedSupplierId: null,
    bids: [
      {
        id: "bid_seed_1a",
        supplierId: "sup_gupta",
        unitPrice: 126,
        leadDays: 1,
        note: "Direct carton drop tomorrow morning.",
        substituteOf: null,
      },
      {
        id: "bid_seed_1b",
        supplierId: "sup_ramesh",
        unitPrice: 121,
        leadDays: 3,
        note: "Emami Healthy & Tasty 1L pouch alternate in stock.",
        substituteOf: "Emami Healthy & Tasty 1L",
      },
    ],
  },
  {
    id: "rfq_seed_2",
    number: "RFQ-102",
    title: "Aashirvaad Atta 10kg — festival restock & substitute",
    productId: "prod_atta_10kg",
    quantity: 30,
    dueDays: 5,
    status: "OPEN",
    awardedSupplierId: null,
    bids: [
      {
        id: "bid_seed_2a",
        supplierId: "sup_sharma",
        unitPrice: 422,
        leadDays: 1,
        note: "Can send 15 bags today and 15 tomorrow.",
        substituteOf: null,
      },
      {
        id: "bid_seed_2b",
        supplierId: "sup_gupta",
        unitPrice: 398,
        leadDays: 3,
        note: "Fortune Chakki Fresh Atta 10kg equivalent pack.",
        substituteOf: "Fortune Chakki Fresh 10kg",
      },
    ],
  },
  {
    id: "rfq_seed_3",
    number: "RFQ-103",
    title: "Fresh Paneer 200g — morning cold-chain backup",
    productId: "prod_paneer_200g",
    quantity: 40,
    dueDays: 2,
    status: "OPEN",
    awardedSupplierId: null,
    bids: [],
  },
];
