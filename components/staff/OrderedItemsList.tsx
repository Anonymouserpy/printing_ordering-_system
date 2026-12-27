/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useTransition } from "react";
import { acceptOrder, rejectOrder } from "@/app/actions/staff-orders";
import { markOrderMessagesRead } from "@/app/actions/messages";
import { ChatBox } from "@/components/customer/ChatBox";
import { MessageCircle } from "lucide-react";
import { usePolling } from "@/components/usePolling";
import {
  formatPeso,
  orderDateTime,
  parseItemSummary,
  prettyStatus,
} from "@/lib/staff-ui";
import { REQUIRED_ROLE, canHandleStage } from "@/lib/workflow";
import type { ProductionRole, StaffOrderedItem } from "@/lib/types";

export function OrderedItemsList({
  initialOrders,
  roles,
  currentUserId,
}: {
  initialOrders: StaffOrderedItem[];
  roles: ProductionRole[];
  currentUserId: number;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [messageOrderId, setMessageOrderId] = useState<number | null>(null);

  const { data, refresh } = usePolling<StaffOrderedItem[]>(async () => {
    const response = await fetch("/api/poll/staff-ordered-items", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load orders.");
    return (await response.json()) as StaffOrderedItem[];
  }, 3000);

  const orders = data ?? initialOrders;

  const { data: unreadData, refresh: refreshUnread } = usePolling<number[]>(
    async () => {
      const response = await fetch("/api/poll/unread-messages", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Could not load unread messages.");
      return (await response.json()) as number[];
    },
    3000
  );
  const unreadOrderIds = new Set(unreadData ?? []);

  function openMessages(orderId: number) {
    setMessageOrderId(orderId);
    void (async () => {
      await markOrderMessagesRead(orderId);
      await refreshUnread();
    })();
  }

  const messageOrder =
    orders.find((order) => order.order_id === messageOrderId) ?? null;

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
        No orders are ready right now.
      </div>
    );
  }

  function handleAccept(orderId: number) {
    setError(null);
    startTransition(async () => {
      const result = await acceptOrder(orderId);
      if (result.error) {
        setError(result.error);
        await refresh();
        return;
      }
      await refresh();
    });
  }

  function handleReject(orderId: number) {
    setError(null);
    startTransition(async () => {
      const result = await rejectOrder(orderId, reason);
      if (result.error) {
        setError(result.error);
        await refresh();
        return;
      }
      setRejectingId(null);
      setReason("");
      await refresh();
    });
  }

  return (
    <>
      <div className="space-y-4">
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {orders.map((order) => {
          const accepted = order.accepted_by_id !== null;
          const isRejecting = rejectingId === order.order_id;
          const designUrl = order.design_url ?? null;
          const itemSummary = parseItemSummary(order.notes);

          const badge =
            order.status === "APPROVED" && !accepted
              ? "Approved - Waiting Acceptance"
              : `Ready for ${prettyStatus(order.status)}`;

          const onAccept =
            order.status === "APPROVED"
              ? "Mock Up"
              : prettyStatus(order.status);

          const requiredRole =
            order.required_role ?? REQUIRED_ROLE[order.status];
          const canAct = canHandleStage(roles, order.status, requiredRole);

          return (
            <div
              key={order.order_id}
              className={
                accepted
                  ? "rounded-xl border border-gray-300 bg-gray-200 p-4 opacity-75 shadow-sm"
                  : "rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              }
            >
              <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                {designUrl ? (
                  <img
                    src={designUrl}
                    alt={`Customer design for order ${order.order_id}`}
                    className="max-h-40 w-auto object-contain"
                  />
                ) : (
                  <p className="px-3 text-center text-sm text-zinc-500">
                    No customer design
                  </p>
                )}
              </div>

              <div className="mb-1 flex items-start justify-between gap-2">
                <p className="font-bold">Order #{order.order_id}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openMessages(order.order_id)}
                    className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    aria-label={`Message customer about order ${order.order_id}`}
                    title="Message customer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {unreadOrderIds.has(order.order_id) ? (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-600" />
                    ) : null}
                  </button>
                  <span className="shrink-0 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                    {badge}
                  </span>
                </div>
              </div>

              <p className="text-sm text-zinc-700">{order.customer_name}</p>
              {itemSummary ? (
                <p className="text-sm text-zinc-600">{itemSummary}</p>
              ) : null}
              <p className="mt-1 text-sm text-zinc-500">
                {formatPeso(order.total_amount)} • {orderDateTime(order)}
              </p>

              {accepted ? (
                <p className="mt-3 rounded-lg bg-gray-300/70 px-3 py-2 text-sm font-medium text-zinc-700">
                  Accepted by {order.accepted_by_name ?? "Staff"} (
                  {order.accepted_by_role ?? "STAFF"})
                </p>
              ) : !canAct ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  Only staff with the{" "}
                  {order.status === "SEWING" && requiredRole === "SEWING"
                    ? "SEWING or MANAGER"
                    : requiredRole}{" "}
                  role can accept or reject this order.
                </p>
              ) : (
                <>
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                    On accept: {onAccept}
                  </p>

                  {isRejecting ? (
                    <div className="mt-3 space-y-2">
                      <textarea
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        rows={2}
                        placeholder="Reason for rejection"
                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleReject(order.order_id)}
                          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Confirm reject
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            setRejectingId(null);
                            setReason("");
                          }}
                          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => handleAccept(order.order_id)}
                        className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setRejectingId(order.order_id)}
                        className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      </div>

      {messageOrderId !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">
                Message Customer — Order #{messageOrderId}
              </h2>
              <button
                type="button"
                onClick={() => setMessageOrderId(null)}
                className="rounded-lg border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100"
              >
                Close
              </button>
            </div>
            <ChatBox
              currentUserId={currentUserId}
              managers={[
                {
                  user_id: messageOrder?.customer_user_id ?? 0,
                  name: messageOrder?.customer_name ?? "Customer",
                  role: "CUSTOMER",
                },
              ]}
              orderId={messageOrderId}
              showHeader={false}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
