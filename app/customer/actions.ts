"use server";

import { requireCustomer } from "@/lib/auth";
import { sql } from "@/lib/db";
import { extractUploadUrl, parseItemSummary } from "@/lib/staff-ui";
import type { CustomerOrderCard } from "@/lib/types";

/**
 * Load the logged-in customer's orders for the My Orders card grid.
 * Includes the latest uploaded image URL and an item summary per order.
 */
export async function getCustomerOrders(): Promise<CustomerOrderCard[]> {
  const session = await requireCustomer();

  const profileRows = (await sql`
    SELECT customer_id FROM customer_profiles WHERE user_id = ${session.userId}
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
  `) as unknown as Omit<CustomerOrderCard, "image_url" | "item_summary">[];

  const orderIds = rows.map((row) => row.order_id);
  const uploadRows =
    orderIds.length > 0
      ? ((await sql`
          SELECT order_id, remarks
          FROM order_status_history
          WHERE order_id = ANY(${orderIds}::int[])
            AND (remarks LIKE '%/uploads/%' OR remarks LIKE 'Uploaded %' OR remarks LIKE 'Customer provided design:%')
          ORDER BY history_id ASC
        `) as unknown as { order_id: number; remarks: string | null }[])
      : [];

  const imageByOrder = new Map<number, string>();
  for (const row of uploadRows) {
    const url = extractUploadUrl(row.remarks);
    if (url) imageByOrder.set(row.order_id, url);
  }

  return rows.map((row) => ({
    ...row,
    image_url: imageByOrder.get(row.order_id) ?? null,
    item_summary: parseItemSummary(row.notes),
  }));
}
