"use client";

import { useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import { useOrders } from "@/app/lib/useOrders";
import type { OrderDTO } from "@/app/lib/types";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function PackagingPage() {
  const user = useCurrentUser();
  const { orders, loading, refresh } = useOrders();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const unpacked = orders.filter((o) => o.status === "PACKAGING" && !o.packed);
  const packedDelivery = orders.filter((o) => o.status === "DELIVERY");
  const packedPickup = orders.filter(
    (o) => o.status === "PACKAGING" && o.packed && o.deliveryType === "PICKUP"
  );

  const canPack = user.role === "MANAGER" || user.role === "STAFF";

  async function act(orderId: number, action: "pack" | "deliver") {
    setError("");
    setBusyId(orderId);
    const res = await fetch(`/api/orders/${orderId}/production`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error ?? "Action failed.");
      return;
    }
    refresh();
  }

  if (!canPack) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Packaging is available to staff and managers.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Packaging</h1>
        <p className="text-sm text-slate-500">
          Any staff can pack unpacked orders and deliver packed delivery orders.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading orders...</p>
      ) : (
        <>
          <Section
            title={`Unpacked (${unpacked.length})`}
            empty="No orders waiting to be packed."
          >
            {unpacked.map((order) => (
              <OrderPackCard key={order.orderId} order={order}>
                <button
                  onClick={() => act(order.orderId, "pack")}
                  disabled={busyId === order.orderId}
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {busyId === order.orderId ? "Packing..." : "Pack"}
                </button>
              </OrderPackCard>
            ))}
          </Section>

          <Section
            title={`Packed - Delivery (${packedDelivery.length})`}
            empty="No packed delivery orders waiting to be delivered."
          >
            {packedDelivery.map((order) => (
              <OrderPackCard key={order.orderId} order={order}>
                <button
                  onClick={() => act(order.orderId, "deliver")}
                  disabled={busyId === order.orderId}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busyId === order.orderId ? "Delivering..." : "Deliver"}
                </button>
              </OrderPackCard>
            ))}
          </Section>

          <Section
            title={`Packed - Pickup (${packedPickup.length})`}
            empty="No packed pickup orders waiting for customer pickup."
          >
            {packedPickup.map((order) => (
              <OrderPackCard key={order.orderId} order={order}>
                <span className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  Waiting for customer pickup
                </span>
              </OrderPackCard>
            ))}
          </Section>
        </>
      )}
    </div>
  );
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const hasChildren = Array.isArray(children)
    ? children.length > 0
    : Boolean(children);
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold text-slate-900">{title}</h2>
      {hasChildren ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">{empty}</p>
      )}
    </section>
  );
}

function OrderPackCard({
  order,
  children,
}: {
  order: OrderDTO;
  children: React.ReactNode;
}) {
  const img = orderImage(order);
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-[10px] text-slate-400">No image</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-slate-900">Order #{order.orderId}</p>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {statusLabel(order.status)}
            </span>
          </div>
          <p className="text-sm text-slate-700">{order.customer.user.name}</p>
          <p className="text-xs text-slate-500">
            {order.status === "DELIVERY"
              ? `Deliver to: ${order.deliveryAddress || "-"}`
              : "Customer pickup"}
          </p>
          <p className="text-xs text-slate-500">
            {formatMoney(order.totalAmount)} · {formatDate(order.createdAt)}
          </p>
          <div className="mt-2">{children}</div>
        </div>
      </div>
    </div>
  );
}
