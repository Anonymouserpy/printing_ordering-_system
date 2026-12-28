/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { usePolling } from "@/components/usePolling";
import { StatusHistory } from "@/components/StatusHistory";
import { ReviewModal } from "@/components/customer/ReviewModal";
import { getStageState } from "@/lib/workflow";
import {
  formatPeso,
  orderDateTime,
  parseItemSummary,
  prettyStatus,
} from "@/lib/staff-ui";
import {
  ORDER_STATUSES,
  QUANTITY_STATUSES,
  formatMoney,
  parseOrderItems,
} from "@/lib/workflow";
import type { AdminOrderItem } from "@/lib/types";

export function AdminOrdersList({
  orders: initialOrders,
  currentUserId,
}: {
  orders: AdminOrderItem[];
  currentUserId: number;
}) {
  const { data, refresh } = usePolling<AdminOrderItem[]>(async () => {
    const response = await fetch("/api/poll/admin-ordered-items", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load orders.");
    return (await response.json()) as AdminOrderItem[];
  }, 3000);
  const orders = data ?? initialOrders;

  const [reviewId, setReviewId] = useState<number | null>(null);

  const [status, setStatus] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [openHistoryId, setOpenHistoryId] = useState<number | null>(null);

  useEffect(() => {
    if (openHistoryId === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenHistoryId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openHistoryId]);

  const search = query.trim().toLowerCase();
  const filtered = orders.filter((order) => {
    if (status !== "ALL" && order.status !== status) return false;
    if (!search) return true;
    const itemSummary = parseItemSummary(order.notes);
    const haystack = [
      `#${order.order_id}`,
      String(order.order_id),
      order.customer_name,
      order.customer_email ?? "",
      itemSummary,
      prettyStatus(order.status),
      order.accepted_by_name ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(search);
  });

  const openOrder =
    openHistoryId === null
      ? null
      : (orders.find((order) => order.order_id === openHistoryId) ?? null);

  const reviewOrder =
    reviewId === null
      ? null
      : (orders.find((order) => order.order_id === reviewId) ?? null);
  const reviewStage =
    reviewOrder !== null
      ? getStageState(reviewOrder.history, reviewOrder.status)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search order #, customer or item"
          className="w-full max-w-xs rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All statuses</option>
          {ORDER_STATUSES.map((option) => (
            <option key={option} value={option}>
              {prettyStatus(option)}
            </option>
          ))}
        </select>
        <p className="text-sm text-zinc-500">
          Showing {filtered.length} of {orders.length} orders
        </p>
        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
          View only
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
          No orders match your filter.
        </div>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((order) => {
            const items = parseOrderItems(order.notes);
            const itemSummary = parseItemSummary(order.notes);
            const stage = getStageState(order.history, order.status);
            const canReview =
              order.created_by_id === currentUserId &&
              stage.pendingReview &&
              stage.latestUpload !== null &&
              !QUANTITY_STATUSES.includes(order.status);

            return (
              <div
                key={order.order_id}
                className="flex flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200"
              >
                <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                  {order.design_url ? (
                    <img
                      src={order.design_url}
                      alt={`Design for order ${order.order_id}`}
                      className="max-h-40 w-auto object-contain"
                    />
                  ) : (
                    <p className="px-3 text-center text-sm text-zinc-500">
                      No mock up design yet
                    </p>
                  )}
                </div>

                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">Order #{order.order_id}</p>
                    <p className="text-xs text-zinc-500">
                      {orderDateTime(order)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                    {prettyStatus(order.status)}
                  </span>
                </div>

                <div className="mb-3">
                  <p className="text-sm font-medium">{order.customer_name}</p>
                  {order.customer_email ? (
                    <p className="text-xs text-zinc-500">
                      {order.customer_email}
                    </p>
                  ) : null}
                </div>

                {items.length > 0 ? (
                  <div className="mb-3 space-y-2">
                    {items.map((item, index) => (
                      <div
                        key={`${item.name}-${index}`}
                        className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200"
                      >
                        <p className="text-sm font-semibold text-zinc-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-zinc-500">{item.category}</p>
                        {item.fabric ? (
                          <p className="text-xs text-zinc-500">
                            Fabric: {item.fabric}
                          </p>
                        ) : null}
                        <div className="mt-1 flex items-center justify-between text-sm">
                          <span className="text-zinc-700">
                            Qty: {item.quantity}
                          </span>
                          <span className="font-medium text-zinc-900">
                            PHP {formatMoney(item.amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mb-3 text-sm text-zinc-700">
                    {itemSummary || (
                      <span className="text-zinc-400">No item details</span>
                    )}
                  </p>
                )}

                <div className="mt-auto space-y-1 border-t border-zinc-100 pt-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Total</span>
                    <span className="font-semibold">
                      {formatPeso(order.total_amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Delivery</span>
                    <span className="text-zinc-700">
                      {order.delivery_type ?? "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">Accepted by</span>
                    <span className="text-right text-zinc-700">
                      {order.accepted_by_name
                        ? `${order.accepted_by_name} (${
                            order.accepted_by_role ?? "STAFF"
                          })${order.is_started ? " — Under Process" : ""}`
                        : order.status === "FINISHED"
                          ? (() => {
                              const name = [...order.history]
                                .reverse()
                                .find((item) => item.changed_by_name)
                                ?.changed_by_name;
                              return name ?? "Finished";
                            })()
                          : order.required_role
                            ? `Waiting for ${order.required_role}`
                            : "—"}
                    </span>
                  </div>
                </div>

                {canReview ? (
                  <button
                    type="button"
                    onClick={() => setReviewId(order.order_id)}
                    className="mt-3 w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
                  >
                    Review mock up
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setOpenHistoryId(order.order_id)}
                  className="mt-3 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100"
                >
                  View status history ({order.history.length})
                </button>
              </div>
            );
          })}
        </div>
      )}

      {openOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpenHistoryId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Order ${openOrder.order_id} details`}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">
                  Order #{openOrder.order_id}
                </h2>
                <p className="text-xs text-zinc-500">
                  {orderDateTime(openOrder)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {prettyStatus(openOrder.status)}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenHistoryId(null)}
                  className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <section className="rounded-xl border border-zinc-200 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Customer Details
                </h3>
                <div className="grid gap-1 text-sm sm:grid-cols-2">
                  <p>
                    <span className="text-zinc-500">Name: </span>
                    <span className="font-medium">
                      {openOrder.customer_name}
                    </span>
                  </p>
                  <p>
                    <span className="text-zinc-500">Email: </span>
                    {openOrder.customer_email ?? "—"}
                  </p>
                  <p className="sm:col-span-2">
                    <span className="text-zinc-500">Address: </span>
                    {openOrder.customer_address ?? "—"}
                  </p>
                </div>
              </section>

              <section className="rounded-xl border border-zinc-200 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Order Details
                </h3>
                <div className="grid gap-1 text-sm sm:grid-cols-2">
                  <p>
                    <span className="text-zinc-500">Total: </span>
                    <span className="font-semibold">
                      {formatPeso(openOrder.total_amount)}
                    </span>
                  </p>
                  <p>
                    <span className="text-zinc-500">Payment: </span>
                    {openOrder.payment_status}
                  </p>
                  <p>
                    <span className="text-zinc-500">Delivery: </span>
                    {openOrder.delivery_type ?? "—"}
                  </p>
                  <p>
                    <span className="text-zinc-500">Accepted by: </span>
                    {openOrder.accepted_by_name
                      ? `${openOrder.accepted_by_name} (${
                          openOrder.accepted_by_role ?? "STAFF"
                        })`
                      : openOrder.status === "FINISHED"
                        ? (() => {
                            const name = [...openOrder.history]
                              .reverse()
                              .find((item) => item.changed_by_name)
                              ?.changed_by_name;
                            return name ?? "Finished";
                          })()
                        : openOrder.required_role
                          ? `Waiting for ${openOrder.required_role}`
                          : "—"}
                  </p>
                  {openOrder.delivery_address ? (
                    <p className="sm:col-span-2">
                      <span className="text-zinc-500">Delivery address: </span>
                      {openOrder.delivery_address}
                    </p>
                  ) : null}
                </div>
              </section>

              <section className="rounded-xl border border-zinc-200 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Mock Up Design
                </h3>
                <div className="flex h-48 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                  {openOrder.design_url ? (
                    <img
                      src={openOrder.design_url}
                      alt={`Design for order ${openOrder.order_id}`}
                      className="max-h-48 w-auto object-contain"
                    />
                  ) : (
                    <p className="text-sm text-zinc-500">
                      No mock up design yet
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-zinc-200 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Items
                </h3>
                {parseOrderItems(openOrder.notes).length > 0 ? (
                  <div className="space-y-2">
                    {parseOrderItems(openOrder.notes).map((item, index) => (
                      <div
                        key={`${item.name}-${index}`}
                        className="rounded-lg bg-zinc-50 p-3 ring-1 ring-zinc-200"
                      >
                        <p className="text-sm font-semibold text-zinc-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {item.category}
                          {item.fabric ? ` · Fabric: ${item.fabric}` : ""}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-sm">
                          <span className="text-zinc-700">
                            Qty: {item.quantity}
                          </span>
                          <span className="font-medium text-zinc-900">
                            PHP {formatMoney(item.amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-zinc-700">
                    {openOrder.notes || "No item details"}
                  </p>
                )}
              </section>

              <section className="rounded-xl border border-zinc-200 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Status History
                </h3>
                <StatusHistory history={openOrder.history} />
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {reviewOrder && reviewStage?.latestUpload ? (
        <ReviewModal
          order={reviewOrder}
          imageUrl={reviewStage.latestUpload.url}
          note={reviewStage.latestUpload.note}
          onClose={() => setReviewId(null)}
          onReviewed={refresh}
        />
      ) : null}
    </div>
  );
}
