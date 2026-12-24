"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import type { CurrentUser } from "@/app/lib/types";

const UserContext = createContext<CurrentUser | null>(null);

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("Current user is not available.");
  return user;
}

type NavItem = { href: string; label: string };

function navItems(user: CurrentUser): NavItem[] {
  if (user.role === "CUSTOMER") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/orders", label: "Orders" },
    ];
  }
  if (user.role === "ADMIN") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/admin/accounts", label: "Accounts" },
      { href: "/admin/orders", label: "Orders" },
      { href: "/messages", label: "Messages" },
    ];
  }
  if (user.role === "MANAGER") {
    return [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/manager/orders", label: "Orders" },
      { href: "/staff/ordered-items", label: "Ordered Items" },
      { href: "/staff/accepted-orders", label: "Accepted Orders" },
      { href: "/staff/ongoing-orders", label: "Ongoing Orders" },
      { href: "/staff/packaging", label: "Packaging" },
      { href: "/staff/finished", label: "Finished Products" },
      { href: "/messages", label: "Messages" },
    ];
  }
  const items: NavItem[] = [{ href: "/dashboard", label: "Dashboard" }];
  if (user.productionRoles.includes("DESIGNER")) {
    items.push({ href: "/staff/ordered-items", label: "Ordered Items" });
  }
  items.push(
    { href: "/staff/accepted-orders", label: "Accepted Orders" },
    { href: "/staff/ongoing-orders", label: "Ongoing Orders" },
    { href: "/staff/packaging", label: "Packaging" },
    { href: "/staff/finished", label: "Finished Products" }
  );
  return items;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((res) => {
        if (!res.ok) throw new Error("not signed in");
        return res.json();
      })
      .then((data) => {
        if (active) {
          setUser(data.user);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const links = navItems(user);

  return (
    <UserContext.Provider value={user}>
      <div className="flex min-h-screen bg-slate-100 text-slate-900">
        <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-950 text-slate-100">
          <div className="border-b border-slate-800 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              PrintShop
            </p>
            <p className="mt-1 text-lg font-bold">Ordering System</p>
          </div>
          <nav className="flex-1 space-y-1 p-3">
            {links.map((link) => {
              const active =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-sky-500 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-slate-800 p-4">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
            <p className="mt-2 text-xs text-sky-400">
              {user.role}
              {user.role === "STAFF" && user.productionRoles.length > 0
                ? ` · ${user.productionRoles.join(", ")}`
                : ""}
            </p>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="mt-3 w-full rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
            >
              Sign out
            </button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 overflow-x-hidden p-6">{children}</main>
      </div>
    </UserContext.Provider>
  );
}
