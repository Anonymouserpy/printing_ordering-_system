"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getSession, getStaffRoles } from "@/lib/auth";
import {
  NEXT_STATUS,
  QUANTITY_STATUSES,
  REQUIRED_ROLE,
  canHandleStage,
  findJerseyInfo,
  formatNamingSizingSummary,
  formatSewerAssignmentSummary,
  getStageState,
  normalizeNamingSizingData,
  normalizeSewerAssignment,
  parseNamingSizingData,
  parseSewerAssignment,
  validateNamingSizingData,
  validateSewerAssignment,
} from "@/lib/workflow";
import type {
  ActionResult,
  DeliveryType,
  FabricRecord,
  HistoryRecord,
  OrderRecord,
  OrderStatus,
  ProductRecord,
  ProductionRole,
  SystemRole,
} from "@/lib/types";
import type { NewOrderInput } from "@/app/actions/customer-orders";
import type { NamingSizingData, SewerAssignmentEntry } from "@/lib/workflow";

type StaffSession = {
  userId: number;
  name: string;
  role: SystemRole;
};

async function requireStaffAction(): Promise<{
  session: StaffSession;
  roles: ProductionRole[];
} | null> {
  const session = await getSession();
  if (!session) return null;
  if (session.role !== "STAFF" && session.role !== "ADMIN") return null;
  const roles = await getStaffRoles(session.userId, session.role);
  return { session, roles };
}

function revalidateStaff() {
  revalidatePath("/staff/ordered-items");
  revalidatePath("/staff/accepted-orders");
  revalidatePath("/customer/orders");
  revalidatePath("/admin");
  revalidatePath("/admin/ordered-items");
}

/**
 * Admin or manager staff creates an order for a customer by name.
 * The order has no customer account, so customer_id is NULL.
 */
