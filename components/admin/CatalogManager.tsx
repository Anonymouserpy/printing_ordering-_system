"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteFabric,
  saveFabric,
  saveProduct,
  setProductActive,
} from "@/app/actions/admin";
import { formatMoney } from "@/lib/workflow";
import type { FabricRecord, ProductRecord } from "@/lib/types";

type ProductModalState =
  | { type: "product"; mode: "add" }
  | { type: "product"; mode: "edit"; product: ProductRecord };

type FabricModalState =
  | { type: "fabric"; mode: "add" }
  | { type: "fabric"; mode: "edit"; fabric: FabricRecord };

type ModalState = ProductModalState | FabricModalState | null;

export function CatalogManager({
  products,
  fabrics,
}: {
  products: ProductRecord[];
  fabrics: FabricRecord[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);

  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [fabricName, setFabricName] = useState("");
  const [fabricGsm, setFabricGsm] = useState("");

  useEffect(() => {
    if (!modal) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setModal(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal]);

  function openAddProduct() {
    setError(null);
    setMessage(null);
    setProductName("");
    setProductCategory("");
    setProductPrice("");
    setProductDescription("");
    setModal({ type: "product", mode: "add" });
  }

  function openEditProduct(product: ProductRecord) {
    setError(null);
    setMessage(null);
    setProductName(product.product_name);
    setProductCategory(product.category);
    setProductPrice(String(product.base_price));
    setProductDescription(product.description ?? "");
    setModal({ type: "product", mode: "edit", product });
  }

  function openAddFabric() {
    setError(null);
    setMessage(null);
    setFabricName("");
    setFabricGsm("");
    setModal({ type: "fabric", mode: "add" });
  }

  function openEditFabric(fabric: FabricRecord) {
    setError(null);
    setMessage(null);
    setFabricName(fabric.fabric_name);
    setFabricGsm(String(fabric.gsm ?? ""));
    setModal({ type: "fabric", mode: "edit", fabric });
  }

  function handleSaveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal || modal.type !== "product") return;
    setError(null);
    setMessage(null);
    const productId = modal.mode === "edit" ? modal.product.product_id : undefined;
    startTransition(async () => {
      const result = await saveProduct({
        productId,
        name: productName,
        category: productCategory,
        price: Number(productPrice),
        description: productDescription,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(productId ? "Product updated." : "Product added.");
      setModal(null);
      router.refresh();
    });
  }

  function handleToggleProduct(product: ProductRecord) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await setProductActive(
        product.product_id,
        !product.is_active
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(
        `${product.product_name} is now ${
          product.is_active ? "hidden" : "active"
        }.`
      );
      router.refresh();
    });
  }

  function handleSaveFabric(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal || modal.type !== "fabric") return;
    setError(null);
    setMessage(null);
    const fabricId = modal.mode === "edit" ? modal.fabric.fabric_id : undefined;
    startTransition(async () => {
      const result = await saveFabric({
        fabricId,
        name: fabricName,
        gsm: Number(fabricGsm),
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(fabricId ? "Fabric updated." : "Fabric added.");
      setModal(null);
      router.refresh();
    });
  }

  function handleDeleteFabric(fabric: FabricRecord) {
    if (
      !window.confirm(`Delete fabric "${fabric.fabric_name}"?`)
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await deleteFabric(fabric.fabric_id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(`Fabric "${fabric.fabric_name}" deleted.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
          <div>
            <h2 className="text-base font-bold">Products</h2>
            <p className="text-xs text-zinc-500">
              {products.length} product{products.length === 1 ? "" : "s"} total
              {" · "}
              {products.filter((product) => product.is_active).length} active
            </p>
          </div>
          <button
            type="button"
            onClick={openAddProduct}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
          >
            + Add Product
          </button>
        </div>

        {products.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">
            No products yet. Use the Add Product button to create one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Base price</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((product) => (
                  <tr key={product.product_id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-900">
                        {product.product_name}
                      </p>
                      {product.description ? (
                        <p className="text-xs text-zinc-500">
                          {product.description}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {product.category}
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      PHP {formatMoney(product.base_price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          product.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-zinc-200 text-zinc-600"
                        }`}
                      >
                        {product.is_active ? "Active" : "Hidden"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => openEditProduct(product)}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleToggleProduct(product)}
                          className={`rounded-lg px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50 ${
                            product.is_active
                              ? "bg-red-600 hover:bg-red-700"
                              : "bg-green-600 hover:bg-green-700"
                          }`}
                        >
                          {product.is_active ? "Hide" : "Show"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
          <div>
            <h2 className="text-base font-bold">Fabrics</h2>
            <p className="text-xs text-zinc-500">
              {fabrics.length} fabric{fabrics.length === 1 ? "" : "s"} total
            </p>
          </div>
          <button
            type="button"
            onClick={openAddFabric}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
          >
            + Add Fabric
          </button>
        </div>

        {fabrics.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">
            No fabrics yet. Use the Add Fabric button to create one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-2.5">Fabric</th>
                  <th className="px-4 py-2.5">GSM</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {fabrics.map((fabric) => (
                  <tr key={fabric.fabric_id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-semibold text-zinc-900">
                      {fabric.fabric_name}
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {fabric.gsm ? `${fabric.gsm} GSM` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => openEditFabric(fabric)}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleDeleteFabric(fabric)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </div>

      {modal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modal.type === "product" ? "Product" : "Fabric"}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold">
                {modal.type === "product"
                  ? modal.mode === "edit"
                    ? "Edit Product"
                    : "Add Product"
                  : modal.mode === "edit"
                    ? "Edit Fabric"
                    : "Add Fabric"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {modal.type === "product" ? (
              <form onSubmit={handleSaveProduct} className="space-y-4">
                <div>
                  <label
                    htmlFor="product-name"
                    className="mb-1 block text-sm font-medium"
                  >
                    Product name
                  </label>
                  <input
                    id="product-name"
                    value={productName}
                    onChange={(event) => setProductName(event.target.value)}
                    required
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="product-category"
                      className="mb-1 block text-sm font-medium"
                    >
                      Category
                    </label>
                    <input
                      id="product-category"
                      value={productCategory}
                      onChange={(event) =>
                        setProductCategory(event.target.value)
                      }
                      required
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="product-price"
                      className="mb-1 block text-sm font-medium"
                    >
                      Base price (PHP)
                    </label>
                    <input
                      id="product-price"
                      type="number"
                      min={0}
                      step="0.01"
                      value={productPrice}
                      onChange={(event) => setProductPrice(event.target.value)}
                      required
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="product-description"
                    className="mb-1 block text-sm font-medium"
                  >
                    Description (optional)
                  </label>
                  <textarea
                    id="product-description"
                    rows={3}
                    value={productDescription}
                    onChange={(event) =>
                      setProductDescription(event.target.value)
                    }
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                {error ? (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </p>
                ) : null}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                  >
                    {pending
                      ? "Saving..."
                      : modal.mode === "edit"
                        ? "Save product"
                        : "Add product"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveFabric} className="space-y-4">
                <div>
                  <label
                    htmlFor="fabric-name"
                    className="mb-1 block text-sm font-medium"
                  >
                    Fabric name
                  </label>
                  <input
                    id="fabric-name"
                    value={fabricName}
                    onChange={(event) => setFabricName(event.target.value)}
                    required
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fabric-gsm"
                    className="mb-1 block text-sm font-medium"
                  >
                    GSM
                  </label>
                  <input
                    id="fabric-gsm"
                    type="number"
                    min={1}
                    step="1"
                    value={fabricGsm}
                    onChange={(event) => setFabricGsm(event.target.value)}
                    required
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                {error ? (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </p>
                ) : null}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                  >
                    {pending
                      ? "Saving..."
                      : modal.mode === "edit"
                        ? "Save fabric"
                        : "Add fabric"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
