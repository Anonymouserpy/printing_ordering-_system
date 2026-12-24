"use client";

import { useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import { useOrders } from "@/app/lib/useOrders";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function OrderedItemsPage() {
  const user = useCurrentUser();
  const { orders, loading, refresh } = useOrders();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const allowed =
    user.role === "MANAGER" ||
    (user.role === "STAFF" && user.productionRoles.includes("DESIGNER"));

  const items = orders.filter((o) => o.status === "APPROVED");

  async function act(orderId: number, action: "accept" | "reject") {
    setError("");
    if (action === "reject" && !window.confirm("Reject this order?")) return;
    setBusyId(orderId);
    const res = await fetch(`/api/orders/${orderId}/production`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error ?? "Action failed.");
      return;
    }
    refresh();
  }

  if (!allowed) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Ordered Items is only available to DESIGNER staff and MANAGER accounts.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ordered Items</h1>
        <p className="text-sm text-slate-500">
          Approved orders waiting for acceptance by DESIGNER or MANAGER.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No approved orders waiting for acceptance.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((order) => {
            const img = orderImage(order);
            const hasDesign = order.items.some((item) => item.designImageUrl);
            return (
              <div
                key={order.orderId}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex h-40 items-center justify-center bg-slate-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">No customer design</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">Order #{order.orderId}</p>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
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
                    {formatMoney(order.totalAmount)} · {formatDate(order.createdAt)}
                  </p>
                  <p className="mt-2 text-xs font-medium text-slate-600">
                    On accept: {hasDesign ? "Test Printing" : "Mock Up"}
                  </p>
                  <div className="mt-auto flex gap-2 pt-4">
                    <button
                      onClick={() => act(order.orderId, "accept")}
                      disabled={busyId === order.orderId}
                      className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => act(order.orderId, "reject")}
                      disabled={busyId === order.orderId}
                      className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
