"use client";

import { useEffect, useMemo, useState } from "react";
import Modal from "./Modal";
import type { CatalogDTO, OrderDTO } from "@/app/lib/types";
import { formatMoney } from "@/app/lib/types";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export default function OrderModal({
  open,
  onClose,
  onSaved,
  role,
  editOrder,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  role: string;
  editOrder?: OrderDTO | null;
}) {
  const [catalog, setCatalog] = useState<CatalogDTO | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [fabricId, setFabricId] = useState("");
  const [placementId, setPlacementId] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [customText, setCustomText] = useState("");
  const [designImageUrl, setDesignImageUrl] = useState("");
  const [deliveryType, setDeliveryType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/catalog")
      .then((res) => res.json())
      .then((data) => setCatalog(data))
      .catch(() => setError("Could not load products."));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editOrder) {
      const item = editOrder.items[0];
      setCustomerId(String(editOrder.customerId));
      setProductId(String(item?.productId ?? ""));
      setVariantId(String(item?.variantId ?? ""));
      setFabricId(String(item?.fabricId ?? ""));
      setPlacementId(String(item?.placementId ?? ""));
      setQuantity(String(item?.quantity ?? 1));
      setCustomText(item?.customText ?? "");
      setDesignImageUrl(item?.designImageUrl ?? "");
      setDeliveryType(editOrder.deliveryType);
      setDeliveryAddress(editOrder.deliveryAddress ?? "");
      setNotes(editOrder.notes ?? "");
    } else {
      setCustomerId("");
      setProductId("");
      setVariantId("");
      setFabricId("");
      setPlacementId("");
      setQuantity("10");
      setCustomText("");
      setDesignImageUrl("");
      setDeliveryType("PICKUP");
      setDeliveryAddress("");
      setNotes("");
    }
  }, [open, editOrder]);

  const product = useMemo(
    () => catalog?.products.find((p) => String(p.productId) === productId),
    [catalog, productId]
  );
  const variant = useMemo(
    () => product?.variants.find((v) => String(v.variantId) === variantId),
    [product, variantId]
  );
  const unitPrice =
    product && variant ? Number(product.basePrice) + Number(variant.priceAdjustment) : product ? Number(product.basePrice) : 0;
  const qtyNum = Math.max(0, Number(quantity) || 0);
  const total = unitPrice * qtyNum;

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError("Image must be 6 MB or smaller.");
      return;
    }
    try {
      setDesignImageUrl(await readFileAsDataUrl(file));
    } catch {
      setError("Could not read the selected image.");
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (role === "MANAGER" && !editOrder && !customerId) {
      setError("Please select a customer.");
      return;
    }
    if (!productId) {
      setError("Please select a product.");
      return;
    }
    if (qtyNum < 1) {
      setError("Quantity must be at least 1.");
      return;
    }
    if (deliveryType === "DELIVERY" && !deliveryAddress.trim()) {
      setError("Delivery address is required.");
      return;
    }

    const payload = {
      customerId: customerId ? Number(customerId) : undefined,
      deliveryType,
      deliveryAddress,
      notes,
      items: [
        {
          productId: Number(productId),
          variantId: variantId || null,
          fabricId: fabricId || null,
          placementId: placementId || null,
          quantity: qtyNum,
          customText,
          designImageUrl: designImageUrl || null,
        },
      ],
    };

    setSaving(true);
    const res = await fetch(
      editOrder ? `/api/orders/${editOrder.orderId}` : "/api/orders",
      {
        method: editOrder ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save order.");
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editOrder ? `Modify Order #${editOrder.orderId}` : "Create Order"}
      wide
    >
      <form onSubmit={submit} className="space-y-4">
        {role === "MANAGER" && !editOrder && (
          <div>
            <label className="text-sm font-medium text-slate-700">Customer</label>
            <select
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                const c = catalog?.customers.find(
                  (x) => String(x.customerId) === e.target.value
                );
                if (c?.address) setDeliveryAddress(c.address);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select customer</option>
              {catalog?.customers.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.user.name} ({c.user.email})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-slate-700">Product</label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setVariantId("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select product</option>
              {catalog?.products.map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.productName} · {formatMoney(p.basePrice)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Size / Color</label>
            <select
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              disabled={!product}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            >
              <option value="">Select variant</option>
              {product?.variants.map((v) => (
                <option key={v.variantId} value={v.variantId}>
                  {v.size} / {v.color} (+{formatMoney(v.priceAdjustment)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Fabric / GSM</label>
            <select
              value={fabricId}
              onChange={(e) => setFabricId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select fabric</option>
              {catalog?.fabrics.map((f) => (
                <option key={f.fabricId} value={f.fabricId}>
                  {f.fabricName} ({f.gsm} GSM)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Print Placement</label>
            <select
              value={placementId}
              onChange={(e) => setPlacementId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select placement</option>
              {catalog?.placements.map((p) => (
                <option key={p.placementId} value={p.placementId}>
                  {p.placementName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Quantity</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Custom Text (optional)</label>
            <input
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="e.g. Company name"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">Upload Design (optional)</label>
          <input
            type="file"
            accept="image/*"
            onChange={onFileChange}
            className="mt-1 block w-full text-sm text-slate-600"
          />
          {designImageUrl && (
            <div className="mt-2 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={designImageUrl}
                alt="Design preview"
                className="h-20 w-20 rounded-lg border object-cover"
              />
              <button
                type="button"
                onClick={() => setDesignImageUrl("")}
                className="text-xs text-red-600 hover:underline"
              >
                Remove image
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-slate-700">Delivery Type</label>
            <select
              value={deliveryType}
              onChange={(e) => setDeliveryType(e.target.value as "PICKUP" | "DELIVERY")}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="PICKUP">Pickup</option>
              <option value="DELIVERY">Delivery</option>
            </select>
          </div>
          {deliveryType === "DELIVERY" && (
            <div>
              <label className="text-sm font-medium text-slate-700">Delivery Address</label>
              <input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
          <div className="text-sm text-slate-600">
            Unit price: <strong>{formatMoney(unitPrice)}</strong> × {qtyNum}
          </div>
          <div className="text-lg font-bold text-slate-900">
            Total: {formatMoney(total)}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : editOrder ? "Save Changes" : "Place Order"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
