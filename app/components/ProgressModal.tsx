"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import type { OrderDTO } from "@/app/lib/types";
import {
  PROGRESS_STEPS,
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function ProgressModal({
  order,
  onClose,
  onUpdated,
}: {
  order: OrderDTO | null;
  onClose: () => void;
  onUpdated: (order: OrderDTO) => void;
}) {
  const [showReview, setShowReview] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShowReview(false);
    setComment("");
    setError("");
  }, [order?.orderId, order?.reviewStatus]);

  if (!order) return null;

  const currentIndex = PROGRESS_STEPS.findIndex((step) => step.key === order.status);
  const allDone = order.status === "DELIVERY" || order.status === "FINISHED";
  const reviewImage =
    order.reviewStage === "TEST_PRINT"
      ? order.testPrintImageUrl || order.mockupImageUrl
      : order.mockupImageUrl || order.testPrintImageUrl;
  const displayImage = reviewImage || orderImage(order);
  const canReview =
    order.reviewStatus === "PENDING" &&
    (order.status === "MOCK_UP" || order.status === "TEST_PRINTING");

  async function act(action: string, extra: Record<string, unknown> = {}) {
    if (!order) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/orders/${order.orderId}/production`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Action failed.");
      return false;
    }
    onUpdated(data.order);
    return true;
  }

  async function submitReview(decision: "APPROVE" | "REJECT") {
    if (decision === "REJECT" && !comment.trim()) {
      setError("Please add a comment when rejecting.");
      return;
    }
    const ok = await act("review", { decision, comment });
    if (ok) {
      setShowReview(false);
      setComment("");
    }
  }

  return (
    <>
      <Modal
        open={!!order}
        onClose={onClose}
        title={`Order #${order.orderId} Progress`}
        wide
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Current status</p>
            <p className="text-lg font-bold text-slate-900">
              {statusLabel(order.status)}
            </p>
          </div>
          <div className="text-right text-sm text-slate-600">
            <p>Total: <strong>{formatMoney(order.totalAmount)}</strong></p>
            <p>{order.deliveryType === "DELIVERY" ? "Delivery" : "Pickup"}</p>
          </div>
        </div>

        {order.status === "CANCELLED" ? (
          <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">
            This order was cancelled.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {PROGRESS_STEPS.map((step, index) => {
              const done = allDone || (currentIndex >= 0 && index < currentIndex);
              const current =
                !allDone && index === currentIndex && order.status !== "PACKAGING"
                  ? true
                  : !allDone && step.key === "PACKAGING" && order.status === "PACKAGING";
              return (
                <div
                  key={step.key}
                  className={`rounded-xl border p-3 text-center text-xs font-semibold ${
                    done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : current
                        ? "border-sky-300 bg-sky-50 text-sky-700"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                  }`}
                >
                  <p className="text-[10px] uppercase">Step {index + 1}</p>
                  <p className="mt-1">{step.label}</p>
                  <p className="mt-1 text-[10px] font-normal">
                    {done ? "Done" : current ? "In progress" : "Waiting"}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Design & Mockups</h3>
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {displayImage ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayImage}
                    alt="Order design"
                    className="max-h-72 w-full object-contain"
                  />
                  {order.reviewStatus === "REJECTED" && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="text-8xl font-black text-red-600/80">✕</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-48 items-center justify-center text-sm text-slate-400">
                  No design image uploaded yet.
                </div>
              )}
            </div>
            {order.reviewComment && (
              <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                Review comment: {order.reviewComment}
              </p>
            )}
            {canReview && (
              <button
                onClick={() => setShowReview(true)}
                className="mt-3 w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
              >
                Review {order.reviewStage === "TEST_PRINT" ? "Test Print" : "Mock Up"}
              </button>
            )}
            {order.status === "PACKAGING" &&
              order.packed &&
              order.deliveryType === "PICKUP" && (
                <button
                  onClick={() => act("pickup")}
                  disabled={busy}
                  className="mt-3 w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? "Please wait..." : "Confirm Pickup"}
                </button>
              )}
          </div>

          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-slate-200 p-3">
              <h3 className="font-bold text-slate-800">Items</h3>
              <div className="mt-2 space-y-2">
                {order.items.map((item) => (
                  <div key={item.orderItemId} className="rounded-lg bg-slate-50 p-2">
                    <p className="font-semibold text-slate-800">
                      {item.product.productName} × {item.quantity}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.variant ? `${item.variant.size} / ${item.variant.color}` : "Standard"}
                      {item.fabric ? ` · ${item.fabric.fabricName} (${item.fabric.gsm} GSM)` : ""}
                      {item.placement ? ` · ${item.placement.placementName}` : ""}
                    </p>
                    {item.customText && (
                      <p className="text-xs text-slate-500">Text: {item.customText}</p>
                    )}
                    <p className="mt-1 text-xs font-semibold">
                      {formatMoney(item.subtotal)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <h3 className="font-bold text-slate-800">Order Info</h3>
              <p className="mt-1 text-xs text-slate-600">
                Created: {formatDate(order.createdAt)}
              </p>
              <p className="text-xs text-slate-600">Notes: {order.notes || "-"}</p>
              {order.deliveryType === "DELIVERY" && (
                <p className="text-xs text-slate-600">
                  Address: {order.deliveryAddress || "-"}
                </p>
              )}
              {order.massPrintQty && (
                <p className="text-xs text-slate-600">
                  Printed quantity: {order.massPrintQty}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <h3 className="font-bold text-slate-800">History</h3>
              <div className="mt-2 space-y-1">
                {order.statusHistory.slice(-5).map((h) => (
                  <p key={h.historyId} className="text-xs text-slate-600">
                    {statusLabel(h.status)} · {formatDate(h.changedAt)}
                    {h.remarks ? ` · ${h.remarks}` : ""}
                  </p>
                ))}
              </div>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        </div>
      </Modal>

      <Modal
        open={showReview && !!order}
        onClose={() => setShowReview(false)}
        title={`Review ${order.reviewStage === "TEST_PRINT" ? "Test Print" : "Mock Up"}`}
      >
        {displayImage && (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={displayImage} alt="Review" className="max-h-72 w-full object-contain" />
          </div>
        )}
        <div className="mt-4">
          <label className="text-sm font-medium text-slate-700">
            Comment {order.reviewStatus === "PENDING" ? "" : ""}
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Add a comment. A comment is required when rejecting."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => submitReview("REJECT")}
            disabled={busy}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Reject
          </button>
          <button
            onClick={() => submitReview("APPROVE")}
            disabled={busy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            Approve
          </button>
        </div>
      </Modal>
    </>
  );
}
