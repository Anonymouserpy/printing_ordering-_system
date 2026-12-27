import { sql } from "@/lib/db";
import { getStaffRoles } from "@/lib/auth";
import type { OrderStatus, ProductionRole, SystemRole } from "@/lib/types";
import { canHandleStage } from "@/lib/workflow";

export type OrderMessageAccess = {
  orderId: number;
  customerId: number | null;
  customerUserId: number | null;
  customerName: string;
  status: string;
  acceptedById: number | null;
  requiredRole: ProductionRole | null;
};

/**
 * Load an order and check whether the given user may read or write its
 * messages. Returns the order details when allowed, or null when not.
 */
export async function getOrderMessageAccess(
  orderId: number,
  userId: number,
  role: SystemRole,
  roles: ProductionRole[] = []
): Promise<OrderMessageAccess | null> {
  const id = Math.floor(Number(orderId));
  if (!Number.isFinite(id) || id <= 0) return null;

  const rows = (await sql`
    SELECT o.order_id,
           o.customer_id,
           o.customer_name,
           o.status::text AS status,
           o.accepted_by_id,
           o.required_role::text AS required_role,
           cp.user_id AS customer_user_id
    FROM orders o
    LEFT JOIN customer_profiles cp ON cp.customer_id = o.customer_id
    WHERE o.order_id = ${id}
  `) as unknown as {
    order_id: number;
    customer_id: number | null;
    customer_name: string;
    status: string;
    accepted_by_id: number | null;
    required_role: ProductionRole | null;
    customer_user_id: number | null;
  }[];

  const order = rows[0];
  if (!order) return null;

  if (role === "CUSTOMER") {
    if (order.customer_user_id !== userId) return null;
  } else if (role === "STAFF" || role === "ADMIN") {
    if (role !== "ADMIN") {
      const isAcceptedOwner = order.accepted_by_id === userId;
      const isManager = roles.includes("MANAGER");
      const canHandle = canHandleStage(
        roles,
        order.status as OrderStatus,
        order.required_role
      );
      if (!isAcceptedOwner && !isManager && !canHandle) return null;
    }
  } else {
    return null;
  }

  return {
    orderId: order.order_id,
    customerId: order.customer_id,
    customerUserId: order.customer_user_id,
    customerName: order.customer_name,
    status: order.status,
    acceptedById: order.accepted_by_id,
    requiredRole: order.required_role,
  };
}

/**
 * Resolve the staff roles for a session when needed by callers.
 */
export async function getRolesForUser(
  userId: number,
  role: SystemRole
): Promise<ProductionRole[]> {
  if (role !== "STAFF" && role !== "ADMIN") return [];
  return getStaffRoles(userId, role);
}
