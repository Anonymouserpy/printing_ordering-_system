import { requireAdmin } from "@/lib/session";
import { sql } from "@/lib/db";
import { AccountsManager } from "@/components/admin/AccountsManager";
import type { AccountRecord, ProductionRole } from "@/lib/types";

export const instant = false;

export default async function AdminAccountsPage() {
  const session = await requireAdmin();

  const [users, roleLinks, staffRoles] = await Promise.all([
    sql`
      SELECT user_id, name, email, role::text AS role, is_active, created_at
      FROM users
      WHERE role = 'STAFF'::"SystemRole"
      ORDER BY user_id ASC
    ` as unknown as Promise<
      Omit<AccountRecord, "roles">[]
    >,
    sql`
      SELECT usr.user_id, sr.role_name::text AS role_name
      FROM user_staff_roles usr
      JOIN staff_roles sr ON sr.staff_role_id = usr.staff_role_id
      ORDER BY sr.role_name
    ` as unknown as Promise<{ user_id: number; role_name: string }[]>,
    sql`
      SELECT role_name::text AS role_name
      FROM staff_roles
      ORDER BY staff_role_id
    ` as unknown as Promise<{ role_name: ProductionRole }[]>,
  ]);

  const rolesByUser = new Map<number, ProductionRole[]>();
  for (const row of roleLinks) {
    const list = rolesByUser.get(row.user_id) ?? [];
    list.push(row.role_name as ProductionRole);
    rolesByUser.set(row.user_id, list);
  }

  const accounts: AccountRecord[] = users.map((user) => ({
    ...user,
    roles: rolesByUser.get(user.user_id) ?? [],
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Manage Staff Accounts</h1>
        <p className="text-sm text-zinc-600">
          Create staff accounts, set production roles, reset passwords and turn
          staff accounts on or off.
        </p>
      </div>
      <AccountsManager
        accounts={accounts}
        staffRoleOptions={staffRoles.map((row) => row.role_name)}
        currentUserId={session.userId}
      />
    </div>
  );
}
