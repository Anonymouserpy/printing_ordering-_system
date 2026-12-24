import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";
import {
  buildOrderItems,
  listOrdersForUser,
  orderInclude,
  serialize,
} from "@/app/lib/orders";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const orders = await listOrdersForUser(user);
  return Response.json({ orders: serialize(orders) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  if (user.role !== "CUSTOMER" && user.role !== "MANAGER") {
    return forbidden();
  }

  try {
    const body = await request.json();

    let customerId: number;
    if (user.role === "CUSTOMER") {
      let profile = await prisma.customerProfile.findUnique({
        where: { userId: user.id },
      });
      if (!profile) {
        profile = await prisma.customerProfile.create({ data: { userId: user.id } });
      }
      customerId = profile.customerId;
    } else {
      customerId = Number(body.customerId);
      if (!Number.isFinite(customerId)) {
        return badRequest("Please select a customer.");
      }
      const profile = await prisma.customerProfile.findUnique({
        where: { customerId },
      });
      if (!profile) return badRequest("Selected customer was not found.");
    }

    const items = await buildOrderItems(body.items);
    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

    const deliveryType = body.deliveryType === "DELIVERY" ? "DELIVERY" : "PICKUP";
    const deliveryAddress =
      deliveryType === "DELIVERY" ? String(body.deliveryAddress ?? "").trim() : null;
    if (deliveryType === "DELIVERY" && !deliveryAddress) {
      return badRequest("Delivery address is required for delivery orders.");
    }

    const order = await prisma.order.create({
      data: {
        customerId,
        createdById: user.id,
        status: "PENDING_APPROVAL",
        approvalStage: 0,
        totalAmount,
        deliveryType,
        deliveryAddress,
        notes: body.notes ? String(body.notes).trim() : null,
        items: { create: items },
        statusHistory: {
          create: {
            status: "PENDING_APPROVAL",
            changedById: user.id,
            remarks: "Order created",
          },
        },
      },
      include: orderInclude,
    });

    return Response.json({ order: serialize(order) }, { status: 201 });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Could not create order.");
  }
}
