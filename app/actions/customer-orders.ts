"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getSession, getStaffRoles } from "@/lib/auth";
import { QUANTITY_STATUSES, getStageState } from "@/lib/workflow";
import type {
  ActionResult,
  DeliveryType,
  FabricRecord,
  HistoryRecord,
  OrderStatus,
  ProductRecord,
} from "@/lib/types";

type CustomerSession = { userId: number; name: string };

async function requireCustomerAction(): Promise<CustomerSession | null> {
  const session = await getSession();
  if (!session || session.role !== "CUSTOMER") return null;
  return { userId: session.userId, name: session.name };
}

function revalidateAll() {
  revalidatePath("/customer");
  revalidatePath("/customer/orders");
  revalidatePath("/staff/ordered-items");
  revalidatePath("/staff/accepted-orders");
  revalidatePath("/admin");
  revalidatePath("/admin/ordered-items");
}

type ReviewActor = {
  userId: number;
  role: "CUSTOMER" | "ADMIN" | "MANAGER";
  systemRole: "CUSTOMER" | "ADMIN" | "STAFF";
};

async function getReviewActor(): Promise<ReviewActor | null> {
  const session = await getSession();
  if (!session) return null;
  if (session.role === "CUSTOMER") {
    return { userId: session.userId, role: "CUSTOMER", systemRole: "CUSTOMER" };
  }
  if (session.role === "ADMIN") {
    return { userId: session.userId, role: "ADMIN", systemRole: "ADMIN" };
  }
  if (session.role === "STAFF") {
    const roles = await getStaffRoles(session.userId, session.role);
    if (roles.includes("MANAGER")) {
      return { userId: session.userId, role: "MANAGER", systemRole: "STAFF" };
    }
  }
  return null;
}

/** Load the order and its history, when the actor may review it. */
async function getReviewableOrder(orderId: number, actor: ReviewActor) {
  const rows = (
    actor.role === "CUSTOMER"
      ? await sql`
          SELECT o.order_id, o.status::text AS status
          FROM orders o
          JOIN customer_profiles cp ON cp.customer_id = o.customer_id
          WHERE o.order_id = ${orderId}
            AND cp.user_id = ${actor.userId}
        `
      : await sql`
          SELECT o.order_id, o.status::text AS status
          FROM orders o
          WHERE o.order_id = ${orderId}
            AND o.customer_id IS NULL
            AND o.created_by_id = ${actor.userId}
        `
  ) as unknown as { order_id: number; status: OrderStatus }[];

  const order = rows[0];
  if (!order) return null;

  const history = (await sql`
    SELECT history_id, order_id, status::text AS status, changed_by_id,
           role_used::text AS role_used, remarks, changed_at
    FROM order_status_history
    WHERE order_id = ${orderId}
    ORDER BY history_id ASC
  `) as unknown as HistoryRecord[];

  return { order, stage: getStageState(history, order.status) };
}

