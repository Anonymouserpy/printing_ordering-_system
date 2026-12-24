"use client";

import { useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import OrderModal from "@/app/components/OrderModal";
import { useOrders } from "@/app/lib/useOrders";
import type { OrderDTO } from "@/app/lib/types";
import {
  STATUS_ORDER,
  formatDate,
  formatMoney,
  statusLabel,
} from "@/app/lib/types";

export default function OrdersManageView({ mode }: { mode: "MANAGER" | "ADMIN" }) {
  const user = useCurrentUser();
  const { orders, loading, refresh } = useOrders();
  const [showOrder, setShowOrder] = useState(false);
  const [editOrder, setEditOrder] = useState<OrderDTO | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const filtered =
    filter === "ALL" ? orders : orders.filter((o) => o.status === filter);

  async function approve(
    order: OrderDTO,
    stage: "FIRST" | "FINAL",
    decision: "APPROVE" | "REJECT"
  ) {
    setError("");
    if (decision === "REJECT" && !window.confirm("Reject and cancel this order?")) return;
    setBusyId(order.orderId);
    const res = await fetch(`/api/orders/${order.orderId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage, decision }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error ?? "Approval failed.");
      return;
    }
    refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === "ADMIN" ? "All Orders" : "Order Management"}
          </h1>
          <p className="text-sm text-slate-500">
            {mode === "ADMIN"
              ? "View all orders and grant 1st approval only."
              : "Create orders, modify orders, and grant 1st and final approval."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All statuses</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
          {mode === "MANAGER" && (
            <button
              onClick={() => {
                setEditOrder(null);
                setShowOrder(true);
              }}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              + New Order
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <div
              key={order.orderId}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-900">Order #{order.orderId}</p>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                      {statusLabel(order.status)}
                    </span>
                    {order.reviewStatus === "REJECTED" && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Rejected by customer
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-700">
                    Customer: {order.customer.user.name} ({order.customer.user.email})
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.items
                      .map(
                        (item) =>
                          `${item.product.productName} ${item.variant ? `${item.variant.size}/${item.variant.color}` : ""} ×${item.quantity}`
                      )
                      .join(" · ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatMoney(order.totalAmount)} ·{" "}
                    {order.deliveryType === "DELIVERY" ? "Delivery" : "Pickup"} ·{" "}
                    {formatDate(order.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {order.status === "PENDING_APPROVAL" && (
                    <>
                      <button
                        onClick={() => approve(order, "FIRST", "APPROVE")}
                        disabled={busyId === order.orderId}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Approve 1st
                      </button>
                      <button
                        onClick={() => approve(order, "FIRST", "REJECT")}
                        disabled={busyId === order.orderId}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {order.status === "AWAITING_FINAL_APPROVAL" &&
                    mode === "MANAGER" && (
                      <>
                        <button
                          onClick={() => approve(order, "FINAL", "APPROVE")}
                          disabled={busyId === order.orderId}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Final Approve
                        </button>
                        <button
                          onClick={() => approve(order, "FINAL", "REJECT")}
                          disabled={busyId === order.orderId}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  {mode === "MANAGER" &&
                    !["FINISHED", "CANCELLED"].includes(order.status) && (
                      <button
                        onClick={() => {
                          setEditOrder(order);
                          setShowOrder(true);
                        }}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Modify
                      </button>
                    )}
                </div>
              </div>

              {(order.approvals.length > 0 || order.statusHistory.length > 0) && (
                <details className="mt-3 text-xs text-slate-500">
                  <summary className="cursor-pointer font-semibold text-slate-600">
                    Approval and status history
                  </summary>
                  <div className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
                    {order.approvals.map((a) => (
                      <p key={`a-${a.approvalId}`}>
                        {a.approvalType} approval: {a.decision} by {a.approvedBy.name} (
                        {a.role}) {a.remarks ? `· ${a.remarks}` : ""}
                      </p>
                    ))}
                    {order.statusHistory.map((h) => (
                      <p key={`h-${h.historyId}`}>
                        {statusLabel(h.status)} by {h.changedBy.name}
                        {h.roleUsed ? ` (${h.roleUsed})` : ""}
                        {h.remarks ? ` · ${h.remarks}` : ""}
                      </p>
                    ))}
                  </div>
                </details>
              )}
            </div>
          ))}
        </div>
      )}

      <OrderModal
        open={showOrder}
        onClose={() => {
          setShowOrder(false);
          setEditOrder(null);
        }}
        onSaved={refresh}
        role={user.role}
        editOrder={editOrder}
      />
    </div>
  );
}
