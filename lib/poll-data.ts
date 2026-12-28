import { sql } from "@/lib/db";
import {
  findApprovedMockUpUrl,
  findCustomerDesignUrl,
  findLatestUploadUrl,
  parseItemSummary,
} from "@/lib/staff-ui";
import { describeStaffUpdate, getStageState } from "@/lib/workflow";
import type {
  AdminOrderItem,
  ChatManager,
  CustomerNotification,
  CustomerPollOrder,
  HistoryRecord,
  MessageRecord,
  OrderRecord,
  OrderStatus,
  StaffAcceptedOrder,
  StaffOrderedItem,
} from "@/lib/types";

type CustomerOrderRow = {
  order_id: number;
  customer_name: string;
  status: OrderStatus;
  required_role: OrderRecord["required_role"];
  accepted_by_id: number | null;
  accepted_by_role: OrderRecord["accepted_by_role"];
  accepted_by_name: string | null;
  is_started: boolean;
  stage_ready: boolean;
  total_amount: string | number;
  delivery_type: OrderRecord["delivery_type"];
  notes: string | null;
  order_date: string | Date;
};

type HistoryRow = HistoryRecord & { remarks: string | null };

async function loadHistoryForOrders(
  orderIds: number[],
  withChangedByName = false
): Promise<Record<number, HistoryRecord[]>> {
  const grouped: Record<number, HistoryRecord[]> = {};
  if (orderIds.length === 0) return grouped;

  const rows = (
    withChangedByName
      ? await sql`
          SELECT h.history_id, h.order_id, h.status::text AS status,
                 h.changed_by_id, h.role_used::text AS role_used,
                 h.remarks, h.changed_at, u.name AS changed_by_name
          FROM order_status_history h
          LEFT JOIN users u ON u.user_id = h.changed_by_id
          WHERE h.order_id = ANY(${orderIds}::int[])
          ORDER BY h.history_id ASC
        `
      : await sql`
          SELECT history_id, order_id, status::text AS status,
                 changed_by_id, role_used::text AS role_used,
                 remarks, changed_at
          FROM order_status_history
          WHERE order_id = ANY(${orderIds}::int[])
          ORDER BY history_id ASC
        `
  ) as unknown as HistoryRow[];

  for (const row of rows) {
    if (!grouped[row.order_id]) grouped[row.order_id] = [];
    grouped[row.order_id].push(row);
  }
  return grouped;
}

/**
 * Customer's orders with the latest history data for polling.
 * Orders are returned newest first.
 */
export async function getCustomerOrdersPoll(
  userId: number
): Promise<CustomerPollOrder[]> {
  const profileRows = (await sql`
    SELECT customer_id FROM customer_profiles WHERE user_id = ${userId}
  `) as unknown as { customer_id: number }[];
  const customerId = profileRows[0]?.customer_id;
  if (!customerId) return [];

  const rows = (await sql`
    SELECT o.order_id,
           o.customer_name,
           o.status::text AS status,
           o.required_role::text AS required_role,
           o.accepted_by_id,
           o.accepted_by_role::text AS accepted_by_role,
           u.name AS accepted_by_name,
           o.is_started,
           o.stage_ready,
           o.total_amount,
           o.delivery_type::text AS delivery_type,
           o.notes,
           o.order_date
    FROM orders o
    LEFT JOIN users u ON u.user_id = o.accepted_by_id
    WHERE o.customer_id = ${customerId}
    ORDER BY o.order_date DESC, o.order_id DESC
  `) as unknown as CustomerOrderRow[];

  const orderIds = rows.map((row) => row.order_id);
  const histories = await loadHistoryForOrders(orderIds);

  return rows.map((row) => {
    const history = histories[row.order_id] ?? [];
    const stage = getStageState(history, row.status);
    // Keep the approved mock up as the order image. Later uploads do not
    // replace it.
    const imageUrl =
      findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history);
    return {
      ...row,
      image_url: imageUrl,
      latest_image_url: imageUrl,
      item_summary: parseItemSummary(row.notes),
      history,
      pending_review: stage.pendingReview,
      customer_approved: stage.approved,
      customer_rejected: stage.rejected,
      reject_comment: stage.rejectionComment,
    };
  });
}

/**
 * All orders for the admin view, with customer-style progress data.
 * Orders are returned newest first.
 */
