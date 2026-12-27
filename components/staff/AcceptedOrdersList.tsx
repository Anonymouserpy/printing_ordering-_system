/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { ProductionModal } from "@/components/staff/ProductionModal";
import { markOrderMessagesRead } from "@/app/actions/messages";
import { ChatBox } from "@/components/customer/ChatBox";
import { MessageCircle } from "lucide-react";
import { usePolling } from "@/components/usePolling";
import { formatPeso, orderDateTime, prettyStatus } from "@/lib/staff-ui";
import type { StaffAcceptedOrder } from "@/lib/types";

export function AcceptedOrdersList({
  initialOrders,
  currentUserId,
}: {
  initialOrders: StaffAcceptedOrder[];
  currentUserId: number;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messageOrderId, setMessageOrderId] = useState<number | null>(null);

  const { data, refresh } = usePolling<StaffAcceptedOrder[]>(async () => {
    const response = await fetch("/api/poll/staff-accepted-orders", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load accepted orders.");
    return (await response.json()) as StaffAcceptedOrder[];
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

  // After Done (or when the order leaves this list), the modal unmounts.
  const selectedOrder =
    orders.find((order) => order.order_id === selectedId) ?? null;
  const messageOrder =
    orders.find((order) => order.order_id === messageOrderId) ?? null;

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
        You have no accepted orders. Accept one from Ordered Items.
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {orders.map((order) => {
          const imageUrl = order.latest_image_url;
          return (
            <div
              key={order.order_id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedId(order.order_id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedId(order.order_id);
                }
              }}
              className="cursor-pointer rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition hover:shadow-md"
            >
              <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={`Latest upload for order ${order.order_id}`}
                    className="max-h-40 w-auto object-contain"
                  />
                ) : (
                  <p className="px-3 text-center text-sm text-zinc-500">
                    No image yet.
                  </p>
                )}
              </div>

              <div className="mb-1 flex items-start justify-between gap-2">
                <p className="font-bold">Order #{order.order_id}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openMessages(order.order_id);
                    }}
                    className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                    aria-label={`Message customer about order ${order.order_id}`}
                    title="Message customer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {unreadOrderIds.has(order.order_id) ? (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-600" />
                    ) : null}
                  </button>
                  <span
                    className={
                      order.is_started
                        ? "shrink-0 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-white"
                        : "shrink-0 rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white"
                    }
                  >
                    {order.is_started ? "Under Process" : prettyStatus(order.status)}
                  </span>
                </div>
              </div>

              <p className="text-sm text-zinc-700">{order.customer_name}</p>
              {order.is_started ? (
                <p className="mt-1 text-xs font-medium text-amber-700">
                  Stage: {prettyStatus(order.status)}
                </p>
              ) : null}
              <p className="mt-1 text-sm text-zinc-500">
                {formatPeso(order.total_amount)} • {orderDateTime(order)}
              </p>
            </div>
          );
        })}
      </div>

      {selectedOrder ? (
        <ProductionModal
          key={`${selectedOrder.order_id}-${selectedOrder.status}-${selectedOrder.is_started}`}
          order={selectedOrder}
          history={selectedOrder.history}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
        />
      ) : null}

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
