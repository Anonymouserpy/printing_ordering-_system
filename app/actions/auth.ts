"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { createSession, clearSession } from "@/lib/auth";
import type { SystemRole } from "@/lib/types";

export type AuthState = { error?: string };

export async function login(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  let sessionUser: {
    userId: number;
    name: string;
    email: string;
    role: SystemRole;
  } | null = null;

  try {
    const rows = await sql`
      SELECT user_id, name, email, password_hash, role::text AS role, is_active
      FROM users
      WHERE lower(email) = ${email}
    `;
    const user = rows[0];
    if (!user || !user.is_active) {
      return { error: "Invalid email or password." };
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return { error: "Invalid email or password." };
    }
    sessionUser = {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role as SystemRole,
    };
  } catch {
    return { error: "Login failed. Please try again." };
  }

  await createSession(sessionUser);
  redirect(
    sessionUser.role === "ADMIN"
      ? "/admin"
      : sessionUser.role === "CUSTOMER"
        ? "/customer"
        : "/staff/ordered-items"
  );
}

export async function register(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!name || !email || !password) {
    return { error: "Name, email and password are required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  try {
    const existing = await sql`
      SELECT user_id FROM users WHERE lower(email) = ${email}
    `;
    if (existing[0]) {
      return { error: "This email is already registered." };
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${name}, ${email}, ${passwordHash}, 'CUSTOMER'::"SystemRole")
      RETURNING user_id
    `;
    const userId = created[0].user_id as number;

    await sql`
      INSERT INTO customer_profiles (user_id, gmail, address)
      VALUES (${userId}, ${email}, NULL)
    `;

    await createSession({
      userId,
      name,
      email,
      role: "CUSTOMER",
    });
  } catch {
    return { error: "Registration failed. Please try again." };
  }

  redirect("/customer");
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect("/login");
}
