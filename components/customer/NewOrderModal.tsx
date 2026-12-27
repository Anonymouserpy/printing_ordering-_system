"use client";

import { useEffect, useState } from "react";
import { NewOrderForm } from "@/components/customer/NewOrderForm";
import type { FabricRecord, ProductRecord } from "@/lib/types";

export type NewOrderModalVariant = "default" | "customer";

export function NewOrderModal({
  products,
  fabrics,
  withCustomerName = false,
  variant = "default",
}: {
  products: ProductRecord[];
  fabrics: FabricRecord[];
  withCustomerName?: boolean;
  variant?: NewOrderModalVariant;
}) {
  const [open, setOpen] = useState(false);
  const isCustomer = variant === "customer";

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          isCustomer
            ? "tl-button"
            : "rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
        }
      >
        + New Order
      </button>

      {open ? (
        isCustomer ? (
          <div
            className="tl-new-order-backdrop"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="New Order"
              onClick={(event) => event.stopPropagation()}
              className="tl-new-order-modal"
            >
              <div className="tl-new-order-head">
                <h2>New Order</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="tl-new-order-close"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <div className="tl-new-order-body">
                <NewOrderForm
                  products={products}
                  fabrics={fabrics}
                  withCustomerName={withCustomerName}
                  variant="customer"
                  onSuccess={() => setOpen(false)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="New Order"
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold">New Order</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <NewOrderForm
                products={products}
                fabrics={fabrics}
                withCustomerName={withCustomerName}
                onSuccess={() => setOpen(false)}
              />
            </div>
          </div>
        )
      ) : null}
    </>
  );
}