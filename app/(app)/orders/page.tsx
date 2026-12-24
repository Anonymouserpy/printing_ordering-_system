"use client";

import { useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import ChatBox from "@/app/components/ChatBox";
import OrderModal from "@/app/components/OrderModal";
import ProgressModal from "@/app/components/ProgressModal";
import { useOrders } from "@/app/lib/useOrders";
import type { OrderDTO } from "@/app/lib/types";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function CustomerOrdersPage() {
  const user = useCurrentUser();
  const { orders, loading, refresh, updateOrder } = useOrders();
  const [showOrder, setShowOrder] = useState(false);
  const [selected, setSelected] = useState<OrderDTO | null>(null);

  const liveSelected = selected
    ? orders.find((o) => o.orderId === selected.orderId) ?? selected
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-500">
            Click an order card to see progress, mockups, and review requests.
          </p>
        </div>
        <button
          onClick={() => setShowOrder(true)}
          className="rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
        >
          + Order
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading orders...</p>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-semibold text-slate-700">No orders yet.</p>
              <p className="mt-1 text-sm text-slate-500">
                Click + Order to create your first printing order.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {orders.map((order) => {
                const img = orderImage(order);
                return (
                  <button
                    key={order.orderId}
                    onClick={() => setSelected(order)}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-sky-300 hover:shadow-md"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-[10px] text-slate-400">No image</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-slate-900">#{order.orderId}</p>
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            {statusLabel(order.status)}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-600">
                          {order.items.map((item) => `${item.product.productName} ×${item.quantity}`).join(", ")}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatMoney(order.totalAmount)} · {formatDate(order.createdAt)}
                        </p>
                        {order.reviewStatus === "PENDING" && (
                          <p className="mt-1 text-[10px] font-semibold text-amber-700">
                            Review needed
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <ChatBox
          currentUserId={user.id}
          role={user.role}
          title="Chat with Manager"
          className="h-[560px] lg:sticky lg:top-6"
        />
      </div>

      <OrderModal
        open={showOrder}
        onClose={() => setShowOrder(false)}
        onSaved={refresh}
        role={user.role}
      />

      <ProgressModal
        order={liveSelected}
        onClose={() => setSelected(null)}
        onUpdated={(updated) => {
          updateOrder(updated);
          setSelected(updated);
        }}
      />
    </div>
  );
}
