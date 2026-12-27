"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createOrder } from "@/app/actions/customer-orders";
import { createOrderForCustomer } from "@/app/actions/staff-orders";
import { formatMoney } from "@/lib/workflow";
import type { DeliveryType, FabricRecord, ProductRecord } from "@/lib/types";

export function NewOrderForm({
  products,
  fabrics,
  onSuccess,
  withCustomerName = false,
  variant = "default",
}: {
  products: ProductRecord[];
  fabrics: FabricRecord[];
  onSuccess?: () => void;
  withCustomerName?: boolean;
  variant?: "default" | "customer";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [productId, setProductId] = useState<string>("");
  const [fabricId, setFabricId] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("1");
  const [notes, setNotes] = useState("");
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("PICKUP");
  const [location, setLocation] = useState("");
  const [design, setDesign] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.product_id === Number(productId)) ?? null,
    [products, productId]
  );

  const qtyNumber = Math.max(0, Math.floor(Number(quantity) || 0));
  const total = selectedProduct ? Number(selectedProduct.base_price) * qtyNumber : 0;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (withCustomerName && !customerName.trim()) {
      setError("Enter the name of who ordered.");
      return;
    }
    if (!selectedProduct) {
      setError("Choose a product.");
      return;
    }
    if (!fabricId) {
      setError("Choose a fabric.");
      return;
    }
    if (qtyNumber < 1) {
      setError("Quantity must be at least 1.");
      return;
    }
    if (deliveryType === "DELIVERY" && !location.trim()) {
      setError("Location is required for delivery.");
      return;
    }

    startTransition(async () => {
      let designUrl: string | undefined;
      if (design) {
        const fd = new FormData();
        fd.append("file", design);
        fd.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!);

        const res = await fetch(
          `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
          { method: "POST", body: fd }
        );
        const data = (await res.json()) as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (!res.ok || !data.secure_url) {
          setError(data.error?.message ?? "Design upload failed.");
          return;
        }
        designUrl = data.secure_url;
      }

      const orderInput = {
        productId: selectedProduct.product_id,
        fabricId: Number(fabricId),
        quantity: qtyNumber,
        notes,
        deliveryType,
        deliveryAddress: location,
        designUrl,
      };
      const result = withCustomerName
        ? await createOrderForCustomer({ ...orderInput, customerName })
        : await createOrder(orderInput);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/customer/orders");
      }
      router.refresh();
    });
  }

  const isCustomer = variant === "customer";

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-4 ${isCustomer ? "tl-new-order-form" : ""}`}
    >
      {withCustomerName ? (
        <div>
          <label
            htmlFor="customerName"
            className="mb-1 block text-sm font-medium"
          >
            Name of who ordered
          </label>
          <input
            id="customerName"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            required
            placeholder="Customer name"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="product" className="mb-1 block text-sm font-medium">
            Product
          </label>
          <select
            id="product"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select product</option>
            {products.map((product) => (
              <option key={product.product_id} value={product.product_id}>
                {product.product_name} ({product.category}) - PHP{" "}
                {formatMoney(product.base_price)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="fabric" className="mb-1 block text-sm font-medium">
            Fabric
          </label>
          <select
            id="fabric"
            value={fabricId}
            onChange={(event) => setFabricId(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select fabric</option>
            {fabrics.map((fabric) => (
              <option key={fabric.fabric_id} value={fabric.fabric_id}>
                {fabric.fabric_name}
                {fabric.gsm ? ` (${fabric.gsm} GSM)` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="quantity" className="mb-1 block text-sm font-medium">
            Quantity
          </label>
          <input
            id="quantity"
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="deliveryType"
            className="mb-1 block text-sm font-medium"
          >
            Delivery type
          </label>
          <select
            id="deliveryType"
            value={deliveryType}
            onChange={(event) =>
              setDeliveryType(event.target.value as DeliveryType)
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
          >
            <option value="PICKUP">Pickup</option>
            <option value="DELIVERY">Deliver</option>
          </select>
        </div>
      </div>

      {deliveryType === "DELIVERY" ? (
        <div>
          <label htmlFor="location" className="mb-1 block text-sm font-medium">
            Location
          </label>
          <textarea
            id="location"
            rows={2}
            required
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
      ) : null}

      <div>
        <label htmlFor="design" className="mb-1 block text-sm font-medium">
          Design reference image (optional)
        </label>
        <label className="tl-upload-area" htmlFor="design">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Selected design preview"
              className="tl-upload-preview"
            />
          ) : (
            <>
              <span style={{ fontSize: 28, color: "var(--tl-primary-soft)" }}>
                ⤒
              </span>
              <span className="tl-upload-hint">
                Tap to choose an image
              </span>
            </>
          )}
          <input
            id="design"
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setDesign(file);
              if (previewUrl) URL.revokeObjectURL(previewUrl);
              setPreviewUrl(file ? URL.createObjectURL(file) : null);
            }}
          />
        </label>
        {design ? (
          <p className="tl-upload-filename">{design.name}</p>
        ) : null}
        <p className="tl-upload-hint">
          {withCustomerName
            ? "Every order starts with a mock up for the customer to review. You can add a design reference image to help the designer."
            : "Every order starts with a mock up for your review. You can add a design reference image to help the designer."}
        </p>
      </div>

      <div>
        <label htmlFor="notes" className="mb-1 block text-sm font-medium">
          Notes (size, color, design instructions)
        </label>
        <textarea
          id="notes"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
      </div>

      <p className="text-right text-base font-bold">
        Estimated total: PHP {formatMoney(total)}
      </p>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
      >
        {pending ? "Placing order..." : "Place order"}
      </button>
    </form>
  );
}
