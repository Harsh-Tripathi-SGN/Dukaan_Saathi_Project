import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import {
  SEED_ALIASES,
  SEED_PRODUCTS,
  SEED_QUOTES,
  SEED_SUPPLIERS,
} from "../src/lib/seed-data";

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const demoBusinessId = "biz_demo_kirana";
  const demoOwnerUserId = "demo-user-001";

  const business = await prisma.business.upsert({
    where: { id: demoBusinessId },
    update: {},
    create: {
      id: demoBusinessId,
      ownerUserId: demoOwnerUserId,
      name: "Apna Kirana Store",
      ownerName: "Rajesh",
      businessType: "KIRANA",
      onboardingCompleted: true,
      aiConsentAcceptedAt: new Date(),
    },
  });

  for (const p of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        businessId: business.id,
        name: p.name,
        category: p.category,
        unit: p.unit,
        currentStock: p.currentStock,
        lowStockThreshold: p.lowStockThreshold,
        defaultBuyPrice: p.defaultBuyPrice,
      },
    });
  }

  const now = new Date();
  for (const s of SEED_SUPPLIERS) {
    const nextDue =
      s.daysUntilDue !== null
        ? new Date(now.getTime() + s.daysUntilDue * 24 * 60 * 60 * 1000)
        : null;
    await prisma.supplier.upsert({
      where: { id: s.id },
      update: {
        contactPerson: s.contactPerson,
        role: s.role,
        email: s.email,
        city: s.city,
        category: s.category,
        kind: s.kind,
        starred: s.starred,
        rating: s.rating,
        paymentTerms: s.paymentTerms,
        leadTimeDays: s.leadTimeDays,
        onTimeRate: s.onTimeRate,
      },
      create: {
        id: s.id,
        businessId: business.id,
        name: s.name,
        contactPerson: s.contactPerson,
        role: s.role,
        email: s.email,
        phone: s.phone,
        whatsapp: s.whatsapp,
        city: s.city,
        category: s.category,
        kind: s.kind,
        starred: s.starred,
        rating: s.rating,
        paymentTerms: s.paymentTerms,
        leadTimeDays: s.leadTimeDays,
        onTimeRate: s.onTimeRate,
        openingDue: s.openingDue,
        totalPurchases: s.totalPurchases,
        totalPaid: s.totalPaid,
        currentDue: s.currentDue,
        nextDueDate: nextDue,
      },
    });
  }

  for (const a of SEED_ALIASES) {
    await prisma.shopAlias.upsert({
      where: {
        businessId_aliasText_targetType: {
          businessId: business.id,
          aliasText: a.aliasText,
          targetType: a.targetType,
        },
      },
      update: {},
      create: {
        businessId: business.id,
        aliasText: a.aliasText,
        rawAlias: a.rawAlias,
        targetType: a.targetType,
        targetId: a.targetId,
        targetName: a.targetName,
      },
    });
  }

  const existingQuotes = await prisma.quoteRequest.count({
    where: { businessId: business.id },
  });
  if (existingQuotes === 0) {
    for (const q of SEED_QUOTES) {
      await prisma.quoteRequest.create({
        data: {
          id: q.id,
          businessId: business.id,
          number: q.number,
          title: q.title,
          productId: q.productId,
          quantity: q.quantity,
          dueDays: q.dueDays,
          status: q.status,
          awardedSupplierId: q.awardedSupplierId,
          bids: {
            create: q.bids.map((b) => ({
              id: b.id,
              supplierId: b.supplierId,
              unitPrice: b.unitPrice,
              leadDays: b.leadDays,
              note: b.note,
              substituteOf: b.substituteOf,
            })),
          },
        },
      });
    }
  }

  console.log("Seeded Dukaan Saathi demo business with 25 Kirana products, 4 suppliers & 3 quote requests.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
