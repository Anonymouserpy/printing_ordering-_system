import { prisma } from "@/app/lib/db";

export async function GET() {
  try {
    const rows = await prisma.$queryRaw<{ now: Date }[]>`SELECT NOW() AS now`;
    const [users, products, orders] = await Promise.all([
      prisma.user.count(),
      prisma.product.count(),
      prisma.order.count(),
    ]);

    return Response.json({
      status: "ok",
      database: "connected",
      serverTime: rows[0]?.now ?? null,
      counts: { users, products, orders },
    });
  } catch (error) {
    return Response.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