export async function createOrderForCustomer(
  input: NewOrderInput & { customerName: string }
): Promise<ActionResult & { orderId?: number }> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const canCreate =
    staff.session.role === "ADMIN" || staff.roles.includes("MANAGER");
  if (!canCreate) {
    return { error: "Only admins and managers can add an order." };
  }

  const customerName = input.customerName.trim();
  if (!customerName) {
    return { error: "Enter the name of who ordered." };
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
      (NULL, ${staff.session.userId}, ${customerName},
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
      (${orderId}, 'APPROVED'::"OrderStatus", ${staff.session.userId}, NULL,
       ${`Order created by ${staff.session.name}`})
  `;

  const designUrl = input.designUrl?.trim();
  if (designUrl) {
    await sql`
      INSERT INTO order_status_history
        (order_id, status, changed_by_id, role_used, remarks)
      VALUES
        (${orderId}, 'APPROVED'::"OrderStatus", ${staff.session.userId}, NULL,
         ${`Customer provided design: ${designUrl}`})
    `;
  }

  revalidateStaff();
  revalidatePath("/admin/ordered-items");
  return { success: true, orderId };
}

/** Accept an order from the Ordered Items page. */
export async function acceptOrder(orderId: number): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const { session, roles } = staff;

  const rows = (await sql`
    SELECT order_id, status::text AS status,
           required_role::text AS required_role
    FROM orders
    WHERE order_id = ${orderId}
      AND stage_ready = TRUE
      AND accepted_by_id IS NULL
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    required_role: ProductionRole | null;
  }[];

  if (!rows[0]) {
    revalidatePath("/staff/ordered-items");
    revalidatePath("/customer/orders");
    return { error: "This order is no longer available." };
  }

  const current = rows[0];
  // Only staff with the role that the order needs can accept it.
  // Orders with no required role (e.g. PACKAGING, DELIVERY) can be accepted
  // by any staff member.
  const requiredRoleForAccept =
    current.required_role ?? REQUIRED_ROLE[current.status];
  if (!canHandleStage(roles, current.status, requiredRoleForAccept)) {
    const roleText =
      current.status === "SEWING" && requiredRoleForAccept === "SEWING"
        ? "SEWING or MANAGER"
        : requiredRoleForAccept;
    return {
      error: `Only staff with the ${roleText} role can accept this order.`,
    };
  }

  // Every APPROVED order goes to Mock Up, even when the customer sent a design.
  // An order that came back to Ordered Items (later stage or Remake Mock Up)
  // keeps its current status and role.
  const nextStatus: OrderStatus =
    current.status === "APPROVED" ? "MOCK_UP" : current.status;
  const requiredRole = REQUIRED_ROLE[nextStatus];
  const roleUsed: ProductionRole =
    current.status === "SEWING" && roles.includes("MANAGER")
      ? "MANAGER"
      : (requiredRoleForAccept ??
        (roles.includes("MANAGER") ? "MANAGER" : (roles[0] ?? "MANAGER")));

  const updated = await sql`
    UPDATE orders
    SET accepted_by_id = ${session.userId},
        accepted_by_role = ${roleUsed}::"ProductionRole",
        is_started = FALSE,
        stage_ready = FALSE,
        status = ${nextStatus}::"OrderStatus",
        required_role = ${requiredRole}::"ProductionRole",
        updated_at = NOW()
    WHERE order_id = ${orderId}
      AND stage_ready = TRUE
      AND accepted_by_id IS NULL
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
    RETURNING order_id
  `;

  if (!updated[0]) {
    revalidatePath("/staff/ordered-items");
    return { error: "This order was accepted by another staff member." };
  }

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${nextStatus}::"OrderStatus", ${session.userId},
       ${roleUsed}::"ProductionRole",
       ${`Accepted by ${session.name} (${roleUsed})`})
  `;

  revalidatePath("/staff/ordered-items");
  revalidatePath("/staff/accepted-orders");
  revalidatePath("/customer/orders");
  return { success: true };
}

/** Reject an order from the Ordered Items page. */
export async function rejectOrder(
  orderId: number,
  reason: string
): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const { session, roles } = staff;

  const rows = (await sql`
    SELECT order_id, status::text AS status,
           required_role::text AS required_role
    FROM orders
    WHERE order_id = ${orderId}
      AND stage_ready = TRUE
      AND accepted_by_id IS NULL
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    required_role: ProductionRole | null;
  }[];

  if (!rows[0]) {
    revalidatePath("/staff/ordered-items");
    revalidatePath("/customer/orders");
    return { error: "This order is no longer available." };
  }

  // Only staff with the role that the order needs can reject it.
  const requiredRoleForReject =
    rows[0].required_role ?? REQUIRED_ROLE[rows[0].status];
  if (!canHandleStage(roles, rows[0].status, requiredRoleForReject)) {
    const roleText =
      rows[0].status === "SEWING" && requiredRoleForReject === "SEWING"
        ? "SEWING or MANAGER"
        : requiredRoleForReject;
    return {
      error: `Only staff with the ${roleText} role can reject this order.`,
    };
  }

  const roleUsed: ProductionRole =
    rows[0].status === "SEWING" && roles.includes("MANAGER")
      ? "MANAGER"
      : (requiredRoleForReject ??
        (roles.includes("MANAGER") ? "MANAGER" : (roles[0] ?? "MANAGER")));
  const text = reason.trim() || "No reason given";

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${rows[0].status}::"OrderStatus", ${session.userId},
       ${roleUsed}::"ProductionRole",
       ${`Rejected by ${session.name} (${roleUsed}): ${text}`})
  `;

  revalidatePath("/staff/ordered-items");
  revalidatePath("/customer/orders");
  return { success: true };
}

/** Start working on an accepted order. */
export async function startOrder(orderId: number): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const rows = (await sql`
    UPDATE orders
    SET is_started = TRUE, updated_at = NOW()
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
    RETURNING order_id, status::text AS status,
              accepted_by_role::text AS accepted_by_role
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
  }[];
  if (!rows[0]) {
    return { error: "Order not found or not accepted by you." };
  }

  const order = rows[0];
  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${order.status}::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole",
       ${`Started ${order.status} by ${staff.session.name}; order is under process`})
  `;

  revalidateStaff();
  return { success: true };
}

/** Upload a stage image URL and note into the order history. */
export async function uploadStageImage(
  orderId: number,
  imageUrl: string,
  note: string
): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const url = imageUrl.trim();
  if (!url) return { error: "Image is required." };

  const rows = (await sql`
    SELECT order_id, status::text AS status, accepted_by_role::text AS accepted_by_role,
           is_started
    FROM orders
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
    is_started: boolean;
  }[];

  const order = rows[0];
  if (!order) {
    return { error: "Order not found or not accepted by you." };
  }
  if (QUANTITY_STATUSES.includes(order.status)) {
    const label =
      order.status === "MASS_PRINTING"
        ? "Mass printing"
        : order.status === "HEAT_PRESSING"
          ? "Heat pressing"
          : "Cutting";
    return { error: `${label} uses quantity, not an image.` };
  }
  if (order.status === "NAMING_SIZING") {
    return { error: "Naming & sizing uses the size and roster form, not an image." };
  }
  if (order.status === "SEWING") {
    return { error: "Sewing uses the Assign Sewer form, not an image." };
  }
  if (!order.is_started) {
    return { error: "Click Start before uploading an image." };
  }

  const remarks = `Uploaded ${order.status}: ${url} | ${note.trim()}`;

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${order.status}::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole", ${remarks})
  `;
  await sql`UPDATE orders SET updated_at = NOW() WHERE order_id = ${orderId}`;

  revalidateStaff();
  return { success: true };
}

/** Save naming & sizing details for customer review. */
export async function submitNamingSizing(
  orderId: number,
  input: NamingSizingData
): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const rows = (await sql`
    SELECT order_id, status::text AS status, accepted_by_role::text AS accepted_by_role,
           is_started, notes
    FROM orders
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
    is_started: boolean;
    notes: string | null;
  }[];

  const order = rows[0];
  if (!order) {
    return { error: "Order not found or not accepted by you." };
  }
  if (order.status !== "NAMING_SIZING") {
    return { error: "This order is not in Naming & Sizing status." };
  }
  if (!order.is_started) {
    return { error: "Click Start before entering the details." };
  }

  const { orderedQty, isJersey } = findJerseyInfo(order.notes);
  const data = normalizeNamingSizingData(input);

  const validationError = validateNamingSizingData(data, orderedQty, isJersey);
  if (validationError) return { error: validationError };

  const summary = formatNamingSizingSummary(data);
  const payload = JSON.stringify({
    sizes: data.sizes,
    pieces: data.pieces,
    ...(data.notes ? { notes: data.notes } : {}),
  });
  const remarks = `Uploaded NAMING_SIZING: details | ${summary} | NAMING_SIZING_JSON: ${payload}`;

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, 'NAMING_SIZING'::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole", ${remarks})
  `;
  await sql`UPDATE orders SET updated_at = NOW() WHERE order_id = ${orderId}`;

  revalidateStaff();
  return { success: true };
}

/** Save the sewer assignment for a SEWING order. */
export async function assignSewers(
  orderId: number,
  sewers: SewerAssignmentEntry[]
): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const rows = (await sql`
    SELECT order_id, status::text AS status,
           accepted_by_role::text AS accepted_by_role, is_started, notes
    FROM orders
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
    is_started: boolean;
    notes: string | null;
  }[];

  const order = rows[0];
  if (!order) {
    return { error: "Order not found or not accepted by you." };
  }
  if (order.status !== "SEWING") {
    return { error: "This order is not in Sewing status." };
  }

  const { orderedQty } = findJerseyInfo(order.notes);
  const data = normalizeSewerAssignment({ sewers });
  const validationError = validateSewerAssignment(data, orderedQty);
  if (validationError) return { error: validationError };

  const summary = formatSewerAssignmentSummary(data);
  const payload = JSON.stringify({ sewers: data.sewers });
  const remarks = `Assigned sewers: ${summary} | total: ${data.total} pcs | SEWER_ASSIGNMENT_JSON: ${payload}`;

  // Sewing starts when sewers are first assigned. Record that start time.
  if (!order.is_started) {
    await sql`
      INSERT INTO order_status_history
        (order_id, status, changed_by_id, role_used, remarks)
      VALUES
        (${orderId}, 'SEWING'::"OrderStatus", ${staff.session.userId},
         ${order.accepted_by_role}::"ProductionRole",
         ${`Started SEWING by ${staff.session.name}; order is under process`})
    `;
  }

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, 'SEWING'::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole", ${remarks})
  `;
  await sql`
    UPDATE orders
    SET is_started = TRUE, updated_at = NOW()
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
  `;

  revalidateStaff();
  return { success: true };
}

/** Finish the current stage and move the order to the next status. */
export async function doneStage(
  orderId: number,
  quantity?: number,
  amountPaid?: number
): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const rows = (await sql`
    SELECT order_id, status::text AS status,
           accepted_by_role::text AS accepted_by_role,
           delivery_type::text AS delivery_type,
           total_amount,
           notes
    FROM orders
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status <> 'FINISHED'::"OrderStatus"
      AND status <> 'CANCELLED'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
    delivery_type: string;
    total_amount: number;
    notes: string | null;
  }[];

  const order = rows[0];
  if (!order) {
    return { error: "Order not found or not accepted by you." };
  }

  const nextStatus = NEXT_STATUS[order.status];
  if (!nextStatus) {
    return { error: "This order is already finished." };
  }

  // Customer-review-required stages cannot advance until the customer has
  // approved the latest submission. Uploading an image never counts as
  // approval, so a pending or rejected submission blocks completion.
  const reviewRequiredStages: OrderStatus[] = [
    "MOCK_UP",
    "TEST_PRINTING",
    "NAMING_SIZING",
  ];
  if (reviewRequiredStages.includes(order.status)) {
    const historyRows = (await sql`
      SELECT history_id, order_id, status::text AS status, changed_by_id,
             role_used::text AS role_used, remarks, changed_at
      FROM order_status_history
      WHERE order_id = ${orderId}
      ORDER BY history_id ASC
    `) as unknown as HistoryRecord[];
    const stage = getStageState(historyRows, order.status);
    if (!stage.approved) {
      return {
        error:
          "The customer must approve this stage before it can be completed.",
      };
    }
  }

  if (order.status === "NAMING_SIZING") {
    const historyRows = (await sql`
      SELECT remarks
      FROM order_status_history
      WHERE order_id = ${orderId}
        AND status = 'NAMING_SIZING'::"OrderStatus"
      ORDER BY history_id ASC
    `) as unknown as { remarks: string | null }[];
    let saved: NamingSizingData | null = null;
    for (const row of historyRows) {
      const parsed = parseNamingSizingData(row.remarks);
      if (parsed) saved = parsed;
    }
    if (saved) {
      const { orderedQty, isJersey } = findJerseyInfo(order.notes);
      const validationError = validateNamingSizingData(
        saved,
        orderedQty,
        isJersey
      );
      if (validationError) return { error: validationError };
    }
  }

  if (order.status === "SEWING") {
    const historyRows = (await sql`
      SELECT remarks
      FROM order_status_history
      WHERE order_id = ${orderId}
        AND status = 'SEWING'::"OrderStatus"
      ORDER BY history_id ASC
    `) as unknown as { remarks: string | null }[];
    let savedSewers: ReturnType<typeof parseSewerAssignment> = null;
    for (const row of historyRows) {
      const parsed = parseSewerAssignment(row.remarks);
      if (parsed) savedSewers = parsed;
    }
    if (!savedSewers) {
      return { error: "Assign sewers before clicking Done." };
    }
    const { orderedQty } = findJerseyInfo(order.notes);
    const validationError = validateSewerAssignment(savedSewers, orderedQty);
    if (validationError) return { error: validationError };
  }

  let remarks: string;
  if (QUANTITY_STATUSES.includes(order.status)) {
    const qty = Number(quantity);
    const label =
      order.status === "MASS_PRINTING"
        ? "Mass printing"
        : order.status === "HEAT_PRESSING"
          ? "Heat pressing"
          : "Cutting";
    if (!Number.isFinite(qty) || qty <= 0) {
      return { error: `${label} quantity must be greater than 0.` };
    }
    const { orderedQty } = findJerseyInfo(order.notes);
    if (qty !== orderedQty) {
      return {
        error: `${label} quantity must match the ordered quantity (${orderedQty}).`,
      };
    }
    remarks = `${label} quantity: ${qty} by ${staff.session.name}; customer notified; sent to ${nextStatus}`;
  } else if (order.status === "PACKAGING") {
    remarks = `Packed by ${staff.session.name}`;
  } else if (order.status === "DELIVERY") {
    remarks =
      order.delivery_type === "DELIVERY"
        ? `Delivered by ${staff.session.name}`
        : `Picked up by ${staff.session.name}`;
  } else {
    remarks = `Completed ${order.status} by ${staff.session.name}; ready for ${nextStatus}`;
  }

  if (order.status === "DELIVERY" && amountPaid != null) {
    const paid = Number(amountPaid);
    if (Number.isFinite(paid) && paid >= 0) {
      const total = Number(order.total_amount);
      const change = paid - total;
      remarks += `; amount paid: ${paid.toFixed(2)}`;
      if (change > 0) remarks += `; change: ${change.toFixed(2)}`;
    }
  }

  const nextRole = REQUIRED_ROLE[nextStatus];
  const nextStageReady = nextStatus !== "FINISHED";

  if (order.status === "DELIVERY" && amountPaid != null) {
    const paid = Number(amountPaid);
    if (Number.isFinite(paid) && paid >= 0) {
      const total = Number(order.total_amount);
      await sql`
        UPDATE orders
        SET payment_status = ${paid >= total ? "PAID" : "UNPAID"},
            updated_at = NOW()
        WHERE order_id = ${orderId}
      `;
    }
  }

  await sql`
    UPDATE orders
    SET status = ${nextStatus}::"OrderStatus",
        required_role = ${nextRole}::"ProductionRole",
        accepted_by_id = CASE
          WHEN ${nextStatus}::"OrderStatus" = 'FINISHED'::"OrderStatus"
            THEN accepted_by_id
          ELSE NULL
        END,
        accepted_by_role = CASE
          WHEN ${nextStatus}::"OrderStatus" = 'FINISHED'::"OrderStatus"
            THEN accepted_by_role
          ELSE NULL
        END,
        is_started = FALSE,
        stage_ready = ${nextStageReady},
        updated_at = NOW()
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
  `;

  // Save the done time under the process that was finished (order.status),
  // not under the next status.
  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, ${order.status}::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole", ${remarks})
  `;

  revalidateStaff();
  return { success: true };
}

/** Mark an accepted DELIVERY order as delivered or picked up. */
export async function markDelivered(
  orderId: number,
  amountPaid?: number
): Promise<ActionResult> {
  return doneStage(orderId, undefined, amountPaid);
}

/** Move a rejected TEST_PRINTING order back to MOCK_UP. */
export async function remakeMockUp(orderId: number): Promise<ActionResult> {
  const staff = await requireStaffAction();
  if (!staff) return { error: "Not authorized." };

  const rows = (await sql`
    SELECT order_id, status::text AS status, accepted_by_role::text AS accepted_by_role
    FROM orders
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
      AND status = 'TEST_PRINTING'::"OrderStatus"
  `) as unknown as {
    order_id: number;
    status: OrderStatus;
    accepted_by_role: ProductionRole | null;
  }[];

  const order = rows[0];
  if (!order) {
    return { error: "Only rejected TEST_PRINTING orders can be remade." };
  }

  const latest = (await sql`
    SELECT remarks
    FROM order_status_history
    WHERE order_id = ${orderId}
      AND status = 'TEST_PRINTING'::"OrderStatus"
    ORDER BY history_id DESC
    LIMIT 1
  `) as unknown as { remarks: string | null }[];
  if (!(latest[0]?.remarks ?? "").startsWith("Customer rejected")) {
    return { error: "The customer has not rejected this test print." };
  }

  await sql`
    UPDATE orders
    SET status = 'MOCK_UP'::"OrderStatus",
        required_role = 'DESIGNER'::"ProductionRole",
        accepted_by_id = NULL,
        accepted_by_role = NULL,
        is_started = FALSE,
        stage_ready = TRUE,
        updated_at = NOW()
    WHERE order_id = ${orderId}
      AND accepted_by_id = ${staff.session.userId}
  `;

  await sql`
    INSERT INTO order_status_history
      (order_id, status, changed_by_id, role_used, remarks)
    VALUES
      (${orderId}, 'MOCK_UP'::"OrderStatus", ${staff.session.userId},
       ${order.accepted_by_role}::"ProductionRole",
       ${`Remake mock up requested by ${staff.session.name}`})
  `;

  revalidateStaff();
  return { success: true };
}

/** Used by tests and UI helpers to read the current stage state on the server. */
export async function getStageStateForOrder(
  orderId: number
): Promise<{ state: ReturnType<typeof getStageState> | null }> {
  const session = await getSession();
  if (!session) return { state: null };

  const orders = (await sql`
    SELECT order_id, status::text AS status
    FROM orders
    WHERE order_id = ${orderId}
  `) as unknown as OrderRecord[];
  if (!orders[0]) return { state: null };

  const history = (await sql`
    SELECT history_id, order_id, status::text AS status, changed_by_id,
           role_used::text AS role_used, remarks, changed_at
    FROM order_status_history
    WHERE order_id = ${orderId}
    ORDER BY history_id ASC
  `) as unknown as HistoryRecord[];

  return {
    state: getStageState(history, orders[0].status as OrderStatus),
  };
}
