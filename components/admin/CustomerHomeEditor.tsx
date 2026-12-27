"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveCustomerHome } from "@/app/actions/admin-home";
import type { CustomerHomeContent } from "@/lib/customer-home";
import type { ShowcaseCategory } from "@/lib/showcase";

type ItemDraft = {
  id: string;
  name: string;
  description: string;
  image: string;
  fabric: string;
  print: string;
  placement: string;
  colorway: string;
};

type CollectionDraft = {
  id: string;
  caption: string;
  name: string;
  description: string;
  items: ItemDraft[];
};

function newItem(): ItemDraft {
  return {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `item-${Date.now()}-${Math.random()}`,
    name: "",
    description: "",
    image: "",
    fabric: "",
    print: "",
    placement: "",
    colorway: "",
  };
}

export function CustomerHomeEditor({
  initial,
}: {
  initial: CustomerHomeContent;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isFirstRender = useRef(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [collections, setCollections] = useState<CollectionDraft[]>(() =>
    initial.categories.map((c) => ({
      id: c.id,
      caption: c.caption,
      name: c.name,
      description: c.description,
      items: c.items.map((it) => ({
        id: it.id,
        name: it.name,
        description: it.description,
        image: it.image,
        fabric: it.fabric,
        print: it.print,
        placement: it.placement,
        colorway: it.colorway,
      })),
    }))
  );

  const [collectionModal, setCollectionModal] = useState<number | null>(null);
  const [addCollectionModal, setAddCollectionModal] = useState(false);
  const [newCaption, setNewCaption] = useState("");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [modal, setModal] = useState<{ ci: number; ii: number } | null>(null);

  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  function updateCollection(index: number, patch: Partial<CollectionDraft>) {
    setCollections((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...patch } : c))
    );
  }

  function removeCollection(index: number) {
    setCollections((prev) => prev.filter((_, i) => i !== index));
  }

  function addCollection() {
    const index = collections.length;
    const created: CollectionDraft = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `collection-${Date.now()}-${Math.random()}`,
      caption: newCaption.trim() || `COLLECTION ${String(index + 1).padStart(2, "0")}`,
      name: newName.trim(),
      description: newDescription.trim(),
      items: [],
    };
    setCollections((prev) => [...prev, created]);
    setNewCaption("");
    setNewName("");
    setNewDescription("");
    setAddCollectionModal(false);
  }

  function addItem(collectionIndex: number) {
    setCollections((prev) =>
      prev.map((c, i) =>
        i === collectionIndex
          ? { ...c, items: [...c.items, newItem()] }
          : c
      )
    );
  }

  function removeItem(collectionIndex: number, itemIndex: number) {
    setCollections((prev) =>
      prev.map((c, i) =>
        i === collectionIndex
          ? { ...c, items: c.items.filter((_, j) => j !== itemIndex) }
          : c
      )
    );
    setModal(null);
  }

  function updateItem(
    collectionIndex: number,
    itemIndex: number,
    patch: Partial<ItemDraft>
  ) {
    setCollections((prev) =>
      prev.map((c, i) =>
        i === collectionIndex
          ? {
              ...c,
              items: c.items.map((it, j) =>
                j === itemIndex ? { ...it, ...patch } : it
              ),
            }
          : c
      )
    );
  }

  async function handleUpload(
    file: File,
    collectionIndex: number,
    itemIndex: number,
    itemId: string
  ) {
    setError(null);
    setUploading((prev) => ({ ...prev, [itemId]: true }));
    try {
      const fd = new FormData();
      fd.append("file", file);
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
        throw new Error(data.error?.message ?? "Image upload failed.");
      }
      updateItem(collectionIndex, itemIndex, { image: data.secure_url });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    }
  }

  const modalItem =
    modal != null
      ? collections[modal.ci]?.items[modal.ii] ?? null
      : null;

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setError(null);
    const timer = setTimeout(() => {
      const content: CustomerHomeContent = {
        hero: initial.hero,
        categories: collections.map((c) => ({
          id: c.id,
          name: c.name,
          caption: c.caption,
          description: c.description,
          items: c.items.map((it) => ({
            id: it.id,
            name: it.name,
            category: c.id,
            description: it.description,
            image: it.image,
            fabric: it.fabric,
            print: it.print,
            placement: it.placement,
            colorway: it.colorway,
          })),
        })) as ShowcaseCategory[],
      };
      startTransition(async () => {
        try {
          await saveCustomerHome(content);
          setMessage("Changes saved.");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Save failed.");
        }
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [collections, initial.hero, router]);

  return (
    <div className="space-y-8">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {message}
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              Showcase Collections
            </h2>
            <p className="text-xs text-zinc-500">
              {collections.length} collection
              {collections.length === 1 ? "" : "s"} ·{" "}
              {collections.reduce((n, c) => n + c.items.length, 0)} items
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddCollectionModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
          >
            <span className="text-base leading-none">+</span> Add Collection
          </button>
        </div>

        <div className="space-y-4 p-6">
          {collections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-12 text-center">
              <p className="text-sm font-medium text-zinc-600">
                No collections yet
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Click &quot;Add Collection&quot; to create your first showcase.
              </p>
            </div>
          ) : null}

          {collections.map((collection, collectionIndex) => {
            return (
              <div
                key={collection.id}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-zinc-900">
                      {collection.name || "Untitled collection"}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {collection.caption || "No caption"} ·{" "}
                      {collection.items.length} item
                      {collection.items.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCollectionModal(collectionIndex)}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCollection(collectionIndex)}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Horizontal image row */}
                <div className="border-b border-zinc-100 bg-white px-5 py-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Images
                  </p>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {collection.items.length === 0 ? (
                      <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-xs text-zinc-400">
                        No images
                      </div>
                    ) : null}
                    {collection.items.map((item, itemIndex) => (
                      <div
                        key={item.id}
                        className="flex flex-shrink-0 flex-col gap-1"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setModal({ ci: collectionIndex, ii: itemIndex })
                          }
                          className="h-24 w-24 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 transition hover:ring-2 hover:ring-zinc-400"
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name || "Item"}
                              className="h-24 w-24 object-cover"
                            />
                          ) : (
                            <div className="flex h-24 w-24 flex-col items-center justify-center gap-1 text-zinc-400">
                              <span className="text-xl">🖼</span>
                            </div>
                          )}
                        </button>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setModal({ ci: collectionIndex, ii: itemIndex })
                            }
                            className="flex-1 rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              removeItem(collectionIndex, itemIndex)
                            }
                            className="flex-1 rounded-md border border-red-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        addItem(collectionIndex);
                        const newIndex =
                          collections[collectionIndex].items.length;
                        setModal({ ci: collectionIndex, ii: newIndex });
                      }}
                      className="flex h-24 w-24 flex-shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-100"
                    >
                      <span className="text-xl leading-none">+</span>
                      Add
                    </button>
                  </div>
                </div>


              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-end gap-3 text-sm text-zinc-500">
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700" />
            Saving…
          </span>
        ) : message ? (
          <span className="font-medium text-emerald-600">{message}</span>
        ) : (
          <span>Changes save automatically.</span>
        )}
      </div>

      {/* Item edit modal */}
      {modal != null && modalItem != null ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
              <h3 className="text-base font-bold text-zinc-900">
                Edit Item
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Close
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                <div className="h-32 w-32 flex-shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                  {modalItem.image ? (
                    <img
                      src={modalItem.image}
                      alt={modalItem.name || "Item"}
                      className="h-32 w-32 object-cover"
                    />
                  ) : (
                    <div className="flex h-32 w-32 flex-col items-center justify-center gap-1 text-zinc-400">
                      <span className="text-2xl">🖼</span>
                      <span className="text-[10px] font-medium">No image</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    ref={(el) => {
                      if (modal) fileInputs.current[modalItem.id] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && modal) {
                        handleUpload(file, modal.ci, modal.ii, modalItem.id);
                      }
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={!!uploading[modalItem.id]}
                    onClick={() => fileInputs.current[modalItem.id]?.click()}
                    className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-wait disabled:opacity-60"
                  >
                    {uploading[modalItem.id] ? "Uploading…" : "Upload Image"}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Name
                  </span>
                  <input
                    value={modalItem.name}
                    onChange={(e) =>
                      updateItem(modal.ci, modal.ii, { name: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Fabric
                  </span>
                  <input
                    value={modalItem.fabric}
                    onChange={(e) =>
                      updateItem(modal.ci, modal.ii, { fabric: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Print
                  </span>
                  <input
                    value={modalItem.print}
                    onChange={(e) =>
                      updateItem(modal.ci, modal.ii, { print: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Placement
                  </span>
                  <input
                    value={modalItem.placement}
                    onChange={(e) =>
                      updateItem(modal.ci, modal.ii, {
                        placement: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                  />
                </label>
                <label className="block text-sm sm:col-span-2">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Colorway
                  </span>
                  <input
                    value={modalItem.colorway}
                    onChange={(e) =>
                      updateItem(modal.ci, modal.ii, {
                        colorway: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                  />
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Description
                </span>
                <textarea
                  value={modalItem.description}
                  onChange={(e) =>
                    updateItem(modal.ci, modal.ii, {
                      description: e.target.value,
                    })
                  }
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>

              <div className="flex items-center justify-between gap-2 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (modal) removeItem(modal.ci, modal.ii);
                  }}
                  className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Remove Item
                </button>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {collectionModal != null && collections[collectionModal] ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCollectionModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
              <h3 className="text-base font-bold text-zinc-900">
                Edit Collection
              </h3>
              <button
                type="button"
                onClick={() => setCollectionModal(null)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Close
              </button>
            </div>
            <div className="space-y-4 p-6">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Caption
                </span>
                <input
                  value={collections[collectionModal].caption}
                  onChange={(e) =>
                    updateCollection(collectionModal, { caption: e.target.value })
                  }
                  placeholder="COLLECTION 01"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Name
                </span>
                <input
                  value={collections[collectionModal].name}
                  onChange={(e) =>
                    updateCollection(collectionModal, { name: e.target.value })
                  }
                  placeholder="Shorts"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Description
                </span>
                <textarea
                  value={collections[collectionModal].description}
                  onChange={(e) =>
                    updateCollection(collectionModal, {
                      description: e.target.value,
                    })
                  }
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <div className="flex justify-end border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setCollectionModal(null)}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {addCollectionModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setAddCollectionModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
              <h3 className="text-base font-bold text-zinc-900">
                Add Collection
              </h3>
              <button
                type="button"
                onClick={() => setAddCollectionModal(false)}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Close
              </button>
            </div>
            <div className="space-y-4 p-6">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Caption
                </span>
                <input
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="COLLECTION 01"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Name
                </span>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Shorts"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-zinc-700">
                  Description
                </span>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm transition focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-200"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setAddCollectionModal(false)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={addCollection}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  Add Collection
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}