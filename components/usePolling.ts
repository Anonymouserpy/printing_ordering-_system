"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetch data immediately, then poll every intervalMs.
 * Polling pauses while the browser tab is hidden.
 */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs = 3000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const refresh = useCallback(async () => {
    if (
      typeof document !== "undefined" &&
      document.visibilityState !== "visible"
    ) {
      return;
    }
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function run() {
      if (!active) return;
      if (document.visibilityState !== "visible") return;
      try {
        const result = await fetcherRef.current();
        if (!active) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Request failed.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void run();
    const interval = window.setInterval(() => {
      void run();
    }, intervalMs);

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void run();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs]);

  return { data, error, loading, refresh };
}
