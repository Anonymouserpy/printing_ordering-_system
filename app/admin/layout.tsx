import Link from "next/link";
import { getSession, getStaffRoles } from "@/lib/auth";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import NavLinks from "@/components/NavLinks";

export const instant = false;

const adminLinks = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/accounts", label: "Manage Accounts" },
  { href: "/admin/products", label: "Products & Fabrics" },
  { href: "/admin/ordered-items", label: "Ordered Items" },
  { href: "/admin/customer-home", label: "Customer Home" },
];

const managerLinks = [
  { href: "/admin/ordered-items", label: "Ordered Items" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  let isManager = false;
  if (session.role === "ADMIN") {
    isManager = false;
  } else if (session.role === "STAFF") {
    const roles = await getStaffRoles(session.userId, session.role);
    if (roles.includes("MANAGER")) {
      isManager = true;
    } else {
      redirect("/staff/ordered-items");
    }
  } else {
    redirect("/customer");
  }

  const links = isManager ? managerLinks : adminLinks;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link href="/admin/ordered-items" className="text-lg font-bold">
            Printing Shop Admin
          </Link>
          <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
            <NavLinks links={links} />
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <div className="text-right">
              <p className="font-semibold">{session.name}</p>
              <p className="text-xs text-zinc-500">
                {isManager ? "MANAGER" : "ADMIN"}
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