import { prisma } from "@/app/lib/db";
import {
  badRequest,
  forbidden,
  getSessionUser,
  unauthorized,
} from "@/app/lib/session";
import { orderInclude, serialize } from "@/app/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) return badRequest("Invalid order id.");

  try {
    const body = await request.json();
    const stage = body.stage === "FINAL" ? "FINAL" : "FIRST";
    const decision = body.decision === "REJECT" ? "REJECTED" : "APPROVED";
    const remarks = body.remarks ? String(body.remarks).trim() : null;

    if (stage === "FIRST" && !["ADMIN", "MANAGER"].includes(user.role)) {
      return forbidden();
    }
    if (stage === "FINAL" && user.role !== "MANAGER") {
      return forbidden();
    }

    const order = await prisma.order.findUnique({ where: { orderId } });
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });

    if (stage === "FIRST" && order.status !== "PENDING_APPROVAL") {
      return badRequest("This order is not waiting for first approval.");
    }
    if (stage === "FINAL" && order.status !== "AWAITING_FINAL_APPROVAL") {
      return badRequest("This order is not waiting for final approval.");
    }

    let nextStatus: "AWAITING_FINAL_APPROVAL" | "APPROVED" | "CANCELLED";
    let nextStage: number;
    let historyRemarks: string;

    if (decision === "REJECTED") {
      nextStatus = "CANCELLED";
      nextStage = order.approvalStage;
      historyRemarks = `${stage === "FINAL" ? "Final" : "First"} approval rejected${remarks ? `: ${remarks}` : ""}`;
    } else if (stage === "FIRST") {
      nextStatus = "AWAITING_FINAL_APPROVAL";
      nextStage = 1;
      historyRemarks = "First approval granted";
    } else {
      nextStatus = "APPROVED";
      nextStage = 2;
      historyRemarks = "Final approval granted";
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        await tx.orderApproval.create({
          data: {
            orderId,
            approvedById: user.id,
            role: user.role,
            approvalType: stage,
            decision,
            remarks,
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            status: nextStatus,
            changedById: user.id,
            remarks: remarks ? `${historyRemarks} (${remarks})` : historyRemarks,
          },
        });
        return tx.order.update({
          where: { orderId },
          data: { status: nextStatus, approvalStage: nextStage },
          include: orderInclude,
        });
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return Response.json({ order: serialize(updated) });
  } catch (error) {
    return badRequest(error instanceof Error ? error.message : "Approval failed.");
  }
}
