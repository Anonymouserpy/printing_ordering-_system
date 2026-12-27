/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveStage, rejectStage } from "@/app/actions/customer-orders";
import {
  parseNamingSizingData,
  parseNamingSizingNote,
  statusLabel,
} from "@/lib/workflow";
import type { OrderStatus } from "@/lib/types";

export function ReviewModal({
  order,
  imageUrl,
  note,
  onClose,
  onReviewed,
}: {
  order: { order_id: number; status: OrderStatus };
  imageUrl: string;
  note: string;
  onClose: () => void;
  onReviewed?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const namingData =
    order.status === "NAMING_SIZING" ? parseNamingSizingData(note) : null;
  const namingDetails =
    order.status === "NAMING_SIZING" && !namingData
      ? parseNamingSizingNote(note)
      : null;
  const filledPieces =
    namingData?.pieces.filter(
      (piece) => piece.name.trim() || piece.number.trim()
    ) ?? [];

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const result = await approveStage(order.order_id);
      if (result.error) {
        setError(result.error);
        return;
      }
      onReviewed?.();
      onClose();
      router.refresh();
    });
  }

  function handleReject() {
    setError(null);
    if (!comment.trim()) {
      setError("Write a comment before rejecting.");
      return;
    }
    startTransition(async () => {
      const result = await rejectStage(order.order_id, comment);
      if (result.error) {
        setError(result.error);
        return;
      }
      onReviewed?.();
      onClose();
      router.refresh();
    });
  }

  return (
    <div
      className="tl-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="tl-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="tl-modal-head">
          <h2>
            Review {statusLabel(order.status)} — Order #{order.order_id}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="tl-button tl-button-ghost"
          >
            Close
          </button>
        </div>

        {namingData ? (
          <div className="tl-order-detail-section">
            <h3>Naming &amp; Sizing Details</h3>
            <div>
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
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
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
                        color: "var(--tl-text)",
                        border: "1px solid var(--tl-line)",
                      }}
                    >
                      {size}: {count}
                    </span>
                  ))}
              </div>
            </div>
            {filledPieces.length > 0 ? (
              <div style={{ overflowX: "auto", marginTop: 10 }}>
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
                  Per-Piece Details
                </p>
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
              <p style={{ marginTop: 8, fontSize: 13, color: "var(--tl-muted)" }}>
                Notes: {namingData.notes}
              </p>
            ) : null}
          </div>
        ) : namingDetails ? (
          <div className="tl-order-detail-section">
            <p style={{ fontSize: 13, marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>Size:</span> {namingDetails.size}
            </p>
            <p style={{ fontSize: 13, marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>Color:</span> {namingDetails.color}
            </p>
            <p style={{ fontSize: 13, marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>Name:</span> {namingDetails.name}
            </p>
            {namingDetails.jerseyNumber ? (
              <p style={{ fontSize: 13, marginBottom: 4 }}>
                <span style={{ fontWeight: 600 }}>Jersey number:</span>{" "}
                {namingDetails.jerseyNumber}
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <div
              style={{
                marginBottom: 12,
                display: "flex",
                minHeight: 192,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                borderRadius: 12,
                border: "1px solid var(--tl-line)",
                background: "rgba(36,38,43,0.45)",
              }}
            >
              <img
                src={imageUrl}
                alt={`Uploaded ${statusLabel(order.status).toLowerCase()}`}
                style={{ maxHeight: 384, width: "auto", objectFit: "contain" }}
              />
            </div>

            {note ? (
              <p
                style={{
                  marginBottom: 12,
                  borderRadius: 8,
                  background: "rgba(255,255,255,0.06)",
                  padding: "8px 12px",
                  fontSize: 13,
                  color: "var(--tl-muted)",
                }}
              >
                Note: {note}
              </p>
            ) : null}
          </>
        )}

        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          placeholder="Comment (required when rejecting)"
          className="tl-chat-input"
          style={{ width: "100%", marginBottom: 12 }}
        />

        {error ? (
          <p
            style={{
              marginBottom: 12,
              borderRadius: 8,
              background: "rgba(248,113,113,0.14)",
              padding: "8px 12px",
              fontSize: 13,
              color: "#fecaca",
            }}
          >
            {error}
          </p>
        ) : null}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button
            type="button"
            disabled={pending}
            onClick={handleReject}
            className="tl-button tl-button-danger"
            style={{ opacity: pending ? 0.5 : 1 }}
          >
            Reject
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={handleApprove}
            className="tl-button"
            style={{ opacity: pending ? 0.5 : 1 }}
          >
            Approve
          </button>
        </div>
      </div>
    </div>
  );
}
