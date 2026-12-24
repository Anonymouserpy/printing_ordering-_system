import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";
import { orderInclude, serialize } from "@/app/lib/orders";
import { saveImage } from "@/app/lib/uploads";

type Ctx = { params: Promise<{ id: string }> };

const NEXT_STATUS: Record<string, string> = {
  MASS_PRINTING: "HEAT_PRESSING",
  HEAT_PRESSING: "CUTTING",
  CUTTING: "SEWING",
  SEWING: "PACKAGING",
};

const REQUIRED_ROLE: Record<string, "PRINTING" | "HEAT_PRESS" | "CUTTING" | "SEWING"> = {
  MASS_PRINTING: "PRINTING",
  HEAT_PRESSING: "HEAT_PRESS",
  CUTTING: "CUTTING",
  SEWING: "SEWING",
};

export async function POST(request: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) return badRequest("Invalid order id.");

  try {
    const body = await request.json();
    const action = String(body.action ?? "");
    const order = await prisma.order.findUnique({
      where: { orderId },
      include: { items: true, customer: true },
    });
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });

    const isManager = user.role === "MANAGER";
    const isStaff = user.role === "STAFF";
    const hasRole = (role: string) => user.productionRoles.includes(role as never);
    const roleUsed = (role: "DESIGNER" | "PRINTING" | "HEAT_PRESS" | "CUTTING" | "SEWING") =>
      isStaff ? role : null;

    const write = async (
      data: {
        status?: string;
        reviewStage?: string | null;
        reviewStatus?: string | null;
        reviewComment?: string | null;
        mockupImageUrl?: string | null;
        testPrintImageUrl?: string | null;
        packed?: boolean;
        massPrintQty?: number | null;
      },
      history: {
        status: string;
        roleUsed?: "DESIGNER" | "PRINTING" | "HEAT_PRESS" | "CUTTING" | "SEWING" | null;
        remarks?: string;
      }
    ) => {
      console.log("Running transaction with 20s timeout");
      return prisma.$transaction(
        async (tx) => {
          await tx.orderStatusHistory.create({
            data: {
              orderId,
              status: history.status as never,
              changedById: user.id,
              roleUsed: history.roleUsed ?? null,
              remarks: history.remarks ?? null,
            },
          });
          return tx.order.update({
            where: { orderId },
            data: {
              ...data,
              status: data.status as never,
              ...(history.status === "FINISHED" && !order.deliveredAt
                ? { deliveredAt: new Date() }
                : {}),
            },
            include: orderInclude,
          });
        },
        { maxWait: 10000, timeout: 20000 }
      );
    };

    if (action === "accept" || action === "reject") {
      if (!isManager && !(isStaff && hasRole("DESIGNER"))) return forbidden();
      if (order.status !== "APPROVED") {
        return badRequest("Only approved orders waiting for acceptance can be accepted.");
      }

      if (action === "reject") {
        const updated = await write(
          { status: "CANCELLED" },
          {
            status: "CANCELLED",
            roleUsed: roleUsed("DESIGNER"),
            remarks: "Order rejected by production",
          }
        );
        return Response.json({ order: serialize(updated) });
      }

      const hasDesign = order.items.some((item) => Boolean(item.designImageUrl));
      const nextStatus = hasDesign ? "TEST_PRINTING" : "MOCK_UP";
      const updated = await write(
        { status: nextStatus },
        {
          status: nextStatus,
          roleUsed: roleUsed("DESIGNER"),
          remarks: hasDesign
            ? "Order accepted. Test print required."
            : "Order accepted. Mock up required.",
        }
      );
      return Response.json({ order: serialize(updated) });
    }

    if (action === "upload_mockup") {
      if (!isManager && !(isStaff && hasRole("DESIGNER"))) return forbidden();
      if (order.status !== "MOCK_UP") {
        return badRequest("Mock up can only be uploaded when the order is in Mock Up.");
      }
      const imageUrl = String(body.imageUrl ?? "").trim();
      if (!imageUrl) return badRequest("Please select a mockup image.");
      // Save the image file before the transaction starts.
      const savedImageUrl = await saveImage(imageUrl, "mockup");
      const updated = await write(
        {
          mockupImageUrl: savedImageUrl,
          reviewStage: "MOCKUP",
          reviewStatus: "PENDING",
          reviewComment: null,
        },
        {
          status: "MOCK_UP",
          roleUsed: roleUsed("DESIGNER"),
          remarks: "Mockup uploaded and sent for customer review",
        }
      );
      return Response.json({ order: serialize(updated) });
    }

    if (action === "upload_test_print") {
      if (!isManager && !(isStaff && (hasRole("DESIGNER") || hasRole("PRINTING")))) {
        return forbidden();
      }
      if (order.status !== "TEST_PRINTING") {
        return badRequest("Test print can only be uploaded during Test Printing.");
      }
      const imageUrl = String(body.imageUrl ?? "").trim();
      if (!imageUrl) return badRequest("Please select a test print image.");
      // Save the image file before the transaction starts.
      const savedImageUrl = await saveImage(imageUrl, "test-print");
      const updated = await write(
        {
          testPrintImageUrl: savedImageUrl,
          reviewStage: "TEST_PRINT",
          reviewStatus: "PENDING",
          reviewComment: null,
        },
        {
          status: "TEST_PRINTING",
          roleUsed: roleUsed(hasRole("PRINTING") ? "PRINTING" : "DESIGNER"),
          remarks: "Test print uploaded and sent for customer review",
        }
      );
      return Response.json({ order: serialize(updated) });
    }

    if (action === "review") {
      if (user.role !== "CUSTOMER" || order.customer.userId !== user.id) {
        return forbidden();
      }
      if (order.reviewStatus !== "PENDING" || !order.reviewStage) {
        return badRequest("There is no pending review for this order.");
      }
      const decision = body.decision === "APPROVE" ? "APPROVE" : "REJECT";
      const comment = String(body.comment ?? "").trim();
      if (decision === "REJECT" && !comment) {
        return badRequest("A comment is required when rejecting.");
      }

      if (order.reviewStage === "MOCKUP") {
        if (decision === "APPROVE") {
          const updated = await write(
            { status: "TEST_PRINTING", reviewStatus: "APPROVED", reviewComment: comment || null },
            {
              status: "TEST_PRINTING",
              remarks: comment ? `Mockup approved: ${comment}` : "Mockup approved",
            }
          );
          await prisma.order.update({
            where: { orderId },
            data: { reviewedAt: new Date() },
          });
          return Response.json({ order: serialize(updated) });
        }
        const updated = await write(
          { status: "MOCK_UP", reviewStatus: "REJECTED", reviewComment: comment },
          {
            status: "MOCK_UP",
            remarks: `Mockup rejected: ${comment}`,
          }
        );
        await prisma.order.update({
          where: { orderId },
          data: { reviewedAt: new Date() },
        });
        return Response.json({ order: serialize(updated) });
      }

      if (decision === "APPROVE") {
        const updated = await write(
          { status: "MASS_PRINTING", reviewStatus: "APPROVED", reviewComment: comment || null },
          {
            status: "MASS_PRINTING",
            remarks: comment ? `Test print approved: ${comment}` : "Test print approved",
          }
        );
        await prisma.order.update({
          where: { orderId },
          data: { reviewedAt: new Date() },
        });
        return Response.json({ order: serialize(updated) });
      }

      const updated = await write(
        { status: "MOCK_UP", reviewStatus: "REJECTED", reviewComment: comment },
        {
          status: "MOCK_UP",
          remarks: `Test print rejected: ${comment}. Remake mock up.`,
        }
      );
      await prisma.order.update({
        where: { orderId },
        data: { reviewedAt: new Date() },
      });
      return Response.json({ order: serialize(updated) });
    }

    if (action === "done") {
      if (!isManager && !isStaff) return forbidden();
      const required = REQUIRED_ROLE[order.status];
      if (!required) return badRequest("This order is not in an active production step.");
      if (!isManager && !hasRole(required)) {
        return forbidden();
      }
      const nextStatus = NEXT_STATUS[order.status];
      let massPrintQty: number | null | undefined;
      if (order.status === "MASS_PRINTING") {
        const qty = Number(body.quantity);
        if (!Number.isFinite(qty) || qty < 1) {
          return badRequest("Please enter the printed quantity.");
        }
        massPrintQty = Math.floor(qty);
      }
      const updated = await write(
        {
          status: nextStatus,
          ...(massPrintQty !== undefined ? { massPrintQty } : {}),
        },
        {
          status: nextStatus,
          roleUsed: required,
          remarks:
            order.status === "MASS_PRINTING"
              ? `Mass printing done. Quantity: ${massPrintQty}`
              : `${order.status} done`,
        }
      );
      return Response.json({ order: serialize(updated) });
    }

    if (action === "pack") {
      if (!isManager && !isStaff) return forbidden();
      if (order.status !== "PACKAGING" || order.packed) {
        return badRequest("This order is not waiting for packing.");
      }
      const isDelivery = order.deliveryType === "DELIVERY";
      const nextStatus = isDelivery ? "DELIVERY" : "PACKAGING";
      const updated = await write(
        { status: nextStatus, packed: true },
        {
          status: nextStatus,
          remarks: isDelivery
            ? "Order packed. Ready for delivery."
            : "Order packed. Waiting for customer pickup.",
        }
      );
      await prisma.order.update({
        where: { orderId },
        data: { packedAt: new Date() },
      });
      return Response.json({ order: serialize(updated) });
    }

    if (action === "deliver") {
      if (!isManager && !isStaff) return forbidden();
      if (order.status !== "DELIVERY") {
        return badRequest("This order is not in the delivery queue.");
      }
      const updated = await write(
        { status: "FINISHED" },
        { status: "FINISHED", remarks: "Order delivered" }
      );
      return Response.json({ order: serialize(updated) });
    }

    if (action === "pickup") {
      if (user.role !== "CUSTOMER" || order.customer.userId !== user.id) {
        return forbidden();
      }
      if (
        order.status !== "PACKAGING" ||
        !order.packed ||
        order.deliveryType !== "PICKUP"
      ) {
        return badRequest("This order is not ready for customer pickup.");
      }
      const updated = await write(
        { status: "FINISHED" },
        { status: "FINISHED", remarks: "Customer picked up order" }
      );
      return Response.json({ order: serialize(updated) });
    }

    return badRequest("Unknown production action.");
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Production action failed.");
  }
}
