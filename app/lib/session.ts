import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { prisma } from "./db";

export type SystemRole = "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";
export type ProductionRole =
  | "DESIGNER"
  | "CUTTING"
  | "PRINTING"
  | "HEAT_PRESS"
  | "SEWING";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: SystemRole;
  productionRoles: ProductionRole[];
  customerId?: number | null;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const rawId = session?.user?.id;
  if (!rawId) return null;

  const userId = Number(rawId);
  if (!Number.isFinite(userId)) return null;

  const user = await prisma.user.findUnique({
    where: { userId },
    include: {
      staffRoles: { include: { staffRole: true } },
      customerProfile: true,
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.userId,
    name: user.name,
    email: user.email,
    role: user.role as SystemRole,
    productionRoles: user.staffRoles.map((r) => r.staffRole.roleName as ProductionRole),
    customerId: user.customerProfile?.customerId ?? null,
  };
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}
