/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { cancelOrder } from "@/app/actions/customer-orders";
import { markOrderMessagesRead } from "@/app/actions/messages";
import { ChatBox } from "@/components/customer/ChatBox";
import { MessageCircle } from "lucide-react";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import { OrderProgressModal } from "@/components/customer/OrderProgressModal";
import { ReviewModal } from "@/components/customer/ReviewModal";
import { usePolling } from "@/components/usePolling";
import { formatPeso, orderDateTime, prettyStatus } from "@/lib/staff-ui";
import { QUANTITY_STATUSES, getStageState } from "@/lib/workflow";
import type {
  ChatManager,
  CustomerPollOrder,
  FabricRecord,
  ProductRecord,
} from "@/lib/types";

function statusBadge(order: CustomerPollOrder): string {
  if (order.status === "CANCELLED") return "Cancelled";
  if (order.status === "FINISHED") return "Finished";
  if (order.status === "APPROVED" && order.accepted_by_id === null) {
    return "Approved - Waiting Acceptance";
  }
  if (order.accepted_by_id !== null) {
    return order.is_started ? "Under Process" : prettyStatus(order.status);
  }
  return `Ready for ${prettyStatus(order.status)}`;
}

function footerStatus(order: CustomerPollOrder): {
  text: string;
  className: string;
} {
  if (order.status === "CANCELLED") {
    return { text: "Cancelled", className: "tl-tone-danger" };
  }
  if (order.status === "FINISHED") {
    return { text: "Completed", className: "tl-tone-success" };
  }
  if (order.accepted_by_id !== null) {
    if (order.is_started) {
      return {
        text: `Under Process — ${prettyStatus(order.status)} by ${
          order.accepted_by_name ?? "Staff"
        }`,
        className: "tl-tone-warn",
      };
    }
    return {
      text: `Accepted by ${order.accepted_by_name ?? "Staff"} (${
        order.accepted_by_role ?? "STAFF"
      })`,
      className: "tl-tone-neutral",
    };
  }
  if (order.stage_ready) {
    const text =
      order.status === "APPROVED"
        ? "Waiting for staff acceptance"
        : `Ready for ${
            order.required_role
              ? prettyStatus(order.required_role)
              : prettyStatus(order.status)
          }`;
    return { text, className: "tl-tone-info" };
  }
  return {
    text: prettyStatus(order.status),
    className: "tl-tone-neutral",
  };
}

