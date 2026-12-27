import { requireAdmin } from "@/lib/session";
import { sql } from "@/lib/db";
import { AdminOrdersList } from "@/components/admin/AdminOrdersList";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import {
  findApprovedMockUpUrl,
  findCustomerDesignUrl,
  findLatestUploadUrl,
} from "@/lib/staff-ui";
import type {
  AdminOrderItem,
  FabricRecord,
  HistoryRecord,
  OrderRecord,
  ProductRecord,
} from "@/lib/types";

export const instant = false;

export default async function AdminOrderedItemsPage() {
  await requireAdmin();

  const orders = (await sql`
    SELECT o.*,
           o.status::text AS status,
           o.accepted_by_role::text AS accepted_by_role,
           o.required_role::text AS required_role,
           o.delivery_type::text AS delivery_type,
           u.name AS accepted_by_name,
           cp.gmail AS customer_email,
           cp.address AS customer_address
    FROM orders o
    LEFT JOIN users u ON u.user_id = o.accepted_by_id
    LEFT JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    ORDER BY o.created_at DESC
  `) as unknown as OrderRecord[];

  const orderIds = orders.map((order) => order.order_id);
  const historyRows =
    orderIds.length > 0
      ? ((await sql`
          SELECT h.history_id, h.order_id, h.status::text AS status,
                 h.changed_by_id, h.role_used::text AS role_used,
                 h.remarks, h.changed_at, u.name AS changed_by_name
          FROM order_status_history h
          LEFT JOIN users u ON u.user_id = h.changed_by_id
          WHERE h.order_id = ANY(${orderIds}::int[])
          ORDER BY h.history_id ASC
        `) as unknown as HistoryRecord[])
      : [];

  const histories: Record<number, HistoryRecord[]> = {};
  for (const row of historyRows) {
    if (!histories[row.order_id]) histories[row.order_id] = [];
    histories[row.order_id].push(row);
  }

  const adminOrders: AdminOrderItem[] = orders.map((order) => {
    const history = histories[order.order_id] ?? [];
    return {
      ...order,
      design_url: findCustomerDesignUrl(history),
      latest_image_url:
        findApprovedMockUpUrl(history) ?? findLatestUploadUrl(history),
      history,
    };
  });

  const products = (await sql`
    SELECT product_id, product_name, category, base_price, description,
           is_active, created_at
    FROM products
    WHERE is_active = TRUE
    ORDER BY product_name ASC
  `) as unknown as ProductRecord[];

  const fabrics = (await sql`
    SELECT fabric_id, fabric_name, gsm, created_at
    FROM fabrics
    ORDER BY fabric_name ASC
  `) as unknown as FabricRecord[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Ordered Items</h1>
          <p className="text-sm text-zinc-600">
            All orders in the shop with status, items and customer details.
          </p>
        </div>
        <NewOrderModal
          products={products}
          fabrics={fabrics}
          withCustomerName
        />
      </div>
      <AdminOrdersList orders={adminOrders} />
    </div>
  );
}
