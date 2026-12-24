"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import type { CurrentUser, OrderDTO } from "@/app/lib/types";
import { formatDate, formatMoney, statusLabel } from "@/app/lib/types";

const REQUIRED_ROLE: Record<string, string> = {
  MOCK_UP: "DESIGNER",
  TEST_PRINTING: "DESIGNER or PRINTING",
  MASS_PRINTING: "PRINTING",
  HEAT_PRESSING: "HEAT_PRESS",
  CUTTING: "CUTTING",
  SEWING: "SEWING",
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export default function ProductionModal({
  order,
  onClose,
  currentUser,
  onUpdated,
}: {
  order: OrderDTO | null;
  onClose: () => void;
  currentUser: CurrentUser;
  onUpdated: (order: OrderDTO) => void;
}) {
  const [imagePreview, setImagePreview] = useState("");
  const [quantity, setQuantity] = useState("");
  const [promptQty, setPromptQty] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setImagePreview("");
    setQuantity("");
    setPromptQty(false);
    setError("");
  }, [order?.orderId, order?.status]);

  if (!order) return null;

  const isManager = currentUser.role === "MANAGER";
  const isStaff = currentUser.role === "STAFF";
  const hasRole = (role: string) => currentUser.productionRoles.includes(role);

  function canAct() {
    if (!order) return false;
    if (isManager) return true;
    if (!isStaff) return false;
    if (order.status === "MOCK_UP") return hasRole("DESIGNER");
    if (order.status === "TEST_PRINTING") {
      return hasRole("DESIGNER") || hasRole("PRINTING");
    }
    if (order.status === "MASS_PRINTING") return hasRole("PRINTING");
    if (order.status === "HEAT_PRESSING") return hasRole("HEAT_PRESS");
    if (order.status === "CUTTING") return hasRole("CUTTING");
    if (order.status === "SEWING") return hasRole("SEWING");
    if (order.status === "PACKAGING" || order.status === "DELIVERY") return true;
    return false;
  }

  const allowed = canAct();
  const designImage = order.items.find((item) => item.designImageUrl)?.designImageUrl;
  const primaryImage =
    order.reviewStage === "TEST_PRINT" && order.testPrintImageUrl
      ? order.testPrintImageUrl
      : order.mockupImageUrl ||
        order.testPrintImageUrl ||
        designImage ||
        null;
  const showX = order.reviewStatus === "REJECTED" && !!primaryImage;
  const needsUpload = order.status === "MOCK_UP" || order.status === "TEST_PRINTING";
  const waitingReview = needsUpload && order.reviewStatus === "PENDING";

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
      return;
    }
    onUpdated(data.order);
  }

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError("Image must be 6 MB or smaller.");
      return;
    }
    try {
      setImagePreview(await readFileAsDataUrl(file));
    } catch {
      setError("Could not read the selected image.");
    }
  }

  function onPrimaryAction() {
    if (!order || !allowed) return;
    if (order.status === "MOCK_UP") {
      if (!imagePreview) {
        setError("Select a layout image first.");
        return;
      }
      act("upload_mockup", { imageUrl: imagePreview });
      return;
    }
    if (order.status === "TEST_PRINTING") {
      if (!imagePreview) {
        setError("Select a test print image first.");
        return;
      }
      act("upload_test_print", { imageUrl: imagePreview });
      return;
    }
    if (order.status === "MASS_PRINTING") {
      setPromptQty(true);
      return;
    }
    if (["HEAT_PRESSING", "CUTTING", "SEWING"].includes(order.status)) {
      act("done");
      return;
    }
    if (order.status === "PACKAGING") {
      if (!order.packed) act("pack");
      return;
    }
    if (order.status === "DELIVERY") {
      act("deliver");
    }
  }

  let actionLabel = "Done";
  if (order.status === "MOCK_UP" || order.status === "TEST_PRINTING") {
    actionLabel = "Review";
  } else if (order.status === "PACKAGING") {
    actionLabel = order.packed ? "Packed" : "Pack";
  } else if (order.status === "DELIVERY") {
    actionLabel = "Deliver";
  }
  const actionDisabled =
    busy ||
    !allowed ||
    waitingReview ||
    (order.status === "PACKAGING" && order.packed) ||
    (needsUpload && !imagePreview);

  return (
    <Modal
      open={!!order}
      onClose={onClose}
      title={`Order #${order.orderId} Production`}
      wide
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="rounded-lg bg-slate-900 px-4 py-2 text-white">
          <p className="text-[10px] uppercase tracking-widest text-slate-400">Status</p>
          <p className="font-bold">{statusLabel(order.status)}</p>
        </div>
        <div className="flex items-center gap-2">
          {order.reviewStatus === "PENDING" && needsUpload && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              Waiting for customer review
            </span>
          )}
          <button
            onClick={onPrimaryAction}
            disabled={actionDisabled}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Working..." : actionLabel}
          </button>
        </div>
      </div>

      {!allowed && (
        <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          View only. This step requires ProductionRole:{" "}
          {REQUIRED_ROLE[order.status] ?? "STAFF"} (or MANAGER).
        </p>
      )}

      {promptQty && order.status === "MASS_PRINTING" && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-sky-50 p-3">
          <div>
            <label className="text-xs font-semibold text-slate-700">
              Printed quantity
            </label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 block w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => act("done", { quantity: Number(quantity) })}
            disabled={busy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            Confirm Done
          </button>
          <button
            onClick={() => setPromptQty(false)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            Cancel
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Image</h3>
          <div className="relative mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {primaryImage ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={primaryImage}
                  alt="Production image"
                  className="max-h-80 w-full object-contain"
                />
                {showX && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="text-8xl font-black text-red-600/80">✕</span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-56 items-center justify-center text-sm text-slate-400">
                No image yet.
              </div>
            )}
          </div>
          {order.reviewStatus === "REJECTED" && order.reviewComment && (
            <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
              Rejected by customer: {order.reviewComment}
            </p>
          )}
          {order.reviewStage === "TEST_PRINT" &&
            order.reviewStatus === "REJECTED" &&
            order.status === "MOCK_UP" && (
              <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                Customer rejected the test print. Upload a new mock up to restart review.
              </p>
            )}

          {needsUpload && allowed && !waitingReview && (
            <div className="mt-3">
              <label className="text-sm font-medium text-slate-700">
                {order.status === "MOCK_UP"
                  ? "Upload layout mockup"
                  : "Upload test print"}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={onFileChange}
                className="mt-1 block w-full text-sm text-slate-600"
              />
              {imagePreview && (
                <div className="mt-2 flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview}
                    alt="Selected preview"
                    className="h-16 w-16 rounded-lg border object-cover"
                  />
                  <span className="text-xs text-emerald-700">Ready to submit.</span>
                </div>
              )}
            </div>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>

        <div className="space-y-3 text-sm">
          <div className="rounded-xl border border-slate-200 p-3">
            <h3 className="font-bold text-slate-800">Customer & Delivery</h3>
            <p className="mt-1 text-slate-700">{order.customer.user.name}</p>
            <p className="text-xs text-slate-500">{order.customer.user.email}</p>
            <p className="mt-2 text-xs text-slate-600">
              {order.deliveryType === "DELIVERY"
                ? `Delivery: ${order.deliveryAddress || "-"}`
                : "Pickup"}
            </p>
            <p className="text-xs text-slate-600">Notes: {order.notes || "-"}</p>
            <p className="mt-1 text-xs text-slate-600">
              Total: <strong>{formatMoney(order.totalAmount)}</strong>
            </p>
          </div>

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
                    {item.fabric ? ` · ${item.fabric.fabricName} ${item.fabric.gsm} GSM` : ""}
                    {item.placement ? ` · ${item.placement.placementName}` : ""}
                  </p>
                  {item.customText && (
                    <p className="text-xs text-slate-500">Text: {item.customText}</p>
                  )}
                </div>
              ))}
            </div>
            {order.massPrintQty && (
              <p className="mt-2 text-xs text-slate-600">
                Mass print quantity: <strong>{order.massPrintQty}</strong>
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h3 className="font-bold text-slate-800">Status History</h3>
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
              {order.statusHistory.slice().reverse().map((h) => (
                <p key={h.historyId} className="text-xs text-slate-600">
                  <span className="font-semibold">{statusLabel(h.status)}</span> ·{" "}
                  {formatDate(h.changedAt)} · {h.changedBy.name}
                  {h.roleUsed ? ` (${h.roleUsed})` : ""}
                  {h.remarks ? ` · ${h.remarks}` : ""}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
