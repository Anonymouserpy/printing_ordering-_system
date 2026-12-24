import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/db";
import { badRequest } from "@/app/lib/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").toLowerCase().trim();
    const password = String(body.password ?? "");
    const phone = String(body.phone ?? "").trim();
    const address = String(body.address ?? "").trim();

    if (!name || !email || !password) {
      return badRequest("Name, email, and password are required.");
    }
    if (password.length < 6) {
      return badRequest("Password must be at least 6 characters.");
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return badRequest("Email is already registered.");

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "CUSTOMER",
        customerProfile: {
          create: { phone: phone || null, address: address || null },
        },
      },
    });

    return Response.json({ userId: user.userId, email: user.email }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Registration failed." },
      { status: 500 }
    );
  }
}
