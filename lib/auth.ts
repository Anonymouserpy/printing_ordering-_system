import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { PRODUCTION_ROLES } from "@/lib/workflow";
import type { ProductionRole, SystemRole } from "@/lib/types";

const COOKIE_NAME = "shop_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set. Add it to .env.local.");
  }
  return new TextEncoder().encode(secret);
}

export type Session = {
  userId: number;
  name: string;
  email: string;
  role: SystemRole;
};

export async function createSession(user: Session): Promise<void> {
  const token = await new SignJWT({
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${COOKIE_MAX_AGE}s`)
    .sign(getSecret());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    const userId = Number(payload.userId);
    if (!Number.isFinite(userId)) return null;

    const rows = await sql`
      SELECT user_id, name, email, role::text AS role, is_active
      FROM users
      WHERE user_id = ${userId}
    `;
    const user = rows[0];
    if (!user || !user.is_active) return null;

    return {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role as SystemRole,
    };
  } catch {
    return null;
  }
}

/** Get the production roles of a staff user. ADMIN gets every role. */
export async function getStaffRoles(
  userId: number,
  systemRole: SystemRole
): Promise<ProductionRole[]> {
  if (systemRole === "ADMIN") {
    return [...PRODUCTION_ROLES];
  }

  const rows = await sql`
    SELECT sr.role_name::text AS role_name
    FROM user_staff_roles usr
    JOIN staff_roles sr ON sr.staff_role_id = usr.staff_role_id
    WHERE usr.user_id = ${userId}
  `;
  return rows.map((row) => row.role_name as ProductionRole);
}

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireCustomer(): Promise<Session> {
  const session = await requireUser();
  if (session.role !== "CUSTOMER") {
    redirect("/staff/ordered-items");
  }
  return session;
}

/** Require a logged-in admin user. */
export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (session.role !== "ADMIN") {
    if (session.role === "CUSTOMER") redirect("/customer");
    redirect("/staff/ordered-items");
  }
  return session;
}

/** Require an admin or a manager (staff with MANAGER role). */
export async function requireAdminOrManager(): Promise<Session> {
  const session = await requireUser();
  if (session.role === "ADMIN") return session;
  if (session.role === "STAFF") {
    const roles = await getStaffRoles(session.userId, session.role);
    if (roles.includes("MANAGER")) return session;
  }
  if (session.role === "CUSTOMER") redirect("/customer");
  redirect("/staff/ordered-items");
  return session;
}

/** Require a logged-in staff user (or admin). Returns session and roles. */
export async function requireStaff(): Promise<{
  session: Session;
  roles: ProductionRole[];
}> {
  const session = await requireUser();
  if (session.role !== "STAFF" && session.role !== "ADMIN") {
    redirect("/customer");
  }
  const roles = await getStaffRoles(session.userId, session.role);
  return { session, roles };
}
