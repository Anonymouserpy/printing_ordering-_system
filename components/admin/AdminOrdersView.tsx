/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { NewOrderModal } from "@/components/customer/NewOrderModal";
import { OrderProgressModal } from "@/components/customer/OrderProgressModal";
import { ReviewModal } from "@/components/customer/ReviewModal";
import { usePolling } from "@/components/usePolling";
import { formatPeso, orderDateTime, prettyStatus } from "@/lib/staff-ui";
import { QUANTITY_STATUSES, getStageState } from "@/lib/workflow";
import type {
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

export function AdminOrdersView({
  initialOrders,
  products,
  fabrics,
  currentUserId,
}: {
  initialOrders: CustomerPollOrder[];
  products: ProductRecord[];
  fabrics: FabricRecord[];
  currentUserId: number;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reviewId, setReviewId] = useState<number | null>(null);

  const { data, refresh } = usePolling<CustomerPollOrder[]>(async () => {
    const response = await fetch("/api/poll/admin-orders", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load orders.");
    return (await response.json()) as CustomerPollOrder[];
  }, 3000);

  const orders = data ?? initialOrders;

  if (orders.length === 0) {
    return (
      <>
        <div className="tl-empty">
          <p>No orders yet.</p>
          <NewOrderModal products={products} fabrics={fabrics} withCustomerName />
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
            order.created_by_id === currentUserId &&
            stage.pendingReview &&
            stage.latestUpload !== null &&
            !QUANTITY_STATUSES.includes(order.status);
          return (
            <div key={order.order_id} className="tl-order-card">
              <button
                type="button"
                onClick={() => setSelectedId(order.order_id)}
                className="tl-order-open"
              >
                <div className="tl-order-image">
                  {order.image_url ? (
                    <img
                      src={order.image_url}
                      alt={`Design for order ${order.order_id}`}
                    />
                  ) : (
                    <p>No design yet</p>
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

              {canReview ? (
                <button
                  type="button"
                  onClick={() => setReviewId(order.order_id)}
                  className="tl-button tl-button-accent tl-button-block"
                  style={{ marginTop: 8 }}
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
    </>
  );
}