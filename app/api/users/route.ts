import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";

const PRODUCTION_ROLES = ["DESIGNER", "CUTTING", "PRINTING", "HEAT_PRESS", "SEWING"] as const;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  const [users, staffRoles] = await Promise.all([
    prisma.user.findMany({
      include: {
        staffRoles: { include: { staffRole: true } },
        customerProfile: true,
      },
      orderBy: { userId: "asc" },
    }),
    prisma.staffRole.findMany({ orderBy: { roleName: "asc" } }),
  ]);

  return Response.json(
    JSON.parse(
      JSON.stringify({
        users: users.map((u) => ({
          userId: u.userId,
          name: u.name,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          createdAt: u.createdAt,
          productionRoles: u.staffRoles.map((r) => r.staffRole.roleName),
          customerProfile: u.customerProfile,
        })),
        productionRoles: staffRoles.map((r) => r.roleName),
      })
    )
  );
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").toLowerCase().trim();
    const password = String(body.password ?? "");
    const role = ["ADMIN", "MANAGER", "STAFF", "CUSTOMER"].includes(body.role)
      ? body.role
      : null;

    if (!name || !email || !password || !role) {
      return badRequest("Name, email, password, and role are required.");
    }
    if (password.length < 6) return badRequest("Password must be at least 6 characters.");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return badRequest("Email is already registered.");

    const productionRoles: string[] = Array.isArray(body.productionRoles)
      ? body.productionRoles.filter((r: string) =>
          PRODUCTION_ROLES.includes(r as (typeof PRODUCTION_ROLES)[number])
        )
      : [];

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        isActive: body.isActive !== false,
        ...(role === "STAFF" && productionRoles.length
          ? {
              staffRoles: {
                create: await Promise.all(
                  productionRoles.map(async (roleName) => {
                    const staffRole = await prisma.staffRole.upsert({
                      where: { roleName: roleName as never },
                      update: {},
                      create: { roleName: roleName as never },
                    });
                    return { staffRoleId: staffRole.staffRoleId };
                  })
                ),
              },
            }
          : {}),
        ...(role === "CUSTOMER"
          ? {
              customerProfile: {
                create: {
                  phone: body.phone ? String(body.phone).trim() : null,
                  address: body.address ? String(body.address).trim() : null,
                },
              },
            }
          : {}),
      },
    });

    return Response.json({ userId: created.userId }, { status: 201 });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Could not create account.");
  }
}
