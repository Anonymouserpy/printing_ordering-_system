"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";
import { PRODUCTION_ROLES } from "@/lib/workflow";
import type {
  ActionResult,
  ProductionRole,
  SystemRole,
} from "@/lib/types";

type AdminSession = { userId: number; name: string; role: SystemRole };

const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

async function requireAdminAction(): Promise<AdminSession | null> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return null;
  return { userId: session.userId, name: session.name, role: session.role };
}

function revalidateAdmin() {
  revalidatePath("/admin");
  revalidatePath("/admin/accounts");
  revalidatePath("/admin/ordered-items");
  revalidatePath("/admin/products");
}

function revalidateCatalog() {
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/ordered-items");
  revalidatePath("/customer");
  revalidatePath("/customer/orders");
  revalidatePath("/staff/ordered-items");
}

function cleanRoles(roles: string[] | undefined): ProductionRole[] {
  const allowed = new Set<string>(PRODUCTION_ROLES);
  return Array.from(new Set(roles ?? [])).filter((role): role is ProductionRole =>
    allowed.has(role)
  );
}

async function saveStaffRoles(userId: number, roles: ProductionRole[]) {
  await sql`DELETE FROM user_staff_roles WHERE user_id = ${userId}`;
  if (roles.length === 0) return;
  await sql`
    INSERT INTO user_staff_roles (user_id, staff_role_id)
    SELECT ${userId}, sr.staff_role_id
    FROM staff_roles sr
    WHERE sr.role_name::text = ANY(${roles}::text[])
  `;
}

export type CreateAccountInput = {
  name: string;
  email: string;
  password: string;
  role: SystemRole;
  roles?: ProductionRole[];
};