/** Customer approves the current uploaded stage. */
export async function approveStage(orderId: number): Promise<ActionResult> {
  const actor = await getReviewActor();
  if (!actor) return { error: "Not authorized." };

  const data = await getReviewableOrder(orderId, actor);
  if (!data) return { error: "Order not found." };
  if (!data.stage.pendingReview) {
    return { error: "There is no uploaded image to review." };
  }

  const status = data.order.status;
  if (QUANTITY_STATUSES.includes(status)) {
    const label =
      status === "MASS_PRINTING"
        ? "Mass printing"
        : status === "HEAT_PRESSING"
          ? "Heat pressing"
          : "Cutting";
    return { error: `${label} does not need customer approval.` };
  }

  // When the customer approves the mock up, save its image URL as the
  // permanent design of the order inside the approval record.
  const approvalRemark =
    status === "MOCK_UP" && data.stage.latestUpload
      ? `Customer approved ${status}: ${data.stage.latestUpload.url}`
      : `Customer approved ${status}`;

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${status}::"OrderStatus", ${actor.userId}, NULL,
       ${approvalRemark})
  `;

  await sql`
    INSERT INTO order_approvals
      (order_id, approved_by_id, role, approval_type, decision, remarks)
    VALUES
      (${orderId}, ${actor.userId}, ${actor.systemRole}::"SystemRole",
       'final', 'approved', ${`Approved ${status}`})
    ON CONFLICT (order_id, approval_type)
    DO UPDATE SET
      approved_by_id = EXCLUDED.approved_by_id,
      role = EXCLUDED.role,
      decision = EXCLUDED.decision,
      remarks = EXCLUDED.remarks,
      approved_at = NOW()
  `;

  await sql`UPDATE orders SET updated_at = NOW() WHERE order_id = ${orderId}`;

  revalidateAll();
  return { success: true };
}

/** Customer rejects the current uploaded stage. A comment is required. */
export async function rejectStage(
  orderId: number,
  comment: string
): Promise<ActionResult> {
  const actor = await getReviewActor();
  if (!actor) return { error: "Not authorized." };

  const text = comment.trim();
  if (!text) {
    return { error: "A comment is required to reject." };
  }

  const data = await getReviewableOrder(orderId, actor);
  if (!data) return { error: "Order not found." };
  if (!data.stage.pendingReview) {
    return { error: "There is no uploaded image to review." };
  }

  const status = data.order.status;
  if (QUANTITY_STATUSES.includes(status)) {
    const label =
      status === "MASS_PRINTING"
        ? "Mass printing"
        : status === "HEAT_PRESSING"
          ? "Heat pressing"
          : "Cutting";
    return { error: `${label} does not need customer approval.` };
  }

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${status}::"OrderStatus", ${actor.userId}, NULL,
       ${`Customer rejected ${status}: ${text}`})
  `;

  await sql`
    INSERT INTO order_approvals
      (order_id, approved_by_id, role, approval_type, decision, remarks)
    VALUES
      (${orderId}, ${actor.userId}, ${actor.systemRole}::"SystemRole",
       'final', 'rejected', ${text})
    ON CONFLICT (order_id, approval_type)
    DO UPDATE SET
      approved_by_id = EXCLUDED.approved_by_id,
      role = EXCLUDED.role,
      decision = EXCLUDED.decision,
      remarks = EXCLUDED.remarks,
      approved_at = NOW()
  `;

  await sql`UPDATE orders SET updated_at = NOW() WHERE order_id = ${orderId}`;

  revalidateAll();
  return { success: true };
}

export type NewOrderInput = {
  productId: number;
  fabricId: number;
  quantity: number;
  notes: string;
  deliveryType: DeliveryType;
  deliveryAddress: string;
  designUrl?: string;
};

