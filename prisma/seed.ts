import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../app/generated/prisma/client";

config({ path: [".env.local", ".env"] });

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function ensureUser(
  email: string,
  name: string,
  password: string,
  role: "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER",
  productionRoles: ("DESIGNER" | "CUTTING" | "PRINTING" | "HEAT_PRESS" | "SEWING")[] = [],
  customer?: { phone: string; address: string }
) {
  const passwordHash = bcrypt.hashSync(password, 10);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role, isActive: true },
    create: { email, name, passwordHash, role, isActive: true },
  });

  if (role === "STAFF") {
    await prisma.userStaffRole.deleteMany({ where: { userId: user.userId } });
    for (const roleName of productionRoles) {
      const staffRole = await prisma.staffRole.upsert({
        where: { roleName },
        update: {},
        create: { roleName },
      });
      await prisma.userStaffRole.create({
        data: { userId: user.userId, staffRoleId: staffRole.staffRoleId },
      });
    }
  }

  if (role === "CUSTOMER" && customer) {
    await prisma.customerProfile.upsert({
      where: { userId: user.userId },
      update: { phone: customer.phone, address: customer.address },
      create: { userId: user.userId, phone: customer.phone, address: customer.address },
    });
  }

  return user;
}

async function ensureProduct(
  productName: string,
  category: string,
  basePrice: number,
  description: string,
  variants: { size: string; color: string; stockQty: number; priceAdjustment: number }[]
) {
  let product = await prisma.product.findFirst({ where: { productName } });
  if (!product) {
    product = await prisma.product.create({
      data: { productName, category, basePrice, description, isActive: true },
    });
  } else {
    product = await prisma.product.update({
      where: { productId: product.productId },
      data: { category, basePrice, description, isActive: true },
    });
  }

  for (const variant of variants) {
    const existing = await prisma.productVariant.findFirst({
      where: {
        productId: product.productId,
        size: variant.size,
        color: variant.color,
      },
    });
    if (existing) {
      await prisma.productVariant.update({
        where: { variantId: existing.variantId },
        data: {
          stockQty: variant.stockQty,
          priceAdjustment: variant.priceAdjustment,
        },
      });
    } else {
      await prisma.productVariant.create({
        data: { productId: product.productId, ...variant },
      });
    }
  }
}

async function ensureFabric(fabricName: string, gsm: number) {
  const existing = await prisma.fabric.findFirst({ where: { fabricName, gsm } });
  if (!existing) await prisma.fabric.create({ data: { fabricName, gsm } });
}

async function ensurePlacement(placementName: string) {
  const existing = await prisma.printPlacement.findFirst({ where: { placementName } });
  if (!existing) await prisma.printPlacement.create({ data: { placementName } });
}

async function main() {
  await ensureUser("admin@ordering.test", "System Admin", "admin123", "ADMIN");
  await ensureUser("manager1@ordering.test", "Mina Manager", "manager123", "MANAGER");
  await ensureUser("manager2@ordering.test", "Marco Manager", "manager123", "MANAGER");

  await ensureUser("designer@ordering.test", "Dana Designer", "staff123", "STAFF", ["DESIGNER"]);
  await ensureUser("printer@ordering.test", "Paul Printer", "staff123", "STAFF", ["PRINTING"]);
  await ensureUser("finisher@ordering.test", "Fay Finisher", "staff123", "STAFF", [
    "HEAT_PRESS",
    "CUTTING",
    "SEWING",
  ]);
  await ensureUser("allrounder@ordering.test", "Alex Allrounder", "staff123", "STAFF", [
    "DESIGNER",
    "PRINTING",
    "HEAT_PRESS",
    "CUTTING",
    "SEWING",
  ]);

  await ensureUser("customer@ordering.test", "Cora Customer", "customer123", "CUSTOMER", [], {
    phone: "09123456789",
    address: "12 Print Street, Sample City",
  });

  await ensureProduct("Classic T-Shirt", "Apparel", 350, "Cotton crew-neck shirt for everyday printing.", [
    { size: "S", color: "White", stockQty: 50, priceAdjustment: 0 },
    { size: "M", color: "White", stockQty: 50, priceAdjustment: 0 },
    { size: "L", color: "White", stockQty: 40, priceAdjustment: 10 },
    { size: "M", color: "Black", stockQty: 45, priceAdjustment: 10 },
    { size: "L", color: "Black", stockQty: 30, priceAdjustment: 20 },
  ]);
  await ensureProduct("Pullover Hoodie", "Apparel", 950, "Fleece hoodie with front pocket.", [
    { size: "M", color: "Gray", stockQty: 25, priceAdjustment: 0 },
    { size: "L", color: "Gray", stockQty: 25, priceAdjustment: 30 },
    { size: "XL", color: "Black", stockQty: 15, priceAdjustment: 60 },
  ]);
  await ensureProduct("Polo Shirt", "Apparel", 550, "Smart polo shirt for corporate orders.", [
    { size: "S", color: "Navy", stockQty: 30, priceAdjustment: 0 },
    { size: "M", color: "Navy", stockQty: 35, priceAdjustment: 0 },
    { size: "L", color: "White", stockQty: 30, priceAdjustment: 15 },
  ]);
  await ensureProduct("Canvas Tote Bag", "Bags", 280, "Reusable canvas tote bag.", [
    { size: "One Size", color: "Natural", stockQty: 80, priceAdjustment: 0 },
    { size: "One Size", color: "Black", stockQty: 50, priceAdjustment: 20 },
  ]);
  await ensureProduct("Embroidered Cap", "Accessories", 320, "Six-panel cap with adjustable strap.", [
    { size: "One Size", color: "Black", stockQty: 60, priceAdjustment: 0 },
    { size: "One Size", color: "White", stockQty: 40, priceAdjustment: 0 },
  ]);

  await ensureFabric("Cotton Jersey", 160);
  await ensureFabric("Cotton Jersey", 180);
  await ensureFabric("Heavy Cotton", 220);
  await ensureFabric("Fleece", 280);
  await ensureFabric("Polyester Dry Fit", 150);

  await ensurePlacement("Front Chest");
  await ensurePlacement("Full Front");
  await ensurePlacement("Back");
  await ensurePlacement("Left Sleeve");
  await ensurePlacement("Right Sleeve");
  await ensurePlacement("All Over");

  console.log("Seed complete.");
  console.log("Admin: admin@ordering.test / admin123");
  console.log("Managers: manager1@ordering.test, manager2@ordering.test / manager123");
  console.log("Staff: designer@ordering.test, printer@ordering.test, finisher@ordering.test, allrounder@ordering.test / staff123");
  console.log("Customer: customer@ordering.test / customer123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