/** Create a new staff account. */
export async function createAccount(
  input: CreateAccountInput
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name) return { error: "Name is required." };
  if (!EMAIL_PATTERN.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (input.role !== "STAFF") {
    return { error: "Only staff accounts can be created." };
  }

  const roles = cleanRoles(input.roles);
  if (roles.length === 0) {
    return { error: "Choose at least one production role for staff." };
  }

  try {
    const existing = (await sql`
      SELECT user_id FROM users WHERE lower(email) = ${email}
    `) as unknown as { user_id: number }[];
    if (existing[0]) {
      return { error: "This email is already registered." };
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = (await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${name}, ${email}, ${passwordHash}, 'STAFF'::"SystemRole")
      RETURNING user_id
    `) as unknown as { user_id: number }[];
    const userId = created[0].user_id;
    await saveStaffRoles(userId, roles);

    revalidateAdmin();
    return { success: true };
  } catch {
    return { error: "Could not create the account. Please try again." };
  }
}

/** Activate or deactivate an account. Admins cannot deactivate themselves. */
export async function setAccountActive(
  userId: number,
  active: boolean
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  if (userId === admin.userId && !active) {
    return { error: "You cannot deactivate your own account." };
  }

  const target = (await sql`
    SELECT user_id, role::text AS role FROM users WHERE user_id = ${userId}
  `) as unknown as { user_id: number; role: string }[];
  if (!target[0]) return { error: "Account not found." };
  if (target[0].role !== "STAFF") {
    return { error: "Only staff accounts can be managed." };
  }

  const rows = await sql`
    UPDATE users SET is_active = ${active}
    WHERE user_id = ${userId}
    RETURNING user_id
  `;
  if (!rows[0]) return { error: "Account not found." };

  revalidateAdmin();
  return { success: true };
}

/** Set a new password for an account. */
export async function resetAccountPassword(
  userId: number,
  newPassword: string
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  if (newPassword.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const target = (await sql`
    SELECT user_id, role::text AS role FROM users WHERE user_id = ${userId}
  `) as unknown as { user_id: number; role: string }[];
  if (!target[0]) return { error: "Account not found." };
  if (target[0].role !== "STAFF") {
    return { error: "Only staff accounts can be managed." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const rows = await sql`
    UPDATE users SET password_hash = ${passwordHash}
    WHERE user_id = ${userId}
    RETURNING user_id
  `;
  if (!rows[0]) return { error: "Account not found." };

  revalidateAdmin();
  return { success: true };
}

/** Replace the production roles of a staff account. */
export async function updateStaffRoles(
  userId: number,
  roles: ProductionRole[]
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const rows = (await sql`
    SELECT user_id, role::text AS role FROM users WHERE user_id = ${userId}
  `) as unknown as { user_id: number; role: string }[];
  if (!rows[0]) return { error: "Account not found." };
  if (rows[0].role !== "STAFF") {
    return { error: "Production roles apply to staff accounts only." };
  }

  const clean = cleanRoles(roles);
  if (clean.length === 0) {
    return { error: "Choose at least one production role." };
  }

  try {
    await saveStaffRoles(userId, clean);
  } catch {
    return { error: "Could not update roles. Please try again." };
  }

  revalidateAdmin();
  revalidatePath("/staff/ordered-items");
  return { success: true };
}

export type UpdateStaffInput = {
  name: string;
  email: string;
  roles: ProductionRole[];
};

/** Update a staff account's name, email and production roles. */
export async function updateStaffAccount(
  userId: number,
  input: UpdateStaffInput
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  if (!name) return { error: "Name is required." };
  if (!EMAIL_PATTERN.test(email)) return { error: "Enter a valid email address." };

  const clean = cleanRoles(input.roles);
  if (clean.length === 0) {
    return { error: "Choose at least one production role." };
  }

  try {
    const target = (await sql`
      SELECT user_id, role::text AS role FROM users WHERE user_id = ${userId}
    `) as unknown as { user_id: number; role: string }[];
    if (!target[0]) return { error: "Account not found." };
    if (target[0].role !== "STAFF") {
      return { error: "Only staff accounts can be managed." };
    }

    const conflict = (await sql`
      SELECT user_id FROM users
      WHERE lower(email) = ${email} AND user_id <> ${userId}
    `) as unknown as { user_id: number }[];
    if (conflict[0]) {
      return { error: "This email is already registered." };
    }

    await sql`
      UPDATE users SET name = ${name}, email = ${email}
      WHERE user_id = ${userId}
    `;
    await saveStaffRoles(userId, clean);

    revalidateAdmin();
    revalidatePath("/staff/ordered-items");
    return { success: true };
  } catch {
    return { error: "Could not update the account. Please try again." };
  }
}

export type ProductInput = {
  productId?: number;
  name: string;
  category: string;
  price: number;
  description?: string;
};

/** Add or edit a product. */
export async function saveProduct(
  input: ProductInput
): Promise<ActionResult & { productId?: number }> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const name = input.name.trim();
  const category = input.category.trim();
  const description = input.description?.trim() || null;
  const price = Number(input.price);

  if (!name) return { error: "Product name is required." };
  if (!category) return { error: "Category is required." };
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Enter a valid price." };
  }

  try {
    if (input.productId) {
      const rows = (await sql`
        UPDATE products
        SET product_name = ${name},
            category = ${category},
            base_price = ${price},
            description = ${description}
        WHERE product_id = ${input.productId}
        RETURNING product_id
      `) as unknown as { product_id: number }[];
      if (!rows[0]) return { error: "Product not found." };
      revalidateCatalog();
      return { success: true, productId: rows[0].product_id };
    }

    const created = (await sql`
      INSERT INTO products
        (product_name, category, base_price, description)
      VALUES
        (${name}, ${category}, ${price}, ${description})
      RETURNING product_id
    `) as unknown as { product_id: number }[];
    revalidateCatalog();
    return { success: true, productId: created[0].product_id };
  } catch {
    return { error: "Could not save the product. Please try again." };
  }
}

/** Show or hide a product from new orders. */
export async function setProductActive(
  productId: number,
  active: boolean
): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const rows = (await sql`
    UPDATE products SET is_active = ${active}
    WHERE product_id = ${productId}
    RETURNING product_id
  `) as unknown as { product_id: number }[];
  if (!rows[0]) return { error: "Product not found." };

  revalidateCatalog();
  return { success: true };
}

export type FabricInput = {
  fabricId?: number;
  name: string;
  gsm: number;
};

/** Add or edit a fabric. */
export async function saveFabric(
  input: FabricInput
): Promise<ActionResult & { fabricId?: number }> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const name = input.name.trim();
  const gsm = Math.floor(Number(input.gsm));

  if (!name) return { error: "Fabric name is required." };
  if (!Number.isFinite(gsm) || gsm <= 0) {
    return { error: "Enter a valid GSM." };
  }

  try {
    if (input.fabricId) {
      const rows = (await sql`
        UPDATE fabrics
        SET fabric_name = ${name}, gsm = ${gsm}
        WHERE fabric_id = ${input.fabricId}
        RETURNING fabric_id
      `) as unknown as { fabric_id: number }[];
      if (!rows[0]) return { error: "Fabric not found." };
      revalidateCatalog();
      return { success: true, fabricId: rows[0].fabric_id };
    }

    const created = (await sql`
      INSERT INTO fabrics (fabric_name, gsm)
      VALUES (${name}, ${gsm})
      RETURNING fabric_id
    `) as unknown as { fabric_id: number }[];
    revalidateCatalog();
    return { success: true, fabricId: created[0].fabric_id };
  } catch {
    return { error: "Could not save the fabric. Please try again." };
  }
}

/** Delete a fabric. Existing orders keep the fabric name in their notes. */
export async function deleteFabric(fabricId: number): Promise<ActionResult> {
  const admin = await requireAdminAction();
  if (!admin) return { error: "Not authorized." };

  const rows = (await sql`
    DELETE FROM fabrics WHERE fabric_id = ${fabricId}
    RETURNING fabric_id
  `) as unknown as { fabric_id: number }[];
  if (!rows[0]) return { error: "Fabric not found." };

  revalidateCatalog();
  return { success: true };
}
