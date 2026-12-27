import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { sql } from "@/lib/db";
import { formatPeso, orderDateTime, prettyStatus } from "@/lib/staff-ui";
import { ORDER_STATUSES } from "@/lib/workflow";
import type { OrderRecord } from "@/lib/types";

export const instant = false;

type OrderStats = {
  total: number;
  active: number;
  finished: number;
  awaiting: number;
  revenue: string | number;
};

type UserStats = {
  role: string;
  count: number;
  inactive: number;
};

type StatusCount = {
  status: string;
  count: number;
};

export default async function AdminDashboardPage() {
  await requireAdmin();

  const [orderStatsRows, userStats, statusCounts, recentOrders] =
    await Promise.all([
      sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status <> 'FINISHED'::"OrderStatus" AND status <> 'CANCELLED'::"OrderStatus")::int AS active,
          COUNT(*) FILTER (WHERE status = 'FINISHED'::"OrderStatus")::int AS finished,
          COUNT(*) FILTER (
            WHERE status <> 'FINISHED'::"OrderStatus"
              AND status <> 'CANCELLED'::"OrderStatus"
              AND stage_ready = TRUE
              AND accepted_by_id IS NULL
          )::int AS awaiting,
          COALESCE(SUM(total_amount), 0) AS revenue
        FROM orders
      ` as unknown as Promise<OrderStats[]>,
      sql`
        SELECT role::text AS role,
               COUNT(*)::int AS count,
               COUNT(*) FILTER (WHERE is_active = FALSE)::int AS inactive
        FROM users
        GROUP BY role
      ` as unknown as Promise<UserStats[]>,
      sql`
        SELECT status::text AS status, COUNT(*)::int AS count
        FROM orders
        GROUP BY status
      ` as unknown as Promise<StatusCount[]>,
      sql`
        SELECT o.order_id, o.customer_name, o.status::text AS status,
               o.total_amount, o.order_date, o.created_at,
               o.accepted_by_role::text AS accepted_by_role,
               o.required_role::text AS required_role,
               o.delivery_type::text AS delivery_type
        FROM orders o
        ORDER BY o.created_at DESC
        LIMIT 6
      ` as unknown as Promise<OrderRecord[]>,
    ]);

  const orderStats: OrderStats = orderStatsRows[0] ?? {
    total: 0,
    active: 0,
    finished: 0,
    awaiting: 0,
    revenue: 0,
  };

  const roleCount = (role: string) =>
    userStats.find((row) => row.role === role)?.count ?? 0;
  const totalAccounts = userStats.reduce((sum, row) => sum + row.count, 0);
  const inactiveAccounts = userStats.reduce((sum, row) => sum + row.inactive, 0);

  const statusMap = new Map(statusCounts.map((row) => [row.status, row.count]));

  const cards = [
    {
      label: "Total Orders",
      value: String(orderStats.total),
      hint: `${orderStats.active} active orders`,
    },
    {
      label: "Awaiting Acceptance",
      value: String(orderStats.awaiting),
      hint: "Ready for staff to accept",
    },
    {
      label: "Finished Orders",
      value: String(orderStats.finished),
      hint: "Delivered or picked up",
    },
    {
      label: "Total Revenue",
      value: formatPeso(orderStats.revenue),
      hint: "All orders",
    },
    {
      label: "Total Accounts",
      value: String(totalAccounts),
      hint: `${inactiveAccounts} inactive`,
    },
    {
      label: "Staff",
      value: String(roleCount("STAFF")),
      hint: `${roleCount("ADMIN")} admin, ${roleCount("CUSTOMER")} customers`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-sm text-zinc-600">
          Shop overview, accounts and all orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {card.label}
            </p>
            <p className="mt-1 text-2xl font-bold">{card.value}</p>
            <p className="text-xs text-zinc-500">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-500">
            Orders by Status
          </h2>
          <ul className="space-y-1.5 text-sm">
            {ORDER_STATUSES.map((status) => (
              <li
                key={status}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-zinc-700">{prettyStatus(status)}</span>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                  {statusMap.get(status) ?? 0}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
              Recent Orders
            </h2>
            <Link
              href="/admin/ordered-items"
              className="text-sm font-medium text-zinc-700 underline"
            >
              View all orders
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-zinc-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th className="pb-2 pr-3">Order</th>
                    <th className="pb-2 pr-3">Customer</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 pr-3">Total</th>
                    <th className="pb-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {recentOrders.map((order) => (
                    <tr key={order.order_id}>
                      <td className="py-2 pr-3 font-medium">
                        #{order.order_id}
                      </td>
                      <td className="py-2 pr-3">{order.customer_name}</td>
                      <td className="py-2 pr-3">
                        <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                          {prettyStatus(order.status)}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        {formatPeso(order.total_amount)}
                      </td>
                      <td className="py-2 text-xs text-zinc-500">
                        {orderDateTime(order)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
