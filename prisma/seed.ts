import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { SEED_ALIASES, SEED_PRODUCTS, SEED_SUPPLIERS } from "../src/lib/seed-data";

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
      update: {},
      create: {
        id: s.id,
        businessId: business.id,
        name: s.name,
        phone: s.phone,
        whatsapp: s.whatsapp,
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

  console.log("Seeded Dukaan Saathi demo business with 25 Kirana products & 4 suppliers.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
