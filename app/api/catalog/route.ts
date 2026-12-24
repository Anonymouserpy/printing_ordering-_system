import { prisma } from "@/app/lib/db";
import { getSessionUser, unauthorized } from "@/app/lib/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const [products, fabrics, placements, customers, managers] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      include: { variants: { orderBy: { variantId: "asc" } } },
      orderBy: { productName: "asc" },
    }),
    prisma.fabric.findMany({ orderBy: [{ gsm: "asc" }, { fabricName: "asc" }] }),
    prisma.printPlacement.findMany({ orderBy: { placementName: "asc" } }),
    prisma.customerProfile.findMany({
      include: { user: { select: { userId: true, name: true, email: true } } },
      orderBy: { customerId: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "MANAGER", isActive: true },
      select: { userId: true, name: true, email: true },
      orderBy: { userId: "asc" },
    }),
  ]);

  return Response.json(
    JSON.parse(JSON.stringify({ products, fabrics, placements, customers, managers }))
  );
}
