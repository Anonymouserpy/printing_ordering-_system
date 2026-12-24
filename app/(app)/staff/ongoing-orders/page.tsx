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

const REQUIRED_ROLE: Record<string, string> = {
  MASS_PRINTING: "PRINTING",
  HEAT_PRESSING: "HEAT_PRESS",
  CUTTING: "CUTTING",
  SEWING: "SEWING",
  DELIVERY: "Any staff",
};

export default function OngoingOrdersPage() {
  const user = useCurrentUser();
  const { orders, loading, updateOrder } = useOrders();
  const [selected, setSelected] = useState<OrderDTO | null>(null);

  const ongoing = orders.filter((o) =>
    ["MASS_PRINTING", "HEAT_PRESSING", "CUTTING", "SEWING", "DELIVERY"].includes(
      o.status
    )
  );
  const liveSelected = selected
    ? orders.find((o) => o.orderId === selected.orderId) ?? selected
    : null;

  function canAct(order: OrderDTO) {
    if (user.role === "MANAGER") return true;
    if (user.role !== "STAFF") return false;
    if (order.status === "DELIVERY") return true;
    const required = REQUIRED_ROLE[order.status];
    return required ? user.productionRoles.includes(required) : false;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ongoing Orders</h1>
        <p className="text-sm text-slate-500">
          Only staff with the matching ProductionRole can complete each step. Delivery
          can be done by any staff.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : ongoing.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No ongoing production orders.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ongoing.map((order) => {
            const img = orderImage(order);
            const allowed = canAct(order);
            return (
              <button
                key={order.orderId}
                onClick={() => setSelected(order)}
                className={`overflow-hidden rounded-xl border bg-white text-left shadow-sm transition hover:shadow-md ${
                  allowed ? "border-slate-200 hover:border-sky-300" : "border-slate-200 opacity-80"
                }`}
              >
                <div className="flex h-36 items-center justify-center bg-slate-50">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">No image</span>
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
                  <p
                    className={`mt-2 text-xs font-semibold ${
                      allowed ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {allowed
                      ? "You can process this order"
                      : `View only · needs ${REQUIRED_ROLE[order.status] ?? "matching role"}`}
                  </p>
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
