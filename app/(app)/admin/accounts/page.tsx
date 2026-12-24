"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/app/components/Modal";
import { formatDate } from "@/app/lib/types";

type Account = {
  userId: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  productionRoles: string[];
  customerProfile: {
    phone: string | null;
    address: string | null;
  } | null;
};

const PRODUCTION_ROLES = ["DESIGNER", "CUTTING", "PRINTING", "HEAT_PRESS", "SEWING"];
const SYSTEM_ROLES = ["ADMIN", "MANAGER", "STAFF", "CUSTOMER"];

const emptyForm = {
  userId: 0,
  name: "",
  email: "",
  password: "",
  role: "STAFF",
  isActive: true,
  productionRoles: [] as string[],
  phone: "",
  address: "",
};

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/users", { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load accounts.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setAccounts(data.users ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setForm(emptyForm);
    setError("");
    setOpen(true);
  }

  function openEdit(account: Account) {
    setForm({
      userId: account.userId,
      name: account.name,
      email: account.email,
      password: "",
      role: account.role,
      isActive: account.isActive,
      productionRoles: account.productionRoles ?? [],
      phone: account.customerProfile?.phone ?? "",
      address: account.customerProfile?.address ?? "",
    });
    setError("");
    setOpen(true);
  }

  function toggleRole(role: string) {
    setForm((prev) => ({
      ...prev,
      productionRoles: prev.productionRoles.includes(role)
        ? prev.productionRoles.filter((r) => r !== role)
        : [...prev.productionRoles, role],
    }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const editing = form.userId > 0;
    const payload: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      role: form.role,
      isActive: form.isActive,
      productionRoles: form.role === "STAFF" ? form.productionRoles : [],
      phone: form.phone,
      address: form.address,
    };
    if (form.password) payload.password = form.password;
    if (!editing && !form.password) {
      setSaving(false);
      setError("Password is required for a new account.");
      return;
    }

    const res = await fetch(editing ? `/api/users/${form.userId}` : "/api/users", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save account.");
      return;
    }
    setOpen(false);
    load();
  }

  async function remove(account: Account) {
    if (!window.confirm(`Delete account ${account.email}?`)) return;
    setError("");
    const res = await fetch(`/api/users/${account.userId}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not delete account.");
      return;
    }
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Accounts</h1>
          <p className="text-sm text-slate-500">
            Create and manage Admins, Managers, Staff, and Customers.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
        >
          + New Account
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Production Roles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  Loading accounts...
                </td>
              </tr>
            ) : (
              accounts.map((account) => (
                <tr key={account.userId} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {account.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{account.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                      {account.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {account.productionRoles.length
                      ? account.productionRoles.join(", ")
                      : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        account.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {account.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatDate(account.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEdit(account)}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => remove(account)}
                        className="rounded-lg bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.userId > 0 ? "Edit Account" : "New Account"}
      >
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Email</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">
              Password {form.userId > 0 ? "(leave blank to keep current)" : ""}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">System Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {SYSTEM_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          {form.role === "STAFF" && (
            <div>
              <label className="text-sm font-medium text-slate-700">
                Production Roles (multi-select)
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PRODUCTION_ROLES.map((role) => (
                  <label
                    key={role}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.productionRoles.includes(role)}
                      onChange={() => toggleRole(role)}
                    />
                    {role}
                  </label>
                ))}
              </div>
            </div>
          )}

          {form.role === "CUSTOMER" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-slate-700">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Account is active
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Account"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
