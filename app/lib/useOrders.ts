"use client";

import { useCallback, useEffect, useState } from "react";
import type { OrderDTO } from "@/app/lib/types";

export function useOrders(pollMs = 5000) {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load orders.");
      const data = await res.json();
      setOrders(data.orders ?? []);
      setError("");
    } catch {
      setError("Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, pollMs);
    return () => clearInterval(timer);
  }, [refresh, pollMs]);

  const updateOrder = useCallback((updated: OrderDTO) => {
    setOrders((prev) =>
      prev.map((order) => (order.orderId === updated.orderId ? updated : order))
    );
  }, []);

  return { orders, loading, error, refresh, updateOrder, setOrders };
}
