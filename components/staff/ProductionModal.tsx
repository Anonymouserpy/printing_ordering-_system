/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignSewers,
  doneStage,
  remakeMockUp,
  startOrder,
  submitNamingSizing,
  uploadStageImage,
} from "@/app/actions/staff-orders";
import { StatusHistory } from "@/components/StatusHistory";
import { formatPeso, parseItemSummary, prettyStatus } from "@/lib/staff-ui";
import {
  QUANTITY_STATUSES,
  SIZE_OPTIONS,
  findJerseyInfo,
  findNamingSizingData,
  findSewerAssignment,
  getStageState,
  statusLabel,
  validateNamingSizingData,
  validateSewerAssignment,
} from "@/lib/workflow";
import type {
  NamingSizingData,
  SewerAssignment,
} from "@/lib/workflow";
import type { HistoryRecord, OrderRecord } from "@/lib/types";

export function ProductionModal({
  order,
  history,
  onClose,
  onChanged,
}: {
  order: OrderRecord;
  history: HistoryRecord[];
  onClose: () => void;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [stageQty, setStageQty] = useState("");
  const [showRejection, setShowRejection] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { orderedQty, isJersey } = findJerseyInfo(order.notes);
  const savedNaming = findNamingSizingData(history);
  const [sizeCounts, setSizeCounts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const size of SIZE_OPTIONS) {
      const count = savedNaming?.sizes[size] ?? 0;
      initial[size] = count > 0 ? String(count) : "";
    }
    return initial;
  });
  const [pieceRows, setPieceRows] = useState<
    Record<string, { name: string; number: string }[]>
  >(() => {
    const initial: Record<string, { name: string; number: string }[]> = {};
    const savedPieces = savedNaming?.pieces ?? [];
    for (const size of SIZE_OPTIONS) {
      const count = savedNaming?.sizes[size] ?? 0;
      const savedForSize = savedPieces.filter((piece) => piece.size === size);
      initial[size] = Array.from({ length: count }, (_, index) => ({
        name: savedForSize[index]?.name ?? "",
        number: savedForSize[index]?.number ?? "",
      }));
    }
    return initial;
  });
  const [namingNotes, setNamingNotes] = useState(
    () => savedNaming?.notes ?? ""
  );
  const savedSewerAssignment = findSewerAssignment(history);
  const [showSewerForm, setShowSewerForm] = useState(false);
  const [amountPaid, setAmountPaid] = useState("");
  const [sewerCount, setSewerCount] = useState<string>(() =>
    savedSewerAssignment ? String(savedSewerAssignment.sewers.length) : ""
  );
  const [sewerRows, setSewerRows] = useState<
    { name: string; quantity: string }[]
  >(() =>
    savedSewerAssignment
      ? savedSewerAssignment.sewers.map((entry) => ({
          name: entry.name,
          quantity: String(entry.quantity),
        }))
      : []
  );

  const stage = getStageState(history, order.status);
  const isStarted = order.is_started;
  const isApproved = stage.approved;
  const isRejected = stage.rejected;
  const uploadUrl = localPreview ?? stage.latestUpload?.url ?? null;
  const itemSummary = parseItemSummary(order.notes);
  const totalAssigned = SIZE_OPTIONS.reduce(
    (sum, size) => sum + sizeCountNumber(size),
    0
  );
  const pieceViews: { index: number; size: string; rowIndex: number }[] = [];
  let pieceCounter = 0;
  for (const size of SIZE_OPTIONS) {
    const count = sizeCountNumber(size);
    for (let rowIndex = 0; rowIndex < count; rowIndex++) {
      pieceCounter += 1;
      pieceViews.push({ index: pieceCounter, size, rowIndex });
    }
  }
  const isQuantityStage = QUANTITY_STATUSES.includes(order.status);
  const isNamingSizing = order.status === "NAMING_SIZING";
  const isSewing = order.status === "SEWING";
  const sewerTotal = sewerRows.reduce(
    (sum, row) => sum + sewerQuantity(row.quantity),
    0
  );
  const namingIncomplete = isNamingSizing && totalAssigned !== orderedQty;
  const isPackaging = order.status === "PACKAGING";
  const isDelivery = order.status === "DELIVERY";
  const paymentStatus = (order.payment_status ?? "UNPAID").trim().toUpperCase();
  const isPaid = paymentStatus === "PAID";
  const isSimpleStage = isPackaging || isDelivery;
  const simpleDoneLabel = isDelivery
    ? order.delivery_type === "DELIVERY"
      ? "Mark delivered"
      : "Mark picked up"
    : "Done";
  const stageName = statusLabel(order.status);
  const nextStageName =
    order.status === "MASS_PRINTING"
      ? "Heat Pressing"
      : order.status === "HEAT_PRESSING"
        ? "Cutting"
        : "Sewing";
  const qtyFieldLabel =
    order.status === "MASS_PRINTING"
      ? "Quantity to print"
      : order.status === "HEAT_PRESSING"
        ? "Quantity to heat press"
        : "Quantity to cut";

  const uploadLabel =
    order.status === "MOCK_UP"
      ? "Upload layout mockup"
      : order.status === "TEST_PRINTING"
        ? "Upload test print"
        : "Upload image";

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function pickFile(selected: File | null) {
    setFile(selected);
    setLocalPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return selected ? URL.createObjectURL(selected) : null;
    });
  }

  function sewerQuantity(value: string): number {
    const qty = Math.floor(Number(value || 0));
    return Number.isFinite(qty) && qty > 0 ? qty : 0;
  }

  function handleSewerCountChange(value: string) {
    let count = value === "" ? 0 : Math.floor(Number(value));
    if (!Number.isFinite(count) || count < 0) count = 0;
    if (orderedQty > 0 && count > orderedQty) count = orderedQty;
    setSewerCount(count > 0 ? String(count) : "");
    setSewerRows((prev) => {
      const base = count > 0 && orderedQty > 0 ? Math.floor(orderedQty / count) : 0;
      const remainder =
        count > 0 && orderedQty > 0 ? orderedQty % count : 0;
      return Array.from({ length: count }, (_, index) => ({
        name: prev[index]?.name ?? "",
        quantity:
          orderedQty > 0
            ? String(base + (index < remainder ? 1 : 0))
            : "",
      }));
    });
  }

  function setSewerQuantity(index: number, value: string) {
    const others = sewerRows.reduce(
      (sum, row, rowIndex) =>
        rowIndex === index ? sum : sum + sewerQuantity(row.quantity),
      0
    );
    let qty = value === "" ? 0 : Math.floor(Number(value));
    if (!Number.isFinite(qty) || qty < 0) qty = 0;
    if (orderedQty > 0) {
      const maxForRow = Math.max(0, orderedQty - others);
      if (qty > maxForRow) qty = maxForRow;
    }
    setSewerRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index
          ? { ...row, quantity: qty > 0 ? String(qty) : "" }
          : row
      )
    );
  }

  function setSewerName(index: number, value: string) {
    setSewerRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, name: value } : row
      )
    );
  }

  function buildSewerAssignment(): SewerAssignment {
    const sewers = sewerRows.map((row) => ({
      name: row.name.trim(),
      quantity: sewerQuantity(row.quantity),
    }));
    return {
      sewers,
      total: sewers.reduce((sum, entry) => sum + entry.quantity, 0),
    };
  }

  function handleAssignSewers() {
    setError(null);
    const data = buildSewerAssignment();
    const validationError = validateSewerAssignment(data, orderedQty);
    if (validationError) {
      setError(validationError);
      return;
    }
    startTransition(async () => {
      const result = await assignSewers(order.order_id, data.sewers);
      if (result.error) {
        setError(result.error);
        return;
      }
      setShowSewerForm(false);
      onChanged?.();
      router.refresh();
    });
  }

  function handleStart() {
    setError(null);
    startTransition(async () => {
      const result = await startOrder(order.order_id);
      if (result.error) {
        setError(result.error);
        return;
      }
      onChanged?.();
      router.refresh();
    });
  }

  function sizeCountNumber(size: string): number {
    const count = Math.floor(Number(sizeCounts[size] || 0));
    return Number.isFinite(count) && count > 0 ? count : 0;
  }

  function setSizeCount(size: string, value: string) {
    const others = SIZE_OPTIONS.reduce(
      (sum, item) => (item === size ? sum : sum + sizeCountNumber(item)),
      0
    );
    const maxForSize = Math.max(0, orderedQty - others);
    let count = value === "" ? 0 : Math.floor(Number(value));
    if (!Number.isFinite(count) || count < 0) count = 0;
    if (count > maxForSize) count = maxForSize;
    setSizeCounts((prev) => ({
      ...prev,
      [size]: count > 0 ? String(count) : "",
    }));
    setPieceRows((prev) => {
      const existing = prev[size] ?? [];
      const next = Array.from({ length: count }, (_, index) => ({
        name: existing[index]?.name ?? "",
        number: existing[index]?.number ?? "",
      }));
      return { ...prev, [size]: next };
    });
  }

  function updatePiece(
    size: string,
    rowIndex: number,
    patch: Partial<{ name: string; number: string }>
  ) {
    setPieceRows((prev) => ({
      ...prev,
      [size]: (prev[size] ?? []).map((row, index) =>
        index === rowIndex ? { ...row, ...patch } : row
      ),
    }));
  }

  function buildNamingData(): NamingSizingData {
    const sizes: Record<string, number> = {};
    for (const size of SIZE_OPTIONS) {
      const count = sizeCountNumber(size);
      if (count > 0) sizes[size] = count;
    }
    const pieces: NamingSizingData["pieces"] = [];
    for (const size of SIZE_OPTIONS) {
      const count = sizeCountNumber(size);
      const rows = pieceRows[size] ?? [];
      for (let rowIndex = 0; rowIndex < count; rowIndex++) {
        pieces.push({
          size,
          name: (rows[rowIndex]?.name ?? "").trim(),
          number: (rows[rowIndex]?.number ?? "").trim(),
        });
      }
    }
    return {
      sizes,
      pieces,
      notes: isJersey ? "" : namingNotes.trim(),
    };
  }

  function handleReview() {
    setError(null);
    if (isNamingSizing) {
      if (!isStarted) {
        setError("Click Start before entering the details.");
        return;
      }
      const data = buildNamingData();
      const validationError = validateNamingSizingData(
        data,
        orderedQty,
        isJersey
      );
      if (validationError) {
        setError(validationError);
        return;
      }
      startTransition(async () => {
        const result = await submitNamingSizing(order.order_id, data);
        if (result.error) {
          setError(result.error);
          return;
        }
        onChanged?.();
        router.refresh();
      });
      return;
    }
    if (!isStarted) {
      setError("Click Start before uploading an image.");
      return;
    }
    if (!file) {
      setError("Choose an image first.");
      return;
    }
    startTransition(async () => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: "POST", body: fd }
      );
      const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
      if (!res.ok || !data.secure_url) {
        setError(data.error?.message ?? "Image upload failed.");
        return;
      }
      const secureUrl = data.secure_url;

      const result = await uploadStageImage(order.order_id, secureUrl, note);
      if (result.error) {
        setError(result.error);
        return;
      }
      pickFile(null);
      setNote("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      onChanged?.();
      router.refresh();
    });
  }

  function handleDone() {
    setError(null);
    if (isNamingSizing) {
      const validationError = validateNamingSizingData(
        buildNamingData(),
        orderedQty,
        isJersey
      );
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    startTransition(async () => {
      const result = await doneStage(
        order.order_id,
        undefined,
        isDelivery ? Number(amountPaid) || undefined : undefined
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      onChanged?.();
      onClose();
      router.refresh();
    });
  }

  function handleNotifyCustomer() {
    setError(null);
    if (!isStarted) {
      setError("Click Start before entering the quantity.");
      return;
    }
    const qty = Number(stageQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError(`${stageName} quantity must be greater than 0.`);
      return;
    }
    if (qty !== orderedQty) {
      setError(
        `${stageName} quantity must match the ordered quantity (${orderedQty}).`
      );
      return;
    }
    startTransition(async () => {
      const result = await doneStage(order.order_id, qty);
      if (result.error) {
        setError(result.error);
        return;
      }
      setStageQty("");
      onChanged?.();
      onClose();
      router.refresh();
    });
  }

  function handleRemake() {
    setError(null);
    startTransition(async () => {
      const result = await remakeMockUp(order.order_id);
      if (result.error) {
        setError(result.error);
        return;
      }
      onChanged?.();
      router.refresh();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">
            Order #{order.order_id} Production
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg px-2.5 py-1 text-xl leading-none text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            ×
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="rounded-xl bg-zinc-900 px-4 py-3 text-white">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
              STATUS
            </p>
            <p className="text-base font-bold">
              {isStarted ? "Under Process" : prettyStatus(order.status)}
            </p>
            {isStarted ? (
              <p className="text-xs text-zinc-300">
                Stage: {prettyStatus(order.status)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSewing ? (
              savedSewerAssignment && !showSewerForm ? (
                <>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setShowSewerForm(true)}
                    className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                  >
                    Edit Assignment
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={handleDone}
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    Done
                  </button>
                </>
              ) : showSewerForm ? null : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setShowSewerForm(true)}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                >
                  Assign Sewer
                </button>
              )
            ) : !isStarted ? (
              <button
                type="button"
                disabled={pending}
                onClick={handleStart}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Start
              </button>
            ) : isSimpleStage ? (
              <button
                type="button"
                disabled={pending}
                onClick={handleDone}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {simpleDoneLabel}
              </button>
            ) : isQuantityStage ? (
              <button
                type="button"
                disabled={pending}
                onClick={handleNotifyCustomer}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                Notify Customer
              </button>
            ) : isApproved ? (
              <button
                type="button"
                disabled={pending || namingIncomplete}
                onClick={handleDone}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                disabled={pending || namingIncomplete}
                onClick={handleReview}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
              >
                Review
              </button>
            )}
          </div>
        </div>

        {error ? (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="grid gap-5 md:grid-cols-2">
          {/* Middle-left: image preview and upload (or quantity for mass printing) */}
          <div className="space-y-3">
            {isSewing ? (
              <>
                <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  Sewing Assignment
                </p>
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-gray-50 p-4">
                  {savedSewerAssignment && !showSewerForm ? (
                    <>
                      <p className="text-sm font-semibold text-zinc-900">
                        Assigned Sewers
                      </p>
                      <ul className="space-y-1">
                        {savedSewerAssignment.sewers.map((entry, index) => (
                          <li
                            key={`${entry.name}-${index}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-sm ring-1 ring-zinc-200"
                          >
                            <span className="font-medium text-zinc-800">
                              {entry.name}
                            </span>
                            <span className="text-zinc-600">
                              {entry.quantity} pcs
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-sm font-medium text-green-700">
                        Total assigned: {savedSewerAssignment.total} /{" "}
                        {orderedQty}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Click Done to finish Sewing and send the order to
                        Packaging.
                      </p>
                    </>
                  ) : showSewerForm ? (
                    <>
                      <div className="space-y-1">
                        <label
                          htmlFor={`sewer-count-${order.order_id}`}
                          className="block text-sm font-medium text-zinc-700"
                        >
                          Number of sewers
                        </label>
                        <input
                          id={`sewer-count-${order.order_id}`}
                          type="number"
                          min={1}
                          max={orderedQty > 0 ? orderedQty : undefined}
                          step={1}
                          value={sewerCount}
                          onChange={(event) =>
                            handleSewerCountChange(event.target.value)
                          }
                          disabled={pending}
                          placeholder="Enter how many sewers"
                          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50"
                        />
                      </div>

                      {sewerRows.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-zinc-700">
                            Sewer Names and Items to Sew
                          </p>
                          {sewerRows.map((row, index) => (
                            <div
                              key={index}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <span className="w-16 shrink-0 text-sm font-semibold text-zinc-700">
                                Sewer #{index + 1}
                              </span>
                              <input
                                type="text"
                                value={row.name}
                                onChange={(event) =>
                                  setSewerName(index, event.target.value)
                                }
                                disabled={pending}
                                aria-label={`Sewer ${index + 1} name`}
                                placeholder="Sewer name"
                                className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2 py-1.5 text-sm disabled:opacity-50"
                              />
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={row.quantity}
                                onChange={(event) =>
                                  setSewerQuantity(index, event.target.value)
                                }
                                disabled={pending}
                                aria-label={`Sewer ${index + 1} items to sew`}
                                placeholder="Items"
                                className="w-24 rounded-lg border border-zinc-300 px-2 py-1.5 text-right text-sm disabled:opacity-50"
                              />
                              <span className="text-xs text-zinc-500">pcs</span>
                            </div>
                          ))}
                          <p
                            className={
                              sewerTotal === orderedQty
                                ? "text-sm font-medium text-green-700"
                                : "text-sm font-medium text-amber-600"
                            }
                          >
                            Total assigned: {sewerTotal} / {orderedQty}
                          </p>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={handleAssignSewers}
                          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                        >
                          Save Assignment
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            setShowSewerForm(false);
                            setError(null);
                            if (savedSewerAssignment) {
                              setSewerCount(
                                String(savedSewerAssignment.sewers.length)
                              );
                              setSewerRows(
                                savedSewerAssignment.sewers.map((entry) => ({
                                  name: entry.name,
                                  quantity: String(entry.quantity),
                                }))
                              );
                            } else {
                              setSewerCount("");
                              setSewerRows([]);
                            }
                          }}
                          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-100"
                        >
                          Cancel
                        </button>
                      </div>
                      <p className="text-xs text-zinc-500">
                        Enter how many sewers will work on this order. Give each
                        sewer a name and the number of items to sew. The total
                        must match the ordered quantity ({orderedQty}).
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-zinc-900">
                        No sewers assigned yet.
                      </p>
                      <p className="text-xs text-zinc-500">
                        No image upload is needed for Sewing. Click Assign Sewer
                        to add sewers and balance the items.
                      </p>
                    </>
                  )}
                </div>
              </>
            ) : isSimpleStage ? (
              <>
                <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  {stageName}
                </p>
                <div className="space-y-2 rounded-xl border border-zinc-200 bg-gray-50 p-4">
                  {isDelivery ? (
                    <>
                      <p className="text-sm font-medium text-zinc-700">
                        {order.delivery_type}
                        {order.delivery_address
                          ? ` — ${order.delivery_address}`
                          : ""}
                      </p>
                      {isStarted ? (
                        <div className="space-y-1 rounded-lg border border-zinc-200 bg-white p-3">
                          <p className="text-sm text-zinc-700">
                            <span className="font-medium">Quantity:</span>{" "}
                            {orderedQty} pcs
                          </p>
                          <p className="text-sm text-zinc-700">
                            <span className="font-medium">Total cost:</span>{" "}
                            <span className="font-semibold text-zinc-900">
                              {formatPeso(order.total_amount)}
                            </span>
                          </p>
                          <div className="space-y-1">
                            <label
                              htmlFor={`amount-paid-${order.order_id}`}
                              className="block text-sm font-medium text-zinc-700"
                            >
                              Amount paid
                            </label>
                            <input
                              id={`amount-paid-${order.order_id}`}
                              type="number"
                              min={0}
                              step="0.01"
                              value={amountPaid}
                              onChange={(event) => setAmountPaid(event.target.value)}
                              disabled={pending}
                              placeholder="Enter amount paid"
                              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50"
                            />
                            {Number(amountPaid) > Number(order.total_amount) ? (
                              <p className="text-sm font-medium text-green-700">
                                Change: {formatPeso(Number(amountPaid) - Number(order.total_amount))}
                              </p>
                            ) : null}
                          </div>
                          <p className="text-sm text-zinc-700">
                            <span className="font-medium">Payment:</span>{" "}
                            <span
                              className={
                                isPaid
                                  ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800"
                                  : paymentStatus === "UNPAID"
                                    ? "rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800"
                                    : "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                              }
                            >
                              {isPaid
                                ? "Paid"
                                : paymentStatus === "UNPAID"
                                  ? "Unpaid"
                                  : order.payment_status}
                            </span>
                          </p>
                        </div>
                      ) : null}
                      <p className="text-xs text-zinc-500">
                        No image upload and no customer approval are needed.
                        Click {simpleDoneLabel} to finish this order.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      No image upload and no customer approval are needed. Pack
                      the order, then click Done to send it to Delivery.
                    </p>
                  )}
                  {!isStarted ? (
                    <p className="text-xs text-zinc-500">
                      Click Start to enable the action.
                    </p>
                  ) : null}
                </div>
              </>
            ) : isQuantityStage ? (
              <>
                <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  {stageName} Quantity
                </p>
                <div className="space-y-2 rounded-xl border border-zinc-200 bg-gray-50 p-4">
                  <label
                    htmlFor={`stage-qty-${order.order_id}`}
                    className="block text-sm font-medium text-zinc-700"
                  >
                    {qtyFieldLabel}
                  </label>
                  <input
                    id={`stage-qty-${order.order_id}`}
                    type="number"
                    min={1}
                    value={stageQty}
                    onChange={(event) => setStageQty(event.target.value)}
                    disabled={!isStarted || pending}
                    placeholder="Enter quantity"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <p className="text-xs text-zinc-500">
                    No image upload and no customer approval are needed. Click
                    Notify Customer to send this order to {nextStageName}.
                  </p>
                  {!isStarted ? (
                    <p className="text-xs text-zinc-500">
                      Click Start to enable the quantity.
                    </p>
                  ) : null}
                </div>
              </>
            ) : isNamingSizing ? (
              <>
                <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  Naming &amp; Sizing Details
                </p>
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-gray-50 p-4">
                  <p className="text-sm font-semibold text-zinc-900">
                    Ordered Quantity: {orderedQty} pcs
                  </p>

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-zinc-700">
                      Size Breakdown
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {SIZE_OPTIONS.map((size) => (
                        <label
                          key={size}
                          className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5"
                        >
                          <span className="text-sm font-semibold text-zinc-700">
                            {size}
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={sizeCounts[size] ?? ""}
                            onChange={(event) =>
                              setSizeCount(size, event.target.value)
                            }
                            disabled={!isStarted || pending}
                            aria-label={`${size} quantity`}
                            placeholder="0"
                            className="w-16 rounded-md border border-zinc-300 px-2 py-1 text-right text-sm disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </label>
                      ))}
                    </div>
                    <p
                      className={
                        totalAssigned === orderedQty
                          ? "text-sm font-medium text-green-700"
                          : "text-sm font-medium text-amber-600"
                      }
                    >
                      Total assigned: {totalAssigned} / {orderedQty}
                    </p>
                  </div>

                  {pieceViews.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-zinc-700">
                        Per-Piece Naming &amp; Numbering
                      </p>
                      <div className="space-y-2">
                        {pieceViews.map(({ index, size, rowIndex }) => {
                          const row = pieceRows[size]?.[rowIndex] ?? {
                            name: "",
                            number: "",
                          };
                          return (
                            <div
                              key={`${size}-${rowIndex}`}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <span className="w-20 shrink-0 text-sm font-semibold text-zinc-700">
                                #{index} — {size}
                              </span>
                              <input
                                type="text"
                                value={row.name}
                                onChange={(event) =>
                                  updatePiece(size, rowIndex, {
                                    name: event.target.value,
                                  })
                                }
                                disabled={!isStarted || pending}
                                aria-label={`Piece ${index} name`}
                                placeholder="Name"
                                className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                              />
                              <input
                                type="text"
                                inputMode="numeric"
                                value={row.number}
                                onChange={(event) =>
                                  updatePiece(size, rowIndex, {
                                    number: event.target.value,
                                  })
                                }
                                disabled={!isStarted || pending}
                                aria-label={`Piece ${index} number`}
                                placeholder={
                                  isJersey
                                    ? "Number"
                                    : "Jersey number (optional)"
                                }
                                className="w-36 rounded-lg border border-zinc-300 px-2 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {!isJersey ? (
                    <div className="space-y-1">
                      <label
                        htmlFor={`naming-notes-${order.order_id}`}
                        className="block text-sm font-medium text-zinc-700"
                      >
                        Notes (optional)
                      </label>
                      <textarea
                        id={`naming-notes-${order.order_id}`}
                        value={namingNotes}
                        onChange={(event) =>
                          setNamingNotes(event.target.value)
                        }
                        disabled={!isStarted || pending}
                        rows={2}
                        placeholder="Add notes (optional)"
                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>
                  ) : null}

                  <p className="text-xs text-zinc-500">
                    No image upload is needed. Click Review to send these
                    details to the customer for approval.
                  </p>
                  {!isStarted ? (
                    <p className="text-xs text-zinc-500">
                      Click Start to enable the details.
                    </p>
                  ) : null}
                  {stage.approved ? (
                    <p className="rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
                      Customer approved this stage. Click Done to continue.
                    </p>
                  ) : stage.pendingReview ? (
                    <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">
                      Submitted. Waiting for the customer to review.
                    </p>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  Image
                </p>
            <div className="relative flex min-h-64 items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-gray-50">
              {uploadUrl ? (
                <>
                  <img
                    src={uploadUrl}
                    alt={`Stage image for order ${order.order_id}`}
                    className="max-h-80 w-auto object-contain"
                  />
                  {isRejected && localPreview === null ? (
                    <>
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-red-500/10">
                        <span className="text-7xl font-black text-red-600 drop-shadow">
                          ❌
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowRejection((value) => !value)}
                        className="absolute left-2 top-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        Rejected
                      </button>
                    </>
                  ) : null}
                </>
              ) : (
                <p className="px-4 text-center text-sm text-zinc-500">
                  No image yet.
                </p>
              )}
            </div>

            {isRejected && localPreview === null ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                <button
                  type="button"
                  onClick={() => setShowRejection((value) => !value)}
                  className="font-semibold underline"
                >
                  Customer rejected
                </button>{" "}
                {showRejection ? (
                  <span>{stage.rejectionComment || "No comment given."}</span>
                ) : (
                  <span className="text-red-600">(click to see comment)</span>
                )}
              </div>
            ) : null}

            {isRejected && order.status === "TEST_PRINTING" ? (
              <button
                type="button"
                disabled={pending}
                onClick={handleRemake}
                className="w-full rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Remake Mock Up
              </button>
            ) : null}

            <div className="space-y-2">
              <label
                htmlFor={`stage-upload-${order.order_id}`}
                className="block text-sm font-medium text-zinc-700"
              >
                {uploadLabel}
              </label>
              <input
                id={`stage-upload-${order.order_id}`}
                ref={fileInputRef}
                type="file"
                accept="image/*"
                disabled={!isStarted || pending}
                onChange={(event) =>
                  pickFile(event.target.files?.[0] ?? null)
                }
                className="block w-full text-sm disabled:cursor-not-allowed disabled:opacity-50"
              />
              {localPreview ? (
                <div className="flex items-center gap-2">
                  <img
                    src={localPreview}
                    alt="Selected image preview"
                    className="h-12 w-12 rounded border border-zinc-200 object-cover"
                  />
                  <p className="text-sm font-medium text-green-700">
                    Ready to submit.
                  </p>
                </div>
              ) : null}
              <input
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={!isStarted || pending}
                placeholder="Optional note"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              />
              {!isStarted ? (
                <p className="text-xs text-zinc-500">
                  Click Start to enable the upload.
                </p>
              ) : null}
              {stage.approved ? (
                <p className="rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
                  Customer approved this stage. Click Done to continue.
                </p>
              ) : stage.pendingReview ? (
                <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700">
                  Uploaded. Waiting for the customer to review.
                </p>
              ) : null}
            </div>
              </>
            )}
          </div>

          {/* Middle-right: customer, delivery, items, history */}
          <div className="space-y-4">
            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">
                Customer &amp; Delivery
              </h3>
              <p className="text-sm">
                <span className="font-medium">Name:</span>{" "}
                {order.customer_name}
              </p>
              {order.customer_email ? (
                <p className="text-sm">
                  <span className="font-medium">Email:</span>{" "}
                  {order.customer_email}
                </p>
              ) : null}
              <p className="text-sm">
                <span className="font-medium">Delivery:</span>{" "}
                {order.delivery_type}
              </p>
              {order.delivery_address ? (
                <p className="text-sm">
                  <span className="font-medium">Address:</span>{" "}
                  {order.delivery_address}
                </p>
              ) : null}
              <p className="text-sm">
                <span className="font-medium">Payment:</span>{" "}
                {order.payment_status}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">
                Items
              </h3>
              {itemSummary ? (
                <p className="mb-1 text-sm font-medium text-zinc-800">
                  {itemSummary}
                </p>
              ) : null}
              {order.notes ? (
                <p className="mb-2 whitespace-pre-line text-sm text-zinc-700">
                  {order.notes}
                </p>
              ) : (
                <p className="mb-2 text-sm text-zinc-500">No item details.</p>
              )}
              <p className="text-base font-bold">
                Total: {formatPeso(order.total_amount)}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-zinc-500">
                Status History
              </h3>
              <div className="max-h-64 overflow-y-auto pr-1">
                <StatusHistory history={history} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
