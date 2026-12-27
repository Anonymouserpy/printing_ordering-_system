import { requireStaff } from "@/lib/session";
import { sql } from "@/lib/db";
import { getStaffOrderedItemsPoll } from "@/lib/poll-data";
import { OrderedItemsList } from "@/components/staff/OrderedItemsList";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import type { FabricRecord, ProductRecord } from "@/lib/types";

export const instant = false;

export default async function OrderedItemsPage() {
  // All staff roles (and admins) can view this page. Customers are redirected
  // by requireStaff.
  const { session, roles } = await requireStaff();
  const orders = await getStaffOrderedItemsPoll();

  const canAddOrder = roles.includes("MANAGER");
  const products = canAddOrder
    ? ((await sql`
        SELECT product_id, product_name, category, base_price, description,
               is_active, created_at
        FROM products
        WHERE is_active = TRUE
        ORDER BY product_name ASC
      `) as unknown as ProductRecord[])
    : [];
  const fabrics = canAddOrder
    ? ((await sql`
        SELECT fabric_id, fabric_name, gsm, created_at
        FROM fabrics
        ORDER BY fabric_name ASC
      `) as unknown as FabricRecord[])
    : [];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Ordered Items</h1>
          <p className="text-sm text-zinc-600">
            Approved orders waiting for acceptance by staff.
          </p>
        </div>
        {canAddOrder ? (
          <NewOrderModal
            products={products}
            fabrics={fabrics}
            withCustomerName
          />
        ) : null}
      </div>
      <OrderedItemsList initialOrders={orders} roles={roles} currentUserId={session.userId} />
    </div>
  );
}
