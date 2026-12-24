export type Role = "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  productionRoles: string[];
  customerId?: number | null;
};

export type OrderItemDTO = {
  orderItemId: number;
  orderId: number;
  productId: number;
  variantId: number | null;
  fabricId: number | null;
  placementId: number | null;
  quantity: number;
  unitPrice: string | number;
  customText: string | null;
  designImageUrl: string | null;
  subtotal: string | number;
  product: { productId: number; productName: string; category: string };
  variant: { variantId: number; size: string; color: string } | null;
  fabric: { fabricId: number; fabricName: string; gsm: number } | null;
  placement: { placementId: number; placementName: string } | null;
};

export type ApprovalDTO = {
  approvalId: number;
  approvalType: string;
  decision: string;
  remarks: string | null;
  approvedAt: string;
  role: string;
  approvedBy: { userId: number; name: string; role: string };
};

export type HistoryDTO = {
  historyId: number;
  status: string;
  remarks: string | null;
  changedAt: string;
  roleUsed: string | null;
  changedBy: { userId: number; name: string; role: string };
};

export type OrderDTO = {
  orderId: number;
  customerId: number;
  createdById: number;
  orderDate: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  approvalStage: number;
  totalAmount: string | number;
  deliveryType: "PICKUP" | "DELIVERY";
  deliveryAddress: string | null;
  paymentStatus: string;
  notes: string | null;
  mockupImageUrl: string | null;
  testPrintImageUrl: string | null;
  reviewStage: string | null;
  reviewStatus: string | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  packed: boolean;
  packedAt: string | null;
  deliveredAt: string | null;
  massPrintQty: number | null;
  customer: {
    customerId: number;
    user: { userId: number; name: string; email: string };
  };
  createdBy: { userId: number; name: string; email: string; role: string };
  items: OrderItemDTO[];
  approvals: ApprovalDTO[];
  statusHistory: HistoryDTO[];
};

export type ProductDTO = {
  productId: number;
  productName: string;
  category: string;
  basePrice: string | number;
  description: string | null;
  variants: {
    variantId: number;
    size: string;
    color: string;
    stockQty: number;
    priceAdjustment: string | number;
  }[];
};

export type CatalogDTO = {
  products: ProductDTO[];
  fabrics: { fabricId: number; fabricName: string; gsm: number }[];
  placements: { placementId: number; placementName: string }[];
  customers: {
    customerId: number;
    userId: number;
    phone: string | null;
    address: string | null;
    user: { userId: number; name: string; email: string };
  }[];
  managers: { userId: number; name: string; email: string }[];
};

export const STATUS_LABELS: Record<string, string> = {
  PENDING_APPROVAL: "Pending 1st Approval",
  AWAITING_FINAL_APPROVAL: "Awaiting Final Approval",
  APPROVED: "Approved - Waiting Acceptance",
  MOCK_UP: "Mock Up",
  TEST_PRINTING: "Test Printing",
  MASS_PRINTING: "Mass Printing",
  HEAT_PRESSING: "Heat Pressing",
  CUTTING: "Cutting",
  SEWING: "Sewing",
  PACKAGING: "Packaging",
  DELIVERY: "Delivery",
  FINISHED: "Finished",
  CANCELLED: "Cancelled",
};

export const PROGRESS_STEPS = [
  { key: "MOCK_UP", label: "Mock Up" },
  { key: "TEST_PRINTING", label: "Test Printing" },
  { key: "MASS_PRINTING", label: "Mass Printing" },
  { key: "HEAT_PRESSING", label: "Heat Pressing" },
  { key: "CUTTING", label: "Cutting" },
  { key: "SEWING", label: "Sewing" },
  { key: "PACKAGING", label: "Packaging" },
];

export const STATUS_ORDER = [
  "PENDING_APPROVAL",
  "AWAITING_FINAL_APPROVAL",
  "APPROVED",
  "MOCK_UP",
  "TEST_PRINTING",
  "MASS_PRINTING",
  "HEAT_PRESSING",
  "CUTTING",
  "SEWING",
  "PACKAGING",
  "DELIVERY",
  "FINISHED",
  "CANCELLED",
];

export function statusLabel(status: string) {
  return STATUS_LABELS[status] ?? status.replaceAll("_", " ");
}

export function formatMoney(value: string | number) {
  return `₱${Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

export function orderImage(order: OrderDTO) {
  return (
    order.testPrintImageUrl ||
    order.mockupImageUrl ||
    order.items.find((item) => item.designImageUrl)?.designImageUrl ||
    null
  );
}
