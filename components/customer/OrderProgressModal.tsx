/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { StatusHistory } from "@/components/StatusHistory";
import {
  findApprovedMockUpUrl,
  formatPeso,
  prettyStatus,
} from "@/lib/staff-ui";
import {
  QUANTITY_STATUSES,
  findCuttingQuantity,
  findHeatPressingQuantity,
  findMassPrintingQuantity,
  findNamingSizingData,
  findSewerAssignment,
  formatDate,
  formatMoney,
  getStageState,
  parseOrderItems,
  parseOrderNotes,
  statusLabel,
} from "@/lib/workflow";
import type { CustomerOrderCard, HistoryRecord, OrderStatus } from "@/lib/types";

const PROGRESS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "MOCK_UP", label: "Mock Up" },
  { status: "TEST_PRINTING", label: "Test Printing" },
  { status: "NAMING_SIZING", label: "Naming Sizing" },
  { status: "MASS_PRINTING", label: "Mass Printing" },
  { status: "HEAT_PRESSING", label: "Heat Pressing" },
  { status: "CUTTING", label: "Cutting" },
  { status: "SEWING", label: "Sewing" },
  { status: "PACKAGING", label: "Packaging" },
];

const STATUS_RANK: Record<OrderStatus, number> = {
  APPROVED: 0,
  MOCK_UP: 1,
  TEST_PRINTING: 2,
  NAMING_SIZING: 3,
  MASS_PRINTING: 4,
  HEAT_PRESSING: 5,
  CUTTING: 6,
  SEWING: 7,
  PACKAGING: 8,
  DELIVERY: 9,
  FINISHED: 10,
  CANCELLED: 11,
};

