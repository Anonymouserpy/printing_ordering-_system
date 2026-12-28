import { requireAdminOrManager } from "@/lib/session";
import { sql } from "@/lib/db";
import { AdminOrdersView } from "@/components/admin/AdminOrdersView";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import { getAdminOrdersPoll } from "@/lib/poll-data";
import "../../customer/customer.css";
import type { FabricRecord, ProductRecord } from "@/lib/types";

export const instant = false;

const lightVars = {
  "--tl-primary": "#397F9B",
  "--tl-primary-strong": "#2d6a85",
  "--tl-primary-soft": "#BEC3CA",
  "--tl-deep": "#f4f4f5",
  "--tl-dark": "#ffffff",
  "--tl-surface": "#ffffff",
  "--tl-charcoal": "#ffffff",
  "--tl-text": "#18181b",
  "--tl-muted": "#52525b",
  "--tl-gold": "#C5A263",
  "--tl-pink": "#C17B9D",
  "--tl-line": "rgba(0, 0, 0, 0.12)",
  "--tl-line-strong": "rgba(0, 0, 0, 0.24)",
  "--tl-glass": "rgba(255, 255, 255, 0.9)",
  "--tl-glass-soft": "rgba(0, 0, 0, 0.03)",
  "--tl-radius": "22px",
} as React.CSSProperties;

export default async function AdminOrderedItemsPage() {
  const session = await requireAdminOrManager();

  const [initialOrders, products, fabrics] = await Promise.all([
    getAdminOrdersPoll(),
    sql`
      SELECT product_id, product_name, category, base_price, description,
             is_active, created_at
      FROM products
      WHERE is_active = TRUE
      ORDER BY product_name ASC
    ` as unknown as Promise<ProductRecord[]>,
    sql`
      SELECT fabric_id, fabric_name, gsm, created_at
      FROM fabrics
      ORDER BY fabric_name ASC
    ` as unknown as Promise<FabricRecord[]>,
  ]);

  const lightCss = `
    .admin-light.tl-app { background: #ffffff; color: #18181b; }
    .admin-light .tl-backdrop, .admin-light .tl-grain { display: none; }
    .admin-light .tl-order-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
      color: #18181b;
    }
    .admin-light .tl-order-card:hover { border-color: #a1a1aa; }
    .admin-light .tl-order-badge {
      background: #18181b;
      color: #ffffff;
    }
    .admin-light .tl-order-status,
    .admin-light .tl-order-meta,
    .admin-light .tl-order-title,
    .admin-light .tl-order-open,
    .admin-light .tl-order-open strong,
    .admin-light .tl-empty p {
      color: #18181b;
    }
    .admin-light .tl-order-meta { color: #3f3f46; }
    .admin-light .tl-order-image { background: #f4f4f5; }
    .admin-light .tl-order-image p { color: #52525b; }
    .admin-light .tl-order-detail-backdrop,
    .admin-light .tl-modal-backdrop {
      background: rgba(0, 0, 0, 0.4);
    }
    .admin-light .tl-order-detail,
    .admin-light .tl-modal {
      background: #ffffff;
      color: #18181b;
      border: 1px solid #e4e4e7;
      box-shadow: 0 24px 60px rgba(0,0,0,0.25);
    }
    .admin-light .tl-order-detail-capsule,
    .admin-light .tl-order-detail-section,
    .admin-light .tl-order-detail-itemcard,
    .admin-light .tl-order-detail-note,
    .admin-light .tl-order-detail-status {
      background: #ffffff;
      color: #18181b;
      border-color: #e4e4e7;
    }
    .admin-light .tl-order-detail h2,
    .admin-light .tl-order-detail h3,
    .admin-light .tl-order-detail p,
    .admin-light .tl-order-detail span,
    .admin-light .tl-order-detail strong,
    .admin-light .tl-order-detail td,
    .admin-light .tl-order-detail th,
    .admin-light .tl-modal h2,
    .admin-light .tl-modal p,
    .admin-light .tl-modal span,
    .admin-light .tl-modal strong,
    .admin-light .tl-eyebrow,
    .admin-light .tl-order-detail-close {
      color: #18181b;
    }
    .admin-light .tl-order-detail-note.warn,
    .admin-light .tl-order-detail-note.danger {
      background: #fef2f2;
      color: #991b1b;
      border-color: #fecaca;
    }
    .admin-light .tl-order-detail-note.success {
      background: #ecfdf5;
      color: #065f46;
      border-color: #a7f3d0;
    }
    .admin-light .tl-order-detail-note.info {
      background: #eff6ff;
      color: #1e40af;
      border-color: #bfdbfe;
    }
    .admin-light .tl-order-detail-note.neutral {
      background: #f4f4f5;
      color: #3f3f46;
      border-color: #e4e4e7;
    }
    .admin-light .tl-button {
      background: #18181b;
      color: #ffffff;
      border-color: #18181b;
    }
    .admin-light .tl-button-accent { background: #397F9B; color: #ffffff; }
    .admin-light .tl-button-danger { background: #dc2626; color: #ffffff; }
    .admin-light .tl-button-ghost {
      background: #ffffff;
      color: #18181b;
      border-color: #e4e4e7;
    }
    .admin-light .tl-chat-input {
      background: #ffffff;
      color: #18181b;
      border-color: #e4e4e7;
    }
  `;

  return (
    <div className="tl-app admin-light" style={lightVars}>
      <style dangerouslySetInnerHTML={{ __html: lightCss }} />
      <div className="space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Ordered Items</h1>
            <p className="text-sm text-zinc-600">
              All orders in the shop with status, items and customer details.
            </p>
          </div>
          <NewOrderModal products={products} fabrics={fabrics} withCustomerName />
        </div>
        <AdminOrdersView
          initialOrders={initialOrders}
          products={products}
          fabrics={fabrics}
          currentUserId={session.userId}
        />
      </div>
    </div>
  );
}