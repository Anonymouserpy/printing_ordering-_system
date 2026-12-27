"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  {
    href: "/customer",
    label: "Home",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 10.5 12 4l8 6.5" />
        <path d="M6 9.5V20h12V9.5" />
        <path d="M10 20v-5h4v5" />
      </svg>
    ),
  },
  {
    href: "/customer/orders",
    label: "Orders",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4.5" y="3.5" width="15" height="17" rx="2.5" />
        <path d="M8.5 8.5h7" />
        <path d="M8.5 12.5h7" />
        <path d="M8.5 16.5h4" />
      </svg>
    ),
  },
  {
    href: "/customer/profile",
    label: "Profile",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="8.5" r="3.75" />
        <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
      </svg>
    ),
  },
];

export function CustomerBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="tl-bottom-nav" aria-label="Customer sections">
      {items.map((item) => {
        const active =
          item.href === "/customer"
            ? pathname === "/customer"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              "tl-nav-item" +
              (item.href === "/customer/orders" ? " tl-nav-item-elevated" : "") +
              (active ? " active" : "")
            }
            aria-current={active ? "page" : undefined}
          >
            <span className="tl-nav-icon">{item.icon}</span>
            <span className="tl-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
