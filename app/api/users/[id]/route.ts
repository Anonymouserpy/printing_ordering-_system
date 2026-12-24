import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";

type Ctx = { params: Promise<{ id: string }> };
const PRODUCTION_ROLES = ["DESIGNER", "CUTTING", "PRINTING", "HEAT_PRESS", "SEWING"] as const;

export async function PATCH(request: Request, { params }: Ctx) {
  const actor = await getSessionUser();
  if (!actor) return unauthorized();
  if (actor.role !== "ADMIN") return forbidden();

  const { id } = await params;
  const userId = Number(id);
  if (!Number.isFinite(userId)) return badRequest("Invalid user id.");

  try {
    const existing = await prisma.user.findUnique({
      where: { userId },
      include: { customerProfile: true },
    });
    if (!existing) return Response.json({ error: "User not found." }, { status: 404 });

    const body = await request.json();
    const role = ["ADMIN", "MANAGER", "STAFF", "CUSTOMER"].includes(body.role)
      ? body.role
      : existing.role;
    const productionRoles: string[] = Array.isArray(body.productionRoles)
      ? body.productionRoles.filter((r: string) =>
          PRODUCTION_ROLES.includes(r as (typeof PRODUCTION_ROLES)[number])
        )
      : [];

    const data: {
      name?: string;
      email?: string;
      role?: "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";
      isActive?: boolean;
      passwordHash?: string;
    } = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return badRequest("Name is required.");
      data.name = name;
    }
    if (body.email !== undefined) {
      const email = String(body.email).toLowerCase().trim();
      if (!email) return badRequest("Email is required.");
      if (email !== existing.email) {
        const clash = await prisma.user.findUnique({ where: { email } });
        if (clash) return badRequest("Email is already registered.");
      }
      data.email = email;
    }
    if (body.role !== undefined) data.role = role;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.password) {
      const password = String(body.password);
      if (password.length < 6) return badRequest("Password must be at least 6 characters.");
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.user.update({ where: { userId }, data });

        if (role === "STAFF") {
          await tx.userStaffRole.deleteMany({ where: { userId } });
          for (const roleName of productionRoles) {
            const staffRole = await tx.staffRole.upsert({
              where: { roleName: roleName as never },
              update: {},
              create: { roleName: roleName as never },
            });
            await tx.userStaffRole.create({
              data: { userId, staffRoleId: staffRole.staffRoleId },
            });
          }
        } else {
          await tx.userStaffRole.deleteMany({ where: { userId } });
        }

        if (role === "CUSTOMER") {
          const phone =
            body.phone !== undefined ? String(body.phone).trim() || null : existing.customerProfile?.phone ?? null;
          const address =
            body.address !== undefined
              ? String(body.address).trim() || null
              : existing.customerProfile?.address ?? null;
          await tx.customerProfile.upsert({
            where: { userId },
            update: { phone, address },
            create: { userId, phone, address },
          });
        }
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return Response.json({ ok: true });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Could not update account.");
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const actor = await getSessionUser();
  if (!actor) return unauthorized();
  if (actor.role !== "ADMIN") return forbidden();

  const { id } = await params;
  const userId = Number(id);
  if (!Number.isFinite(userId)) return badRequest("Invalid user id.");
  if (userId === actor.id) return badRequest("You cannot delete your own account.");

  try {
    const target = await prisma.user.findUnique({
      where: { userId },
      include: { customerProfile: true },
    });
    if (!target) return Response.json({ error: "User not found." }, { status: 404 });

    await prisma.$transaction(
      async (tx) => {
        await tx.message.deleteMany({
          where: { OR: [{ senderId: userId }, { receiverId: userId }] },
        });
        if (target.customerProfile) {
          const orders = await tx.order.count({
            where: { customerId: target.customerProfile.customerId },
          });
          if (orders > 0) {
            throw new Error("This customer has orders and cannot be deleted. Deactivate the account instead.");
          }
          await tx.customerProfile.delete({
            where: { customerId: target.customerProfile.customerId },
          });
        }
        await tx.userStaffRole.deleteMany({ where: { userId } });
        await tx.user.delete({ where: { userId } });
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete account.";
    const friendly =
      message.includes("Foreign key") || message.includes("constraint")
        ? "This account has related records and cannot be deleted. Deactivate it instead."
        : message;
    return badRequest(friendly);
  }
}
