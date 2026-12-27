import { sql } from "@/lib/db";
import { requireCustomer } from "@/lib/auth";
import { getChatManagers, getCustomerOrdersPoll } from "@/lib/poll-data";
import { CustomerOrdersList } from "@/components/customer/CustomerOrdersList";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import type { FabricRecord, ProductRecord } from "@/lib/types";

export const instant = false;

export default async function CustomerOrdersPage() {
  const session = await requireCustomer();
  const orders = await getCustomerOrdersPoll(session.userId);
  const managers = await getChatManagers();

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
    <div>
      <div className="tl-page-head">
        <div>
          <span className="tl-eyebrow">YOUR ACTIVITY</span>
          <h1>Your Orders.</h1>
          <p>Track your approved orders, mockups, and production progress.</p>
        </div>
        <NewOrderModal products={products} fabrics={fabrics} variant="customer" />
      </div>

      <CustomerOrdersList
        initialOrders={orders}
        products={products}
        fabrics={fabrics}
        currentUserId={session.userId}
        managers={managers}
      />
    </div>
  );
}
