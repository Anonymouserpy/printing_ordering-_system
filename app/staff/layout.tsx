import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import NavLinks from "@/components/NavLinks";

export const instant = false;

const links = [
  { href: "/staff/ordered-items", label: "Ordered Items" },
  { href: "/staff/accepted-orders", label: "Accepted Orders" },
];

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, roles } = await requireStaff();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/staff/ordered-items" className="text-lg font-bold">
            Printing Shop
          </Link>
          <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
            <NavLinks links={links} />
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <p className="font-semibold">{session.name}</p>
              <p className="text-xs text-zinc-500">
                {roles.length > 0 ? roles.join(", ") : "No production role"}
              </p>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-zinc-300 px-3 py-1.5 font-medium hover:bg-zinc-100"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
