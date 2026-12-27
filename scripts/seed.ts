import { loadEnvFile } from "node:process";
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";

try {
  loadEnvFile(".env.local");
} catch {
  // .env.local is optional when variables are already exported.
}

const sql = neon(process.env.DATABASE_URL!);
const PASSWORD = "password123";

const admin = {
  name: "Shop Admin",
  email: "admin@shop.test",
};

const staffUsers: { name: string; email: string; roles: string[] }[] = [
  {
    name: "Shop Manager",
    email: "manager@shop.test",
    roles: ["MANAGER"],
  },
  {
    name: "Dana Designer",
    email: "designer@shop.test",
    roles: ["DESIGNER"],
  },
  {
    name: "Peter Printer",
    email: "printer@shop.test",
    roles: ["PRINTING OPERATOR"],
  },
  {
    name: "Hana Heatpress",
    email: "heatpress@shop.test",
    roles: ["HEAT_PRESS OPERATOR"],
  },
  {
    name: "Cora Cutter",
    email: "cutter@shop.test",
    roles: ["CUTTER"],
  },
  {
    name: "Sofia Sewer",
    email: "sewer@shop.test",
    roles: ["SEWING"],
  },
];

const customer = {
  name: "Customer One",
  email: "customer@shop.test",
  address: "123 Sample Street, Sample City",
};

const products = [
  {
    name: "Classic T-Shirt",
    category: "T-Shirt",
    price: 350,
    description: "Cotton round neck shirt with custom print.",
  },
  {
    name: "Hoodie",
    category: "Hoodie",
    price: 850,
    description: "Fleece hoodie with front and back print.",
  },
  {
    name: "Tote Bag",
    category: "Bag",
    price: 250,
    description: "Canvas tote bag with one-side print.",
  },
  {
    name: "Polo Shirt",
    category: "Polo",
    price: 500,
    description: "Polo shirt with embroidered or printed logo.",
  },
];

const fabrics = [
  { name: "Cotton Jersey", gsm: 180 },
  { name: "Cotton Fleece", gsm: 320 },
  { name: "Canvas", gsm: 280 },
  { name: "Polyester Dri-Fit", gsm: 150 },
];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);

  const existingAdmin = (await sql`
    SELECT user_id FROM users WHERE lower(email) = ${admin.email}
  `) as unknown as { user_id: number }[];
  if (!existingAdmin[0]) {
    await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${admin.name}, ${admin.email}, ${hash}, 'ADMIN'::"SystemRole")
    `;
  }
  console.log(`Admin: ${admin.email}`);

  const roleRows = (await sql`
    SELECT staff_role_id, role_name::text AS role_name FROM staff_roles
  `) as unknown as { staff_role_id: number; role_name: string }[];
  const roleMap = new Map(roleRows.map((r) => [r.role_name, r.staff_role_id]));

  for (const staff of staffUsers) {
    const existing = (await sql`
      SELECT user_id FROM users WHERE lower(email) = ${staff.email}
    `) as unknown as { user_id: number }[];
    let userId = existing[0]?.user_id;
    if (!userId) {
      const inserted = (await sql`
        INSERT INTO users (name, email, password_hash, role)
        VALUES (${staff.name}, ${staff.email}, ${hash}, 'STAFF'::"SystemRole")
        RETURNING user_id
      `) as unknown as { user_id: number }[];
      userId = inserted[0].user_id;
    }
    for (const roleName of staff.roles) {
      const roleId = roleMap.get(roleName);
      if (!roleId) continue;
      const link = (await sql`
        SELECT id FROM user_staff_roles
        WHERE user_id = ${userId} AND staff_role_id = ${roleId}
      `) as unknown as { id: number }[];
      if (!link[0]) {
        await sql`
          INSERT INTO user_staff_roles (user_id, staff_role_id)
          VALUES (${userId}, ${roleId})
        `;
      }
    }
    console.log(`Staff: ${staff.email} (${staff.roles.join(", ")})`);
  }

  const existingCustomer = (await sql`
    SELECT user_id FROM users WHERE lower(email) = ${customer.email}
  `) as unknown as { user_id: number }[];
  let customerUserId = existingCustomer[0]?.user_id;
  if (!customerUserId) {
    const inserted = (await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${customer.name}, ${customer.email}, ${hash}, 'CUSTOMER'::"SystemRole")
      RETURNING user_id
    `) as unknown as { user_id: number }[];
    customerUserId = inserted[0].user_id;
  }
  const profile = (await sql`
    SELECT customer_id FROM customer_profiles WHERE user_id = ${customerUserId}
  `) as unknown as { customer_id: number }[];
  if (!profile[0]) {
    await sql`
      INSERT INTO customer_profiles (user_id, gmail, address)
      VALUES (${customerUserId}, ${customer.email}, ${customer.address})
    `;
  }
  console.log(`Customer: ${customer.email}`);

  for (const product of products) {
    const existing = (await sql`
      SELECT product_id FROM products WHERE product_name = ${product.name}
    `) as unknown as { product_id: number }[];
    if (!existing[0]) {
      await sql`
        INSERT INTO products (product_name, category, base_price, description)
        VALUES (${product.name}, ${product.category}, ${product.price}, ${product.description})
      `;
    }
  }
  console.log(`Products ready: ${products.length}`);

  for (const fabric of fabrics) {
    const existing = (await sql`
      SELECT fabric_id FROM fabrics WHERE fabric_name = ${fabric.name}
    `) as unknown as { fabric_id: number }[];
    if (!existing[0]) {
      await sql`
        INSERT INTO fabrics (fabric_name, gsm)
        VALUES (${fabric.name}, ${fabric.gsm})
      `;
    }
  }
  console.log(`Fabrics ready: ${fabrics.length}`);
  console.log(`All demo accounts use password: ${PASSWORD}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
