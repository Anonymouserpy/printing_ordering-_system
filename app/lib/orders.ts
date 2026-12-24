import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./db";

export const orderInclude = {
  customer: {
    include: {
      user: { select: { userId: true, name: true, email: true } },
    },
  },
  createdBy: { select: { userId: true, name: true, email: true, role: true } },
  items: {
    include: {
      product: true,
      variant: true,
      fabric: true,
      placement: true,
    },
  },
  approvals: {
    include: {
      approvedBy: { select: { userId: true, name: true, role: true } },
    },
    orderBy: { approvedAt: "asc" },
  },
  statusHistory: {
    include: {
      changedBy: { select: { userId: true, name: true, role: true } },
    },
    orderBy: { changedAt: "asc" },
  },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

export function serialize<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export async function getOrder(id: number) {
  return prisma.order.findUnique({
    where: { orderId: id },
    include: orderInclude,
  });
}

export async function listOrdersForUser(user: {
  id: number;
  role: string;
}) {
  return prisma.order.findMany({
    where: user.role === "CUSTOMER" ? { customer: { userId: user.id } } : undefined,
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
}

type RawItemInput = {
  productId?: number | string;
  variantId?: number | string | null;
  fabricId?: number | string | null;
  placementId?: number | string | null;
  quantity?: number | string;
  customText?: string | null;
  designImageUrl?: string | null;
};

export async function buildOrderItems(items: RawItemInput[]) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("At least one order item is required.");
  }

  const built: {
    productId: number;
    variantId: number | null;
    fabricId: number | null;
    placementId: number | null;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    customText: string | null;
    designImageUrl: string | null;
  }[] = [];

  for (const raw of items) {
    const productId = Number(raw.productId);
    const quantity = Number(raw.quantity);
    if (!Number.isFinite(productId)) throw new Error("A valid product is required.");
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Quantity must be at least 1.");
    }

    const product = await prisma.product.findUnique({
      where: { productId },
      include: { variants: true },
    });
    if (!product || !product.isActive) throw new Error("Selected product is not available.");

    let variantId: number | null = null;
    let variantAdjustment = 0;
    if (raw.variantId !== undefined && raw.variantId !== null && raw.variantId !== "") {
      const vid = Number(raw.variantId);
      const variant = product.variants.find((v) => v.variantId === vid);
      if (!variant) throw new Error("Selected variant does not belong to the product.");
      variantId = variant.variantId;
      variantAdjustment = Number(variant.priceAdjustment);
    }

    const fabricId =
      raw.fabricId !== undefined && raw.fabricId !== null && raw.fabricId !== ""
        ? Number(raw.fabricId)
        : null;
    const placementId =
      raw.placementId !== undefined && raw.placementId !== null && raw.placementId !== ""
        ? Number(raw.placementId)
        : null;

    if (fabricId !== null) {
      const fabric = await prisma.fabric.findUnique({ where: { fabricId } });
      if (!fabric) throw new Error("Selected fabric was not found.");
    }
    if (placementId !== null) {
      const placement = await prisma.printPlacement.findUnique({
        where: { placementId },
      });
      if (!placement) throw new Error("Selected placement was not found.");
    }

    const unitPrice = Number(product.basePrice) + variantAdjustment;
    built.push({
      productId: product.productId,
      variantId,
      fabricId,
      placementId,
      quantity,
      unitPrice,
      subtotal: unitPrice * quantity,
      customText: raw.customText ? String(raw.customText).trim() : null,
      designImageUrl: raw.designImageUrl ? String(raw.designImageUrl) : null,
    });
  }

  return built;
}