export async function getAdminOrdersPoll(): Promise<CustomerPollOrder[]> {
  const rows = (await sql`
    SELECT o.order_id,
           o.created_by_id,
           o.customer_name,
           o.status::text AS status,
           o.required_role::text AS required_role,
           o.accepted_by_id,
           o.accepted_by_role::text AS accepted_by_role,
           u.name AS accepted_by_name,
           o.is_started,
           o.stage_ready,
           o.total_amount,
           o.delivery_type::text AS delivery_type,
           o.notes,
           o.order_date
    FROM orders o
    LEFT JOIN users u ON u.user_id = o.accepted_by_id
    ORDER BY o.order_date DESC, o.order_id DESC
  `) as unknown as (CustomerOrderRow & { created_by_id: number })[];

  const orderIds = rows.map((row) => row.order_id);
  const histories = await loadHistoryForOrders(orderIds);

  return rows.map((row) => {
    const history = histories[row.order_id] ?? [];
    const stage = getStageState(history, row.status);
    const imageUrl =
      findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history);
    return {
      ...row,
      created_by_id: row.created_by_id,
      image_url: imageUrl,
      latest_image_url: imageUrl,
      item_summary: parseItemSummary(row.notes),
      history,
      pending_review: stage.pendingReview,
      customer_approved: stage.approved,
      customer_rejected: stage.rejected,
      reject_comment: stage.rejectionComment,
    };
  });
}

/** All orders for the admin Ordered Items page, with history and images. */
export async function getAdminOrderedItemsPoll(): Promise<AdminOrderItem[]> {
  const orders = (await sql`
    SELECT o.*,
           o.status::text AS status,
           o.accepted_by_role::text AS accepted_by_role,
           o.required_role::text AS required_role,
           u.name AS accepted_by_name,
           cp.gmail AS customer_email,
           cp.address AS customer_address
    FROM orders o
    LEFT JOIN users u ON u.user_id = o.accepted_by_id
    LEFT JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    ORDER BY o.created_at DESC
  `) as unknown as OrderRecord[];

  const orderIds = orders.map((order) => order.order_id);
  const histories = await loadHistoryForOrders(orderIds);

  return orders.map((order) => {
    const history = histories[order.order_id] ?? [];
    return {
      ...order,
      design_url: findCustomerDesignUrl(history),
      latest_image_url:
        findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history),
      history,
    };
  });
}

/** Staff Ordered Items cards with latest image data. */
export async function getStaffOrderedItemsPoll(): Promise<StaffOrderedItem[]> {
  const orders = (await sql`
    SELECT o.*,
           o.status::text AS status,
           o.accepted_by_role::text AS accepted_by_role,
           o.required_role::text AS required_role,
           u.name AS accepted_by_name,
           cp.gmail AS customer_email,
           cp.address AS customer_address,
           cp.user_id AS customer_user_id
    FROM orders o
    LEFT JOIN users u ON u.user_id = o.accepted_by_id
    LEFT JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    WHERE o.status <> 'FINISHED'::"OrderStatus"
      AND o.status <> 'CANCELLED'::"OrderStatus"
      AND (o.stage_ready = TRUE OR o.accepted_by_id IS NOT NULL)
    ORDER BY o.updated_at DESC
  `) as unknown as OrderRecord[];

  const orderIds = orders.map((order) => order.order_id);
  const histories = await loadHistoryForOrders(orderIds);

  return orders.map((order) => {
    const history = histories[order.order_id] ?? [];
    return {
      ...order,
      design_url: findCustomerDesignUrl(history),
      latest_image_url:
        findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history),
    };
  });
}

/** Orders accepted by the logged-in staff, with stage flags and history. */
export async function getStaffAcceptedOrdersPoll(
  userId: number
): Promise<StaffAcceptedOrder[]> {
  const orders = (await sql`
    SELECT o.*,
           o.status::text AS status,
           o.accepted_by_role::text AS accepted_by_role,
           o.required_role::text AS required_role,
           cp.gmail AS customer_email,
           cp.address AS customer_address,
           cp.user_id AS customer_user_id
    FROM orders o
    LEFT JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    WHERE o.accepted_by_id = ${userId}
      AND o.status <> 'FINISHED'::"OrderStatus"
    ORDER BY o.updated_at DESC
  `) as unknown as OrderRecord[];

  const orderIds = orders.map((order) => order.order_id);
  const histories = await loadHistoryForOrders(orderIds, true);

  return orders.map((order) => {
    const history = histories[order.order_id] ?? [];
    const stage = getStageState(history, order.status);
    return {
      ...order,
      history,
      latest_image_url:
        findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history),
      pending_review: stage.pendingReview,
      customer_approved: stage.approved,
      customer_rejected: stage.rejected,
      reject_comment: stage.rejectionComment,
    };
  });
}

