import { requireAdmin } from "@/lib/session";
import { sql } from "@/lib/db";
import { CatalogManager } from "@/components/admin/CatalogManager";
import type { FabricRecord, ProductRecord } from "@/lib/types";

export const instant = false;

export default async function AdminProductsPage() {
  await requireAdmin();

  const [products, fabrics] = await Promise.all([
    sql`
      SELECT product_id, product_name, category, base_price, description,
             is_active, created_at
      FROM products
      ORDER BY product_name ASC
    ` as unknown as Promise<ProductRecord[]>,
    sql`
      SELECT fabric_id, fabric_name, gsm, created_at
      FROM fabrics
      ORDER BY fabric_name ASC
    ` as unknown as Promise<FabricRecord[]>,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Products & Fabrics</h1>
        <p className="text-sm text-zinc-600">
          Add and edit products and fabrics. Hidden products do not appear in
          new orders.
        </p>
      </div>
      <CatalogManager products={products} fabrics={fabrics} />
    </div>
  );
}
