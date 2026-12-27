"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavLinkItem = {
  href: string;
  label: string;
};

const inactiveClass =
  "rounded-lg px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100";
const activeClass =
  "rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white shadow-sm";

export default function NavLinks({ links }: { links: NavLinkItem[] }) {
  const pathname = usePathname();

  return (
    <>
      {links.map((link) => {
        const isActive = pathname === link.href || pathname === `${link.href}/`;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? "page" : undefined}
            className={isActive ? activeClass : inactiveClass}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
