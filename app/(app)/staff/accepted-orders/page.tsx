"use client";

import { useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import ProductionModal from "@/app/components/ProductionModal";
import { useOrders } from "@/app/lib/useOrders";
import type { OrderDTO } from "@/app/lib/types";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function AcceptedOrdersPage() {
  const user = useCurrentUser();
  const { orders, loading, updateOrder } = useOrders();
  const [selected, setSelected] = useState<OrderDTO | null>(null);

  const accepted = orders.filter((o) =>
    ["MOCK_UP", "TEST_PRINTING"].includes(o.status)
  );
  const liveSelected = selected
    ? orders.find((o) => o.orderId === selected.orderId) ?? selected
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Accepted Orders</h1>
        <p className="text-sm text-slate-500">
          Upload mockups and test prints, then send them to the customer for review.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : accepted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No accepted orders in Mock Up or Test Printing.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accepted.map((order) => {
            const img = orderImage(order);
            return (
              <button
                key={order.orderId}
                onClick={() => setSelected(order)}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-sky-300 hover:shadow-md"
              >
                <div className="flex h-40 items-center justify-center bg-slate-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">No image yet</span>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">Order #{order.orderId}</p>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                      {statusLabel(order.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">
                    {order.customer.user.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatMoney(order.totalAmount)} · {formatDate(order.createdAt)}
                  </p>
                  {order.reviewStatus === "PENDING" && (
                    <p className="mt-2 text-xs font-semibold text-amber-700">
                      Waiting for customer review
                    </p>
                  )}
                  {order.reviewStatus === "REJECTED" && (
                    <p className="mt-2 text-xs font-semibold text-red-700">
                      Rejected: {order.reviewComment}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ProductionModal
        order={liveSelected}
        onClose={() => setSelected(null)}
        currentUser={user}
        onUpdated={(updated) => {
          updateOrder(updated);
          setSelected(updated);
        }}
      />
    </div>
  );
}