export function OrderProgressModal({
  order,
  history,
  onClose,
  onReview,
}: {
  order: CustomerOrderCard;
  history: HistoryRecord[];
  onClose: () => void;
  onReview: () => void;
}) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const stage = getStageState(history, order.status);
  const massQuantity = findMassPrintingQuantity(history);
  const heatQuantity = findHeatPressingQuantity(history);
  const cuttingQuantity = findCuttingQuantity(history);
  const extraNotes = parseOrderNotes(order.notes);
  const items = parseOrderItems(order.notes);
  const namingData = findNamingSizingData(history);
  const sewerAssignment = findSewerAssignment(history);
  const orderedQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const filledPieces =
    namingData?.pieces.filter(
      (piece) => piece.name.trim() || piece.number.trim()
    ) ?? [];
  const currentRank = STATUS_RANK[order.status];
  const canReview =
    stage.pendingReview &&
    stage.latestUpload &&
    !QUANTITY_STATUSES.includes(order.status);
  const approvedMockUp = findApprovedMockUpUrl(history);
  const imageUrl = approvedMockUp ?? order.image_url;

    const progressSection = (
    <div className="tl-order-detail-section">
      <h3>Progress</h3>
      <div className="tl-order-detail-progress">
        {PROGRESS_STEPS.map((step, index) => {
          const rank = index + 1;
          const done = currentRank > rank;
          const current = currentRank === rank;
          return (
            <div key={step.status} className="tl-order-detail-step">
              <span
                className={`dot ${done ? "done" : current ? "current" : "idle"}`}
              >
                {done ? "✓" : index + 1}
              </span>
              <span className={`lbl ${current ? "current" : ""}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="tl-order-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Order #${order.order_id} progress`}
      onClick={onClose}
    >
      <div
        className="tl-order-detail"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="tl-order-detail-capsule">
          <div style={{ minWidth: 0 }}>
            <span className="tl-eyebrow">ORDER DETAILS</span>
            <h2>Order #{order.order_id}</h2>
            <p>
              {order.customer_name} · {order.item_summary || "No item details"}
            </p>
            <p>
              ₱{formatMoney(order.total_amount)} • {formatDate(order.order_date)}
            </p>
            <span className="tl-order-detail-status">
              {prettyStatus(order.status)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tl-order-detail-close"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

                <div className="tl-order-detail-body">
          {isMobile ? progressSection : null}
          <div className="tl-order-detail-grid">
            <div className="tl-order-detail-media">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={`Latest image for order ${order.order_id}`}
                />
              ) : (
                <p style={{ color: "var(--tl-muted)", fontSize: 13, padding: 12, textAlign: "center" }}>
                  {order.status === "SEWING"
                    ? "No image is needed for sewing."
                    : "No image yet"}
                </p>
              )}
            </div>

            <div>
              {items.length > 0 ? (
                <div className="tl-order-detail-section">
                  <h3>Ordered Items</h3>
                  {items.map((item, index) => (
                    <div
                      key={`${item.name}-${index}`}
                      className="tl-order-detail-itemcard"
                    >
                      <strong>{item.name}</strong>
                      <br />
                      <small>{item.category}</small>
                      {item.fabric ? (
                        <>
                          <br />
                          <small>Fabric: {item.fabric}</small>
                        </>
                      ) : null}
                      <div
                        style={{
                          marginTop: 6,
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 13,
                        }}
                      >
                        <span style={{ color: "var(--tl-muted)" }}>
                          Qty: {item.quantity}
                        </span>
                        <span style={{ fontWeight: 600, color: "var(--tl-text)" }}>
                          {formatPeso(item.amount)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {namingData ? (
                <div className="tl-order-detail-section">
                  <h3>Naming &amp; Sizing Details</h3>
                  {orderedQty > 0 ? (
                    <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                      Ordered Quantity: {orderedQty} pcs
                    </p>
                  ) : null}
                  <p
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: 1.3,
                      textTransform: "uppercase",
                      color: "var(--tl-muted)",
                      marginBottom: 6,
                    }}
                  >
                    Size Breakdown
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                    {Object.entries(namingData.sizes)
                      .filter(([, count]) => count > 0)
                      .map(([size, count]) => (
                        <span
                          key={size}
                          style={{
                            padding: "4px 10px",
                            borderRadius: 8,
                            background: "rgba(255,255,255,0.08)",
                            fontSize: 13,
                            fontWeight: 500,
                            color: "var(--tl-text)",
                            border: "1px solid var(--tl-line)",
                          }}
                        >
                          {size}: {count}
                        </span>
                      ))}
                  </div>
                  {filledPieces.length > 0 ? (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", fontSize: 12, textAlign: "left" }}>
                        <thead>
                          <tr style={{ color: "var(--tl-muted)", fontSize: 10, textTransform: "uppercase" }}>
                            <th style={{ paddingBottom: 4, paddingRight: 10 }}>#</th>
                            <th style={{ paddingBottom: 4, paddingRight: 10 }}>Size</th>
                            <th style={{ paddingBottom: 4, paddingRight: 10 }}>Name</th>
                            <th style={{ paddingBottom: 4 }}>Number</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filledPieces.map((piece, index) => (
                            <tr key={index} style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                              <td style={{ padding: "4px 10px 4px 0", color: "var(--tl-muted)" }}>
                                {index + 1}
                              </td>
                              <td style={{ padding: "4px 10px 4px 0", fontWeight: 500, color: "var(--tl-text)" }}>
                                {piece.size}
                              </td>
                              <td style={{ padding: "4px 10px 4px 0", color: "var(--tl-text)" }}>
                                {piece.name}
                              </td>
                              <td style={{ padding: "4px 0", color: "var(--tl-text)" }}>
                                {piece.number}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  {namingData.notes ? (
                    <p style={{ marginTop: 8, fontSize: 12, color: "var(--tl-muted)" }}>
                      Notes: {namingData.notes}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="tl-order-detail-section">
                <h3>Current Stage</h3>
                {order.is_started ? (
                  <p className="tl-order-detail-note warn">
                    Under Process — {prettyStatus(order.status)}
                  </p>
                ) : (
                  <p style={{ fontSize: 14, fontWeight: 600, color: "var(--tl-text)" }}>
                    {prettyStatus(order.status)}
                  </p>
                )}
                {massQuantity !== null ? (
                  <p className="tl-order-detail-note success">
                    Mass printing completed: {massQuantity} pieces.
                  </p>
                ) : null}
                {heatQuantity !== null ? (
                  <p className="tl-order-detail-note success">
                    Heat pressing completed: {heatQuantity} pieces.
                  </p>
                ) : null}
                {cuttingQuantity !== null ? (
                  <p className="tl-order-detail-note success">
                    Cutting completed: {cuttingQuantity} pieces.
                  </p>
                ) : null}
                {sewerAssignment ? (
                  <div className="tl-order-detail-note info">
                    <p style={{ fontWeight: 600, marginBottom: 4 }}>Sewing Assignment</p>
                    <ul style={{ margin: 0, padding: 0, listStyle: "none", fontSize: 12 }}>
                      {sewerAssignment.sewers.map((entry, index) => (
                        <li
                          key={`${entry.name}-${index}`}
                          style={{ display: "flex", justifyContent: "space-between", gap: 8 }}
                        >
                          <span>{entry.name}</span>
                          <span>{entry.quantity} pcs</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {canReview ? (
                  <>
                    <p className="tl-order-detail-note warn">
                      {order.status === "NAMING_SIZING"
                        ? "Staff submitted naming & sizing details for you to review."
                        : `Staff uploaded a ${statusLabel(order.status).toLowerCase()} image for you to review.`}
                    </p>
                    <button
                      type="button"
                      onClick={onReview}
                      className="tl-button tl-button-accent"
                      style={{ marginTop: 8 }}
                    >
                      Review
                    </button>
                  </>
                ) : stage.approved ? (
                  <p className="tl-order-detail-note success">You approved this stage.</p>
                ) : stage.rejected ? (
                  <p className="tl-order-detail-note danger">
                    You rejected this stage. Staff will upload a new image.
                  </p>
                ) : QUANTITY_STATUSES.includes(order.status) ? (
                  <p className="tl-order-detail-note info">
                    Staff is working on {statusLabel(order.status).toLowerCase()}.
                    This stage does not need customer approval.
                  </p>
                ) : (
                  <p style={{ fontSize: 13, color: "var(--tl-muted)" }}>
                    No image is waiting for your review.
                  </p>
                )}
                {extraNotes ? (
                  <p className="tl-order-detail-note neutral" style={{ whiteSpace: "pre-line" }}>
                    Notes: {extraNotes}
                  </p>
                ) : null}
              </div>

              {stage.latestUpload?.note && stage.latestUpload.url === imageUrl ? (
                <p className="tl-order-detail-note neutral">
                  Note: {stage.latestUpload.note}
                </p>
              ) : null}

                            {!isMobile ? progressSection : null}
            </div>
          </div>

          <div className="tl-order-detail-section">
            <h3>Status History</h3>
            <StatusHistory history={history} variant="customer" />
          </div>
        </div>
      </div>
    </div>
  );
}