/** Messages between the logged-in user and another user. */
export async function getMessagesPoll(
  userId: number,
  otherUserId: number,
  orderId?: number | null
): Promise<MessageRecord[]> {
  if (!Number.isFinite(otherUserId) || otherUserId <= 0) return [];

  const rows = (
    orderId
      ? await sql`
          SELECT m.message_id, m.order_id, m.sender_id, m.receiver_id,
                 m.body, m.attachment_url, m.is_read, m.created_at,
                 u.name AS sender_name
          FROM messages m
          LEFT JOIN users u ON u.user_id = m.sender_id
          WHERE (
            (m.sender_id = ${userId} AND m.receiver_id = ${otherUserId})
            OR (m.sender_id = ${otherUserId} AND m.receiver_id = ${userId})
          )
          AND m.order_id = ${orderId}
          ORDER BY m.created_at ASC, m.message_id ASC
        `
      : await sql`
          SELECT m.message_id, m.order_id, m.sender_id, m.receiver_id,
                 m.body, m.attachment_url, m.is_read, m.created_at,
                 u.name AS sender_name
          FROM messages m
          LEFT JOIN users u ON u.user_id = m.sender_id
          WHERE (
            (m.sender_id = ${userId} AND m.receiver_id = ${otherUserId})
            OR (m.sender_id = ${otherUserId} AND m.receiver_id = ${userId})
          )
          ORDER BY m.created_at ASC, m.message_id ASC
        `
  ) as unknown as MessageRecord[];

  return rows;
}

/** All messages belonging to one order, oldest first. */
export async function getOrderMessagesPoll(
  orderId: number
): Promise<MessageRecord[]> {
  const rows = (await sql`
    SELECT m.message_id, m.order_id, m.sender_id, m.receiver_id,
           m.body, m.attachment_url, m.is_read, m.created_at,
           u.name AS sender_name
    FROM messages m
    LEFT JOIN users u ON u.user_id = m.sender_id
    WHERE m.order_id = ${orderId}
    ORDER BY m.created_at ASC, m.message_id ASC
  `) as unknown as MessageRecord[];
  return rows;
}

/** Staff updates on the customer's orders, newest first. */
export async function getCustomerNotificationsPoll(
  userId: number
): Promise<CustomerNotification[]> {
  const rows = (await sql`
    SELECT h.history_id, h.order_id, h.status::text AS status,
           h.remarks, h.changed_at
    FROM order_status_history h
    JOIN orders o ON o.order_id = h.order_id
    JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    WHERE cp.user_id = ${userId}
      AND h.changed_by_id <> ${userId}
    ORDER BY h.history_id DESC
    LIMIT 30
  `) as unknown as {
    history_id: number;
    order_id: number;
    status: OrderStatus;
    remarks: string | null;
    changed_at: string | Date;
  }[];

  const notifications: CustomerNotification[] = [];
  for (const row of rows) {
    const message = describeStaffUpdate(row.remarks, row.status);
    if (!message) continue;
    notifications.push({
      id: row.history_id,
      order_id: row.order_id,
      status: row.status,
      title: `Order #${row.order_id}`,
      message,
      created_at: row.changed_at,
    });
  }
  return notifications;
}

/** Manager accounts that a customer can chat with. */
export async function getChatManagers(): Promise<ChatManager[]> {
  const rows = (await sql`
    SELECT u.user_id, u.name, u.role::text AS role
    FROM users u
    LEFT JOIN user_staff_roles usr ON usr.user_id = u.user_id
    LEFT JOIN staff_roles sr ON sr.staff_role_id = usr.staff_role_id
    WHERE u.is_active = TRUE
      AND u.role IN ('STAFF'::"SystemRole", 'ADMIN'::"SystemRole")
      AND (sr.role_name = 'MANAGER'::"ProductionRole" OR u.role = 'ADMIN'::"SystemRole")
    GROUP BY u.user_id, u.name, u.role
    ORDER BY u.name ASC
  `) as unknown as ChatManager[];
  return rows;
}
