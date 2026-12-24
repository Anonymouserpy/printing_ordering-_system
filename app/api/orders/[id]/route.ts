import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";
import {
  buildOrderItems,
  getOrder,
  orderInclude,
  serialize,
} from "@/app/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) return badRequest("Invalid order id.");

  const order = await getOrder(orderId);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });

  if (user.role === "CUSTOMER" && order.customer.userId !== user.id) {
    return forbidden();
  }

  return Response.json({ order: serialize(order) });
}

export async function PATCH(request: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "MANAGER") return forbidden();

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) return badRequest("Invalid order id.");

  try {
    const existing = await prisma.order.findUnique({
      where: { orderId },
      include: { items: true },
    });
    if (!existing) {
      return Response.json({ error: "Order not found." }, { status: 404 });
    }
    if (existing.status === "FINISHED" || existing.status === "CANCELLED") {
      return badRequest("Finished or cancelled orders cannot be modified.");
    }

    const body = await request.json();
    const data: {
      notes?: string | null;
      deliveryType?: "PICKUP" | "DELIVERY";
      deliveryAddress?: string | null;
      totalAmount?: number;
    } = {};

    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).trim() : null;
    }
    if (body.deliveryType !== undefined) {
      data.deliveryType = body.deliveryType === "DELIVERY" ? "DELIVERY" : "PICKUP";
    }
    const nextDeliveryType = data.deliveryType ?? existing.deliveryType;
    if (body.deliveryAddress !== undefined || body.deliveryType !== undefined) {
      const address =
        body.deliveryAddress !== undefined
          ? String(body.deliveryAddress ?? "").trim()
          : existing.deliveryAddress ?? "";
      if (nextDeliveryType === "DELIVERY" && !address) {
        return badRequest("Delivery address is required for delivery orders.");
      }
      data.deliveryAddress = nextDeliveryType === "DELIVERY" ? address : null;
    }

    let nextItems: Awaited<ReturnType<typeof buildOrderItems>> | null = null;
    if (Array.isArray(body.items)) {
      nextItems = await buildOrderItems(body.items);
      data.totalAmount = nextItems.reduce((sum, item) => sum + item.subtotal, 0);
    }

    const order = await prisma.$transaction(
      async (tx) => {
        if (nextItems) {
          await tx.orderItem.deleteMany({ where: { orderId } });
          await tx.orderItem.createMany({
            data: nextItems.map((item) => ({ ...item, orderId })),
          });
        }
        return tx.order.update({
          where: { orderId },
          data,
          include: orderInclude,
        });
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return Response.json({ order: serialize(order) });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Could not update order.");
  }
}