/** Customer creates a new order. It starts at APPROVED and waits for a MANAGER. */
export async function createOrder(
  input: NewOrderInput
): Promise<ActionResult & { orderId?: number }> {
  const session = await requireCustomerAction();
  if (!session) return { error: "Not authorized." };

  const profileRows = (await sql`
    SELECT customer_id FROM customer_profiles WHERE user_id = ${session.userId}
  `) as unknown as { customer_id: number }[];
  const profile = profileRows[0];
  if (!profile) {
    return { error: "Customer profile not found." };
  }

  const quantity = Math.floor(Number(input.quantity) || 0);
  if (quantity < 1) {
    return { error: "Quantity must be at least 1." };
  }

  const productRows = (await sql`
    SELECT product_id, product_name, category, base_price, description,
           is_active, created_at
    FROM products
    WHERE product_id = ${Number(input.productId)} AND is_active = TRUE
  `) as unknown as ProductRecord[];
  const product = productRows[0];
  if (!product) {
    return { error: "Selected product is not available." };
  }

  const fabricRows = (await sql`
    SELECT fabric_id, fabric_name, gsm, created_at
    FROM fabrics
    WHERE fabric_id = ${Number(input.fabricId)}
  `) as unknown as FabricRecord[];
  const fabric = fabricRows[0];
  if (!fabric) {
    return { error: "Choose a fabric." };
  }

  const price = Number(product.base_price);
  const total = price * quantity;
  const lines = [
    `${quantity}x ${product.product_name} (${product.category}) - PHP ${total.toFixed(
      2
    )} · Fabric: ${fabric.fabric_name}`,
  ];

  const deliveryType: DeliveryType =
    input.deliveryType === "DELIVERY" ? "DELIVERY" : "PICKUP";
  const address = input.deliveryAddress.trim();
  if (deliveryType === "DELIVERY" && !address) {
    return { error: "Location is required for delivery." };
  }

  const extraNotes = input.notes.trim();
  const notes = [
    "Items:",
    ...lines,
    extraNotes ? `\nNotes: ${extraNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const created = (await sql`
    INSERT INTO orders
      (customer_id, created_by_id, customer_name, status, required_role,
       stage_ready, accepted_by_id, accepted_by_role, is_started,
       total_amount, delivery_type, delivery_address, payment_status, notes)
    VALUES
      (${profile.customer_id}, ${session.userId}, ${session.name},
       'APPROVED'::"OrderStatus", 'MANAGER'::"ProductionRole",
       TRUE, NULL, NULL, FALSE,
       ${total}, ${deliveryType}::"DeliveryType",
       ${deliveryType === "DELIVERY" ? address : null},
       'UNPAID', ${notes})
    RETURNING order_id
  `) as unknown as { order_id: number }[];

  const orderId = created[0].order_id;

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, 'APPROVED'::"OrderStatus", ${session.userId}, NULL,
       'Order created')
  `;

  const designUrl = input.designUrl?.trim();
  if (designUrl) {
    await sql`
      INSERT INTO order_status_history
        (order_id, status, changed_by_id, role_used, remarks)
      VALUES
        (${orderId}, 'APPROVED'::"OrderStatus", ${session.userId}, NULL,
         ${`Customer provided design: ${designUrl}`})
    `;
  }

  revalidateAll();
  return { success: true, orderId };
}

/** Customer cancels their own eligible order. */
export async function cancelOrder(orderId: number): Promise<ActionResult> {
  const session = await requireCustomerAction();
  if (!session) return { error: "Not authorized." };

  const id = Math.floor(Number(orderId));
  if (!Number.isFinite(id) || id <= 0) {
    return { error: "Invalid order." };
  }

  const rows = (await sql`
    SELECT o.order_id, o.status::text AS status,
           o.accepted_by_id, o.is_started
    FROM orders o
    JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    WHERE o.order_id = ${id}
      AND cp.user_id = ${session.userId}
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_id: number | null;
    is_started: boolean;
  }[];

  const order = rows[0];
  if (!order) return { error: "Order not found." };
  if (order.status === "CANCELLED") {
    return { error: "This order is already cancelled." };
  }
  if (order.status === "FINISHED") {
    return { error: "This order is already finished." };
  }
  if (order.accepted_by_id !== null || order.is_started) {
    return {
      error:
        "This order is already in production and cannot be cancelled. Please contact the manager.",
    };
  }
  if (order.status !== "APPROVED") {
    return {
      error:
        "This order can no longer be cancelled. Please contact the manager.",
    };
  }

  const updated = (await sql`
    UPDATE orders
    SET status = 'CANCELLED'::"OrderStatus",
        accepted_by_id = NULL,
        accepted_by_role = NULL,
        is_started = FALSE,
        stage_ready = FALSE,
        updated_at = NOW()
    WHERE order_id = ${id}
      AND status = 'APPROVED'::"OrderStatus"
      AND accepted_by_id IS NULL
    RETURNING order_id
  `) as unknown as { order_id: number }[];

  if (!updated[0]) {
    return {
      error:
        "This order can no longer be cancelled. Please contact the manager.",
    };
  }

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${id}, 'CANCELLED'::"OrderStatus", ${session.userId}, NULL,
       ${`Cancelled by customer ${session.name} at ${new Date().toISOString()}`})
  `;

  revalidateAll();
  return { success: true };
}
