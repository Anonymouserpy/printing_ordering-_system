"use client";

import { useEffect, useRef, useState } from "react";
import { usePolling } from "@/components/usePolling";
import type { CustomerNotification } from "@/lib/types";

const STORAGE_KEY = "customer-notifications-last-seen";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [lastSeenId, setLastSeenId] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      const stored = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      return Number.isFinite(stored) && stored > 0 ? stored : 0;
    } catch {
      return 0;
    }
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { data } = usePolling<CustomerNotification[]>(async () => {
    const response = await fetch("/api/poll/customer-notifications", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load updates.");
    return (await response.json()) as CustomerNotification[];
  }, 3000);

  useEffect(() => {
    function onMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  const notifications = data ?? [];
  const unreadCount = notifications.filter(
    (notification) => notification.id > lastSeenId
  ).length;

  function toggleOpen() {
    if (!open && notifications.length > 0) {
      const newestId = notifications[0].id;
      setLastSeenId(newestId);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(newestId));
      } catch {
        // Ignore storage errors.
      }
    }
    setOpen(!open);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={`Notifications${
          unreadCount > 0 ? ` (${unreadCount} new)` : ""
        }`}
        aria-expanded={open}
        className="tl-bell-button"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C5A263] px-1 text-[11px] font-bold text-[#F0F0F2]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="tl-bell-dropdown">
          <div className="tl-bell-dropdown-head">Notifications</div>
          {notifications.length === 0 ? (
            <p className="tl-bell-empty">No updates yet.</p>
          ) : (
            <ul>
              {notifications.slice(0, 12).map((notification) => (
                <li key={notification.id}>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="title">{notification.title}</span>
                    <span className="time">
                      {new Date(notification.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="msg">{notification.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
