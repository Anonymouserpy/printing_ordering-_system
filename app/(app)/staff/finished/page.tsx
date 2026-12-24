"use client";

import { useCurrentUser } from "@/app/components/AppShell";
import { useOrders } from "@/app/lib/useOrders";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function FinishedProductsPage() {
  const user = useCurrentUser();
  const { orders, loading } = useOrders();

  const allowed = user.role === "MANAGER" || user.role === "STAFF";
  const finished = orders.filter((o) => o.status === "FINISHED");

  if (!allowed) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Finished Products is available to staff and managers.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Finished Products</h1>
        <p className="text-sm text-slate-500">
          Completed orders delivered or picked up.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : finished.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No finished products yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {finished.map((order) => {
            const img = orderImage(order);
            return (
              <div
                key={order.orderId}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex h-44 items-center justify-center bg-slate-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">Finished product</span>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">Order #{order.orderId}</p>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      {statusLabel(order.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">
                    {order.customer.user.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.items
                      .map((item) => `${item.product.productName} ×${item.quantity}`)
                      .join(", ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatMoney(order.totalAmount)} ·{" "}
                    {order.deliveryType === "DELIVERY" ? "Delivered" : "Picked up"} ·{" "}
                    {formatDate(order.deliveredAt || order.updatedAt)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
