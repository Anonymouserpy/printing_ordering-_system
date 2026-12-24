"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/app/components/AppShell";
import { useOrders } from "@/app/lib/useOrders";
import type { OrderDTO } from "@/app/lib/types";
import {
  formatDate,
  formatMoney,
  orderImage,
  statusLabel,
} from "@/app/lib/types";

export default function DashboardPage() {
  const user = useCurrentUser();
  const { orders, refresh } = useOrders();
  const [users, setUsers] = useState<
    { userId: number; role: string; isActive: boolean }[]
  >([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user.role !== "ADMIN") return;
    fetch("/api/users")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.users) setUsers(data.users);
      })
      .catch(() => undefined);
  }, [user.role]);

  async function approve(order: OrderDTO, stage: "FIRST" | "FINAL", decision: "APPROVE" | "REJECT") {
    setError("");
    if (decision === "REJECT" && !window.confirm("Reject and cancel this order?")) return;
    setBusyId(order.orderId);
    const res = await fetch(`/api/orders/${order.orderId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage, decision }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error ?? "Approval failed.");
      return;
    }
    refresh();
  }

  if (user.role === "CUSTOMER") {
    const active = orders.filter(
      (o) => !["FINISHED", "CANCELLED"].includes(o.status)
    );
    const finished = orders.filter((o) => o.status === "FINISHED");
    const mockups = orders.filter(
      (o) => o.mockupImageUrl || o.testPrintImageUrl || o.status === "FINISHED"
    );
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Customer Dashboard</h1>
            <p className="text-sm text-slate-500">
              Track your orders and review designed mockups.
            </p>
          </div>
          <Link
            href="/orders"
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            Go to Orders
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Total Orders" value={orders.length} />
          <Stat label="In Progress" value={active.length} />
          <Stat label="Finished" value={finished.length} />
        </div>

        <section>
          <h2 className="text-lg font-bold text-slate-900">
            Designed / Final Product Mockups
          </h2>
          {mockups.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No mockups yet. Create an order to get started.
            </div>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {mockups.map((order) => {
                const img = orderImage(order);
                return (
                  <Link
                    key={order.orderId}
                    href="/orders"
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                  >
                    <div className="flex h-44 items-center justify-center bg-slate-50">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img}
                          alt={`Order ${order.orderId} mockup`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-sm text-slate-400">Finished product</span>
                      )}
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-slate-900">Order #{order.orderId}</p>
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                          {statusLabel(order.status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(order.createdAt)} · {formatMoney(order.totalAmount)}
                      </p>
                      {order.reviewStatus === "PENDING" && (
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          Waiting for your review
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (user.role === "STAFF") {
    const counts = {
      ordered: orders.filter((o) => o.status === "APPROVED").length,
      accepted: orders.filter((o) => ["MOCK_UP", "TEST_PRINTING"].includes(o.status)).length,
      ongoing: orders.filter((o) =>
        ["MASS_PRINTING", "HEAT_PRESSING", "CUTTING", "SEWING", "DELIVERY"].includes(o.status)
      ).length,
      packaging: orders.filter((o) => o.status === "PACKAGING").length,
      finished: orders.filter((o) => o.status === "FINISHED").length,
    };
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Dashboard</h1>
          <p className="text-sm text-slate-500">
            Production roles: {user.productionRoles.join(", ") || "None assigned"}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Ordered Items" value={counts.ordered} />
          <Stat label="Accepted Orders" value={counts.accepted} />
          <Stat label="Ongoing Orders" value={counts.ongoing} />
          <Stat label="Packaging" value={counts.packaging} />
          <Stat label="Finished" value={counts.finished} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink href="/staff/accepted-orders" title="Accepted Orders" text="Upload mockups and test prints, and complete production steps." />
          <QuickLink href="/staff/ongoing-orders" title="Ongoing Orders" text="Mass printing, heat pressing, cutting, sewing, and delivery." />
          <QuickLink href="/staff/packaging" title="Packaging" text="Pack finished items and hand over delivery orders." />
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "ADMIN";
  const pendingFirst = orders.filter((o) => o.status === "PENDING_APPROVAL");
  const pendingFinal = orders.filter((o) => o.status === "AWAITING_FINAL_APPROVAL");
  const activeOrders = orders.filter(
    (o) => !["FINISHED", "CANCELLED"].includes(o.status)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isAdmin ? "Admin Dashboard" : "Manager Dashboard"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAdmin
            ? "Orders, accounts, and approval overview."
            : "First and final approvals, orders, and production overview."}
        </p>
      </div>

      {isAdmin && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total Accounts" value={users.length} />
          <Stat
            label="Managers"
            value={users.filter((u) => u.role === "MANAGER").length}
          />
          <Stat label="Staff" value={users.filter((u) => u.role === "STAFF").length} />
          <Stat
            label="Customers"
            value={users.filter((u) => u.role === "CUSTOMER").length}
          />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pending 1st Approval" value={pendingFirst.length} />
        <Stat label="Awaiting Final Approval" value={pendingFinal.length} />
        <Stat label="Active Orders" value={activeOrders.length} />
        <Stat
          label="Finished Orders"
          value={orders.filter((o) => o.status === "FINISHED").length}
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-bold text-slate-900">1st Approval Queue</h2>
          <p className="text-xs text-slate-500">
            {isAdmin ? "Admin can grant 1st approval only." : "Manager can grant 1st approval."}
          </p>
          <div className="mt-3 space-y-2">
            {pendingFirst.length === 0 && (
              <p className="text-sm text-slate-400">No orders waiting for 1st approval.</p>
            )}
            {pendingFirst.map((order) => (
              <div key={order.orderId} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Order #{order.orderId} · {order.customer.user.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatMoney(order.totalAmount)} · {order.items.length} item(s)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => approve(order, "FIRST", "APPROVE")}
                      disabled={busyId === order.orderId}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      Approve 1st
                    </button>
                    <button
                      onClick={() => approve(order, "FIRST", "REJECT")}
                      disabled={busyId === order.orderId}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {!isAdmin && (
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-bold text-slate-900">Final Approval Queue</h2>
            <p className="text-xs text-slate-500">Only a Manager can grant final approval.</p>
            <div className="mt-3 space-y-2">
              {pendingFinal.length === 0 && (
                <p className="text-sm text-slate-400">No orders waiting for final approval.</p>
              )}
              {pendingFinal.map((order) => (
                <div key={order.orderId} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Order #{order.orderId} · {order.customer.user.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatMoney(order.totalAmount)} · {order.items.length} item(s)
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => approve(order, "FINAL", "APPROVE")}
                        disabled={busyId === order.orderId}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Final Approve
                      </button>
                      <button
                        onClick={() => approve(order, "FINAL", "REJECT")}
                        disabled={busyId === order.orderId}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <QuickLink
          href={isAdmin ? "/admin/orders" : "/manager/orders"}
          title="Orders"
          text={isAdmin ? "View all orders and grant 1st approval." : "Create, modify, and approve orders."}
        />
        {isAdmin ? (
          <QuickLink href="/admin/accounts" title="Accounts" text="Create and manage Managers and Staff." />
        ) : (
          <QuickLink href="/staff/ordered-items" title="Ordered Items" text="Accept approved orders into production." />
        )}
        <QuickLink href="/messages" title="Messages" text={isAdmin ? "Read all customer and manager messages." : "Chat with customers."} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function QuickLink({
  href,
  title,
  text,
}: {
  href: string;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:shadow-md"
    >
      <p className="font-bold text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{text}</p>
    </Link>
  );
}