export function CustomerOrdersList({
  initialOrders,
  products,
  fabrics,
  currentUserId,
  managers,
}: {
  initialOrders: CustomerPollOrder[];
  products: ProductRecord[];
  fabrics: FabricRecord[];
  currentUserId: number;
  managers: ChatManager[];
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [messageOrderId, setMessageOrderId] = useState<number | null>(null);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [cancelPending, setCancelPending] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { data, refresh } = usePolling<CustomerPollOrder[]>(async () => {
    const response = await fetch("/api/poll/customer-orders", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load orders.");
    return (await response.json()) as CustomerPollOrder[];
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

  if (orders.length === 0) {
    return (
      <>
        <div className="tl-empty">
          <p>You have no orders yet.</p>
          <NewOrderModal products={products} fabrics={fabrics} variant="customer" />
        </div>
      </>
    );
  }

  const selectedOrder =
    orders.find((order) => order.order_id === selectedId) ?? null;
  const selectedHistory = selectedOrder ? selectedOrder.history : [];

  const reviewOrder =
    orders.find((order) => order.order_id === reviewId) ?? null;
  const reviewHistory = reviewOrder ? reviewOrder.history : [];
  const reviewStage =
    reviewOrder ? getStageState(reviewHistory, reviewOrder.status) : null;

  return (
    <>
      <div className="tl-orders-grid">
        {orders.map((order) => {
          const footer = footerStatus(order);
          const stage = getStageState(order.history, order.status);
          const canReview =
            stage.pendingReview &&
            stage.latestUpload !== null &&
            !QUANTITY_STATUSES.includes(order.status);
          const canCancel =
            order.status === "APPROVED" &&
            order.accepted_by_id === null &&
            !order.is_started;
          return (
            <div
              key={order.order_id}
              className="tl-order-card"
            >
              <button
                type="button"
                onClick={() => setSelectedId(order.order_id)}
                className="tl-order-open"
              >
                <div className="tl-order-image">
                  {order.image_url ? (
                    <img
                      src={order.image_url}
                      alt={`Customer design for order ${order.order_id}`}
                    />
                  ) : (
                    <p>No customer design</p>
                  )}
                </div>

                <div className="tl-order-title">
                  <strong>Order #{order.order_id}</strong>
                  <span className="tl-order-badge">{statusBadge(order)}</span>
                </div>

                <p className="tl-order-meta">{order.customer_name}</p>
                <p className="tl-order-meta">
                  {order.item_summary || "No item details"}
                </p>
                <p className="tl-order-meta">
                  {formatPeso(order.total_amount)} • {orderDateTime(order)}
                </p>

                <p className={`tl-order-status ${footer.className}`}>
                  {footer.text}
                </p>
              </button>

              <div className="tl-order-actions">
                <button
                  type="button"
                  onClick={() => openMessages(order.order_id)}
                  className="tl-icon-button"
                  aria-label={`Message manager about order ${order.order_id}`}
                  title="Message manager"
                >
                  <MessageCircle className="h-4 w-4" />
                  {unreadOrderIds.has(order.order_id) ? (
                    <span className="tl-unread-dot" />
                  ) : null}
                </button>
                {canCancel ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelMessage(null);
                      setCancelId(order.order_id);
                    }}
                    className="tl-button tl-button-danger"
                    style={{ flex: 1 }}
                  >
                    Cancel Order
                  </button>
                ) : null}
              </div>

              {canReview ? (
                <button
                  type="button"
                  onClick={() => setReviewId(order.order_id)}
                  className="tl-button tl-button-accent tl-button-block"
                >
                  Review
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {selectedOrder ? (
        <OrderProgressModal
          key={`${selectedOrder.order_id}-${selectedOrder.status}-${selectedHistory.length}`}
          order={selectedOrder}
          history={selectedHistory}
          onClose={() => setSelectedId(null)}
          onReview={() => setReviewId(selectedOrder.order_id)}
        />
      ) : null}

      {reviewOrder && reviewStage?.latestUpload ? (
        <ReviewModal
          key={`${reviewOrder.order_id}-${reviewStage.latestUpload.historyId}`}
          order={reviewOrder}
          imageUrl={reviewStage.latestUpload.url}
          note={reviewStage.latestUpload.note}
          onClose={() => setReviewId(null)}
          onReviewed={refresh}
        />
      ) : null}

      {messageOrderId !== null ? (
        <div className="tl-modal-backdrop" role="dialog" aria-modal="true">
          <div className="tl-modal">
            <div className="tl-modal-head">
              <h2>Message Manager — Order #{messageOrderId}</h2>
              <button
                type="button"
                onClick={() => setMessageOrderId(null)}
                className="tl-button tl-button-accent"
              >
                Close
              </button>
            </div>
            <ChatBox
              currentUserId={currentUserId}
              managers={managers}
              orderId={messageOrderId}
              showHeader={false}
            />
          </div>
        </div>
      ) : null}

      {cancelId !== null ? (
        <div className="tl-modal-backdrop" role="dialog" aria-modal="true">
          <div className="tl-modal">
            <h2>Cancel Order #{cancelId}?</h2>
            <p className="tl-modal-text">
              Are you sure you want to cancel Order #{cancelId}?
            </p>
            {cancelMessage ? (
              <p
                className={`tl-modal-note ${
                  cancelMessage.type === "success" ? "is-success" : "is-error"
                }`}
              >
                {cancelMessage.text}
              </p>
            ) : null}
            <div className="tl-modal-row">
              <button
                type="button"
                disabled={cancelPending}
                onClick={() => {
                  setCancelId(null);
                  setCancelMessage(null);
                }}
                className="tl-button tl-button-ghost"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelPending}
                onClick={async () => {
                  if (cancelId === null) return;
                  setCancelPending(true);
                  setCancelMessage(null);
                  const result = await cancelOrder(cancelId);
                  setCancelPending(false);
                  if (result.error) {
                    setCancelMessage({ type: "error", text: result.error });
                    return;
                  }
                  setCancelMessage({
                    type: "success",
                    text: "Order cancelled successfully.",
                  });
                  await refresh();
                  setTimeout(() => {
                    setCancelId(null);
                    setCancelMessage(null);
                  }, 1200);
                }}
                className="tl-button tl-button-danger"
              >
                {cancelPending ? "Cancelling..." : "Yes, Cancel Order"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
